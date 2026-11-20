#!/usr/bin/env node
// Simplified cyclomatic-complexity analyzer (no deps, no internet).
// Truth on the formula: complexity = 1 + if + else-if + case + && + || + ? + catch.
// Extras reported but NOT added to the score: loops (for/while/do) and body length.
// Usage: node scripts/complexity.mjs <file.ts> [more.ts ...] [--json]
import { readFileSync, existsSync } from 'node:fs';

const ARG_LIMIT_WARN = 10;
const ARG_LIMIT_CRIT = 15;
const LINES_WARN = 40;
const LINES_CRIT = 80;

const KEYWORDS = new Set([
  'if', 'for', 'while', 'switch', 'catch', 'return', 'do', 'else', 'typeof',
  'new', 'function', 'constructor', 'super', 'await', 'with', 'try',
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

// Body = the first block after the parameter list. A return/param type such as
// `: { a: number }` produces an extra block first; when another block follows
// immediately, that one is the body.
function findBody(text, from) {
  let i = from;
  while (i < text.length && text[i] !== '{') {
    if (text[i] === ';' || text[i] === '}') return null; // signature only (overload/type)
    i += 1;
  }
  if (i >= text.length) return null;
  const close = matchBrace(text, i);
  if (close === -1) return null;
  let j = close + 1;
  // After the annotation block there may be a return-type suffix
  // (`| null`, `[]`, `Promise<...>`) before the real body `{`.
  while (j < text.length) {
    while (j < text.length && /\s/.test(text[j])) j += 1;
    if (text[j] === '|') {
      j += 1;
      while (j < text.length && text[j] !== '{' && text[j] !== ';') j += 1;
      continue;
    }
    if (text[j] === '[' && text[j + 1] === ']') { j += 2; continue; }
    if (text[j] === '<') {
      let d = 0;
      for (; j < text.length; j += 1) {
        if (text[j] === '<') d += 1;
        else if (text[j] === '>') { d -= 1; if (d === 0) { j += 1; break; } }
      }
      continue;
    }
    break;
  }
  if (text[j] === '{') {
    const close2 = matchBrace(text, j);
    if (close2 !== -1) return { start: j, end: close2 };
  }
  return { start: i, end: close };
}

// Arrow with an expression body (`const f = (x) => x ? 1 : 0;`): no braces,
// so the span runs from `=>` to the statement's semicolon.
function findExprBody(text, parenOpen) {
  let i = parenOpen;
  let depth = 0;
  for (; i < text.length; i += 1) {
    if (text[i] === '(') depth += 1;
    else if (text[i] === ')') { depth -= 1; if (depth === 0) break; }
  }
  if (i >= text.length) return null;
  // After the parameter list, an arrow's `=>` may only be preceded by a
  // return-type annotation (`: Type`, with generic/object types allowed).
  // Anything else (`.`, `(`, `[`, `as`, `?`) means this is a call/chain or a
  // non-function expression; its nested callbacks are NOT this function.
  let k = i + 1;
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
  const reMethod = /(?:^|[\n;{}])\s*(?:(?:public|private|protected|static|readonly|async|override)\s+)*([A-Za-z_$][\w$]*)\s*\??\s*(?:<[^<>]*>)?\s*\(/g;
  while ((m = reMethod.exec(text)) !== null) {
    const name = m[1];
    if (KEYWORDS.has(name)) continue;
    const paren = m.index + m[0].length - 1;
    // reject plain calls: they are followed by . ; , ) or end of expression
    let j = paren;
    let depth = 0;
    for (; j < text.length; j += 1) {
      if (text[j] === '(') depth += 1;
      else if (text[j] === ')') { depth -= 1; if (depth === 0) break; }
    }
    const after = text.slice(j + 1).replace(/^\s*(?::[^{;=]+)?/, '');
    if (!after.startsWith('{')) continue;
    add(name, m.index, paren);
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

const files = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const asJson = process.argv.includes('--json');
if (files.length === 0) {
  console.error('usage: node scripts/complexity.mjs <file.ts> [more.ts ...] [--json]');
  process.exit(2);
}

const rows = [];
const missing = [];
for (const file of files) {
  if (!existsSync(file)) { missing.push(file); continue; }
  const raw = readFileSync(file, 'utf8');
  const text = strip(raw);
  for (const fn of collectFunctions(text)) {
    const bodyText = text.slice(fn.body.start, fn.body.end + 1);
    const d = countDecisions(bodyText);
    const startLine = lineOf(text, fn.namePos);
    const endLine = lineOf(text, fn.body.end);
    rows.push({
      file,
      name: fn.name,
      complexity: d.total,
      lines: endLine - startLine + 1,
      line: startLine,
      loops: d.loops,
      parts: d,
    });
  }
}

rows.sort((a, b) => b.complexity - a.complexity || b.lines - a.lines);

if (asJson) {
  console.log(JSON.stringify(rows, null, 2));
} else {
  const flag = (r) => (r.complexity > ARG_LIMIT_CRIT ? 'CRIT' : r.complexity > ARG_LIMIT_WARN ? 'WARN' : '');
  const longFlag = (r) => (r.lines > LINES_CRIT ? 'LONG!' : r.lines > LINES_WARN ? 'long' : '');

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
process.exit(0);
