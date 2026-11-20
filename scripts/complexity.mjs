#!/usr/bin/env node
// Simplified cyclomatic-complexity analyzer (no deps, no internet).
// Truth on the formula: complexity = 1 + if + else-if + case + && + || + ? + catch.
// Extras reported but NOT added to the score: loops (for/while/do) and body length.
// Usage: node scripts/complexity.mjs [file.ts ...] [--json]
//   no file arguments => walks src/ for *.ts / *.tsx (tests and *.d.ts excluded)
// Parser/counting rules are pinned by scripts/complexity.selftest.mjs.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, extname, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const ARG_LIMIT_WARN = 10;
const ARG_LIMIT_CRIT = 15;
const LINES_WARN = 40;
const LINES_CRIT = 80;

const KEYWORDS = new Set([
  'if', 'for', 'while', 'switch', 'catch', 'return', 'do', 'else', 'typeof',
  'new', 'function', 'constructor', 'super', 'await', 'with', 'try',
  'async', 'get', 'set',
]);

// Replace comments / strings / regex literals with spaces so braces and
// operators inside them cannot be counted. Newlines are preserved to keep
// line numbers honest.
function strip(src) {
  const out = src.split('');
  const n = src.length;
  let i = 0;
  const blank = (from, to) => {
    for (let k = from; k < to; k += 1) if (out[k] !== '\n') out[k] = ' ';
  };
  while (i < n) {
    const c = src[i];
    const d = src[i + 1];
    if (c === '/' && d === '/') {
      const end = src.indexOf('\n', i);
      const stop = end === -1 ? n : end;
      blank(i, stop);
      i = stop;
      continue;
    }
    if (c === '/' && d === '*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end === -1 ? n : end + 2;
      blank(i, stop);
      i = stop;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < n) {
        if (src[j] === '\\') { j += 2; continue; }
        if (src[j] === c) break;
        j += 1;
      }
      blank(i, Math.min(j + 1, n));
      i = j + 1;
      continue;
    }
    if (c === '/' ) {
      const prev = src.slice(0, i).trimEnd().slice(-1);
      const isRegex = prev === '' || '(,=:[!&|?{};+-*%~^'.includes(prev) || /\b(return|typeof|case)$/.test(src.slice(0, i).trimEnd());
      if (isRegex) {
        let j = i + 1;
        let inClass = false;
        while (j < n) {
          const s = src[j];
          if (s === '\\') { j += 2; continue; }
          if (s === '[') inClass = true;
          else if (s === ']') inClass = false;
          else if (s === '/' && !inClass) break;
          else if (s === '\n') { j = -1; break; }
          j += 1;
        }
        if (j > 0) {
          blank(i, Math.min(j + 1, n));
          i = j + 1;
          continue;
        }
      }
    }
    i += 1;
  }
  return out.join('');
}

const lineOf = (text, pos) => {
  let line = 1;
  for (let k = 0; k < pos && k < text.length; k += 1) if (text[k] === '\n') line += 1;
  return line;
};

const matchBrace = (text, open) => {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === '{') depth += 1;
    else if (text[i] === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
};

const skipWs = (text, i) => {
  while (i < text.length && /\s/.test(text[i])) i += 1;
  return i;
};

// Index of the `)` that closes the `(` at `open`, counting nested parens only.
// Braces/brackets inside the parameter list (destructuring, default values,
// type annotations) are skipped for free: they never change the paren depth.
const matchParen = (text, open) => {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === '(') depth += 1;
    else if (text[i] === ')') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
};

// A return type can itself contain blocks: `: { rows: Row[] }`,
// `: { first: number } | null`, `: Promise<{ id: string }>`, `: (x) => void`.
// Walk the annotation and tell those blocks apart from the function body that
// follows them.
function classifyAnnotation(text, from) {
  let angle = 0;
  let paren = 0;
  let bracket = 0;
  let i = from;
  while (i < text.length) {
    const c = text[i];
    if (c === '<') { angle += 1; i += 1; continue; }
    if (c === '>' && angle > 0) { angle -= 1; i += 1; continue; }
    if (c === '(') { paren += 1; i += 1; continue; }
    if (c === ')') {
      if (paren === 0) return { kind: 'none' };  // the annotation ended inside a call
      paren -= 1;
      i += 1;
      continue;
    }
    if (c === '[') { bracket += 1; i += 1; continue; }
    if (c === ']' && bracket > 0) { bracket -= 1; i += 1; continue; }
    if (angle === 0 && paren === 0 && bracket === 0) {
      if (c === ';') return { kind: 'none' };                     // overload/declaration
      if (c === '=' && text[i + 1] === '>') { i += 2; continue; } // function type; body follows
      if (c === '{') {
        const close = matchBrace(text, i);
        if (close === -1) return { kind: 'none' };
        const next = skipWs(text, close + 1);
        const n = text[next];
        if (n === '{') return { kind: 'body', start: next };      // object type, then the body
        // The annotation goes on: `| null`, `& Extra`, `[]`, `Promise<...>`.
        if (n === '|' || n === '&' || n === '[' || n === '>' || n === '.') { i = close + 1; continue; }
        if (n === ';' || n === '=' || n === ')' || n === ',') return { kind: 'none' };
        return { kind: 'body', start: i };                         // the block WAS the body
      }
    }
    i += 1;
  }
  return { kind: 'none' };
}

// What follows the parameter list: `{` (block body), `=> {` (arrow with a
// block body), `=> expr` (expression body, handled by findExprBody), a
// `: ReturnType` annotation, or nothing (a call, an overload).
function classifyAfterParams(text, from) {
  for (let i = skipWs(text, from); i < text.length;) {
    const c = text[i];
    if (c === '{') return { kind: 'body', start: i };
    if (c === ';') return { kind: 'none' };
    if (c === '=' && text[i + 1] === '>') {
      const k = skipWs(text, i + 2);
      // `arrow` is still *our* body, but it is not a method body: a call taking
      // a callback (`onArchive={async () => {`) must not become a function.
      return text[k] === '{' ? { kind: 'arrow', start: k } : { kind: 'expr' };
    }
    if (c === ':') return classifyAnnotation(text, skipWs(text, i + 1));
    return { kind: 'none' }; // a call/property chain: no body here
  }
  return { kind: 'none' };
}

// The body is the block after the parameter list — never inside it. A
// multi-line destructuring parameter (`}: Props) {`) closes with a `}` that
// ends a parameter, not the body; the signature is matched and skipped first.
function findBody(text, paramOpen) {
  const paramClose = matchParen(text, paramOpen);
  if (paramClose === -1) return null;
  const head = classifyAfterParams(text, paramClose + 1);
  if (head.kind !== 'body' && head.kind !== 'arrow') return null;
  const close = matchBrace(text, head.start);
  if (close === -1) return null;
  return { start: head.start, end: close };
}

// Arrow with an expression body (`const f = (x) => x ? 1 : 0;`): no braces,
// so the span runs from `=>` to the statement's semicolon.
function findExprBody(text, parenOpen) {
  const paramClose = matchParen(text, parenOpen);
  if (paramClose === -1) return null;
  // After the parameter list, an arrow's `=>` may only be preceded by a
  // return-type annotation (`: Type`, with generic/object types allowed).
  // Anything else (`.`, `(`, `[`, `as`, `?`) means this is a call/chain or a
  // non-function expression; its nested callbacks are NOT this function.
  let k = paramClose + 1;
  while (k < text.length && /\s/.test(text[k])) k += 1;
  if (text[k] === ':') {
    let depth = 0;
    for (; k < text.length; k += 1) {
      const c = text[k];
      if (c === '<' || c === '{' || c === '(') depth += 1;
      else if (c === '>' || c === '}' || c === ')') depth = Math.max(0, depth - 1);
      if (depth === 0 && (c === ';' || c === '{' || c === '=')) break;
      if (depth === 0 && c === '=' && text[k + 1] === '>') break;
    }
  }
  while (k < text.length && /\s/.test(text[k])) k += 1;
  if (text[k] !== '=' || text[k + 1] !== '>') return null;
  const arrow = k;
  let end = arrow + 2;
  let pd = 0;
  for (; end < text.length; end += 1) {
    const c = text[end];
    if (c === '(') pd += 1;
    else if (c === ')') pd -= 1;
    else if (c === ';' && pd === 0) break;
  }
  return { start: arrow + 2, end: end - 1 };
}

function collectFunctions(text) {
  const found = [];
  const seen = new Set();
  const add = (name, namePos, paramOpen) => {
    let body = findBody(text, paramOpen);
    if (!body) body = findExprBody(text, paramOpen);
    if (!body) return;
    const key = `${name}:${body.start}`;
    if (seen.has(key)) return;
    seen.add(key);
    found.push({ name, namePos, body });
  };

  // function declarations / expressions
  const reFn = /\bfunction\s*\*?\s*([A-Za-z_$][\w$]*)?\s*(?:<[^<>]*>)?\s*\(/g;
  let m;
  while ((m = reFn.exec(text)) !== null) {
    const paren = m.index + m[0].length - 1;
    if (text[paren] !== '(') continue;
    let name = m[1];
    if (!name) {
      const before = text.slice(Math.max(0, m.index - 80), m.index);
      const assign = /([A-Za-z_$][\w$]*)\s*(?::[^=]*)?=\s*$/.exec(before);
      name = assign ? assign[1] : '(anonymous)';
    }
    add(name, m.index, paren);
  }

  // const name = (...) => / = async (...) =>
  const reArrow = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*(?:async\s+)?(?:function\s*\*?\s*[\w$]*\s*)?\(/g;
  while ((m = reArrow.exec(text)) !== null) {
    add(m[1], m.index, m.index + m[0].length - 1);
  }

  // class methods and object-literal methods: name(args) { ... }
  // `?` must sit tight against the name: `name?(args)` is an optional method,
  // while `cond ? (...)` is a ternary inside JSX and must not match here.
  const reMethod = /(?:^|[\n;{}])\s*(?:(?:public|private|protected|static|readonly|async|override)\s+)*([A-Za-z_$][\w$]*)\??\s*(?:<[^<>]*>)?\s*\(/g;
  while ((m = reMethod.exec(text)) !== null) {
    const name = m[1];
    if (KEYWORDS.has(name)) continue;
    const paren = m.index + m[0].length - 1;
    const parenClose = matchParen(text, paren);
    if (parenClose === -1) continue;
    // A plain call is followed by `. ; , )` and has no body — the classifier
    // rejects those; a method or object-literal function gets its block.
    if (classifyAfterParams(text, parenClose + 1).kind !== 'body') continue;
    // The match starts at the delimiter before the name (`{\n  save(`), so point
    // at the name itself: otherwise `lines` is off by one for every method.
    add(name, m.index + m[0].indexOf(name), paren);
  }
  return found;
}

function countDecisions(body) {
  const s = body;
  let ifs = 0, cases = 0, andOr = 0, ternaries = 0, catches = 0, loops = 0;
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (c === 'i' && /^if\b/.test(s.slice(i)) && !/[\w$.]/.test(s[i - 1] ?? '')) { ifs += 1; i += 1; continue; }
    if (c === 'f' && /^for\b/.test(s.slice(i)) && !/[\w$.]/.test(s[i - 1] ?? '')) { loops += 1; i += 2; continue; }
    if (c === 'w' && /^while\b/.test(s.slice(i)) && !/[\w$.]/.test(s[i - 1] ?? '')) { loops += 1; i += 4; continue; }
    if (c === 'd' && /^do\b/.test(s.slice(i)) && !/[\w$.]/.test(s[i - 1] ?? '')) { loops += 1; i += 1; continue; }
    if (c === 'c') {
      if (/^case\b/.test(s.slice(i)) && !/[\w$.]/.test(s[i - 1] ?? '')) { cases += 1; i += 3; continue; }
      if (/^catch\b/.test(s.slice(i)) && !/[\w$.]/.test(s[i - 1] ?? '')) { catches += 1; i += 4; continue; }
    }
    if (c === '&' && s[i + 1] === '&') { andOr += 1; i += 1; continue; }
    if (c === '|' && s[i + 1] === '|') { andOr += 1; i += 1; continue; }
    if (c === '?') {
      const next = s[i + 1];
      if (next === '.' || next === '?') { i += 1; continue; }      // optional chaining / nullish
      const prevChar = s[i - 1] ?? '';
      let k = i + 1;
      while (k < s.length && /\s/.test(s[k])) k += 1;
      if (s[k] === ':' && /[\w$\])]/.test(prevChar)) continue;      // optional param/prop: x?: T
      ternaries += 1;
      continue;
    }
  }
  const total = 1 + ifs + cases + andOr + ternaries + catches;
  return { total, ifs, cases, andOr, ternaries, catches, loops };
}

const DEFAULT_ROOT = 'src';
const SOURCE_EXT = new Set(['.ts', '.tsx']);
// Tests measure the tests, not the code, and `*.d.ts` has no bodies.
const NOT_SOURCE = /\.(test|spec)\.[cm]?[jt]sx?$|\.d\.ts$/;

const toPosix = (p) => p.split(sep).join('/');

function walkSources(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = toPosix(join(dir, entry.name));
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      out.push(...walkSources(full));
    } else if (SOURCE_EXT.has(extname(entry.name)) && !NOT_SOURCE.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

export function analyzeSource(raw, file = '<memory>') {
  const text = strip(raw);
  return collectFunctions(text).map((fn) => {
    const d = countDecisions(text.slice(fn.body.start, fn.body.end + 1));
    const startLine = lineOf(text, fn.namePos);
    const endLine = lineOf(text, fn.body.end);
    return {
      file,
      name: fn.name,
      complexity: d.total,
      lines: endLine - startLine + 1,
      line: startLine,
      loops: d.loops,
      parts: d,
    };
  });
}

export const analyzeFile = (file) => analyzeSource(readFileSync(file, 'utf8'), file);

/** @returns {0|2} process exit code */
export function main(argv) {
  const asJson = argv.includes('--json');
  const requested = argv.filter((a) => !a.startsWith('--'));
  let files = requested.map(toPosix);
  if (requested.length === 0) {
    if (!existsSync(DEFAULT_ROOT)) {
      console.error(`usage: node scripts/complexity.mjs [file.tsx ...] [--json]  (no ${DEFAULT_ROOT}/ here)`);
      return 2;
    }
    files = walkSources(DEFAULT_ROOT).sort();
  }

  const rows = [];
  const missing = [];
  for (const file of files) {
    if (!existsSync(file)) { missing.push(file); continue; }
    rows.push(...analyzeFile(file));
  }

  rows.sort((a, b) => b.complexity - a.complexity || b.lines - a.lines);

  if (asJson) {
    console.log(JSON.stringify(rows, null, 2));
  } else {
    const flag = (r) => (r.complexity > ARG_LIMIT_CRIT ? 'CRIT' : r.complexity > ARG_LIMIT_WARN ? 'WARN' : '');

    const head = ['flag', 'file', 'function', 'cplx', 'lines', 'at', 'loops'];
    const data = rows.map((r) => [flag(r), r.file, r.name, String(r.complexity), String(r.lines), String(r.line), String(r.loops)]);
    const w = head.map((h, i) => Math.max(h.length, ...data.map((d) => d[i].length)));
    const line = (cells) => cells.map((c, i) => c.padEnd(w[i])).join('  ');

    console.log(line(head));
    console.log(w.map((n) => '-'.repeat(n)).join('  '));
    for (const d of data) console.log(line(d));

    const crit = rows.filter((r) => r.complexity > ARG_LIMIT_CRIT);
    const warn = rows.filter((r) => r.complexity > ARG_LIMIT_WARN && r.complexity <= ARG_LIMIT_CRIT);
    const longs = rows.filter((r) => r.lines > LINES_WARN);
    console.log('');
    console.log(
      `SUMMARY  functions=${rows.length}  crit(>${ARG_LIMIT_CRIT})=${crit.length}  ` +
      `warn(>${ARG_LIMIT_WARN})=${warn.length}  long(>${LINES_WARN} lines)=${longs.length}` +
      (missing.length ? `  missing=${missing.length}` : ''),
    );
    if (crit.length) {
      console.log(`CRITICAL  ${crit.map((r) => `${r.name}(${r.complexity})`).join(', ')}`);
    }
    for (const f of missing) console.log(`MISSING  ${f}`);
  }
  return 0;
}

const isEntry = Boolean(process.argv[1]) && pathToFileURL(process.argv[1]).href === import.meta.url;
if (isEntry) {
  process.exitCode = main(process.argv.slice(2));
}
