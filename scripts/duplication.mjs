#!/usr/bin/env node
// Structural duplication finder (no deps, no internet).
// Finds runs of >= --min consecutive significant lines that occur in 2+ places.
// "Significant" = not empty, not a comment, not an import. Lines are compared
// with whitespace/indent collapsed, so re-indented copies still match.
// Gaps (an ignored line, or a jump to another file) break a run: a block must be
// contiguous in the source, so it is reported with an honest start..end range.
// Usage: node scripts/duplication.mjs [--min=6] [--top=10] [--root=src] [--json] [--all]
//   --all  also scan *.test.ts / *.spec.tsx (excluded by default: test copies are noise)
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const argv = process.argv.slice(2);
const flag = (name, dflt) => {
  const hit = argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!hit) return dflt;
  const eq = hit.indexOf('=');
  return eq === -1 ? true : hit.slice(eq + 1);
};

const MIN = Number(flag('min', 6));
const TOP = Number(flag('top', 10));
const ROOT = String(flag('root', 'src'));
const AS_JSON = argv.includes('--json');
const INCLUDE_TESTS = argv.includes('--all');

if (!Number.isFinite(MIN) || MIN < 2) {
  console.error('usage: node scripts/duplication.mjs [--min=6] [--top=10] [--root=src] [--json] [--all]');
  process.exit(2);
}
if (!existsSync(ROOT)) {
  console.error(`root not found: ${ROOT}`);
  process.exit(2);
}

// ---------- collect sources ----------

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(full);
  }
  return out;
}

const isTest = (p) => /\.(test|spec)\.[tj]sx?$/.test(p);

const files = walk(ROOT)
  .filter((f) => INCLUDE_TESTS || !isTest(f))
  .map((f) => relative(process.cwd(), f).split(sep).join('/'))
  .sort();

// ---------- line filtering ----------

const IMPORT_LINE = /^(import\b|import\s*\(|import\s*\{)/;
const REEXPORT_FROM = /^\}\s*from\s*['"]/;

// Collapse every whitespace run to a single space, then trim: indent-insensitive.
const normalize = (line) => line.trim().replace(/\s+/g, ' ');

function significantLines(absPath) {
  const raw = readFileSync(absPath, 'utf8').split(/\r?\n/);
  const kept = [];
  let inBlock = false;
  for (let i = 0; i < raw.length; i += 1) {
    const t = raw[i].trim();
    if (inBlock) {
      if (t.includes('*/')) inBlock = false;
      continue;
    }
    if (t.startsWith('/*')) {
      if (!t.includes('*/')) inBlock = true;
      continue;
    }
    if (t === '' || t.startsWith('//')) continue;
    if (IMPORT_LINE.test(t) || REEXPORT_FROM.test(t)) continue;
    kept.push({ norm: normalize(raw[i]), orig: i + 1 });
  }
  return kept;
}

// Split kept lines into runs of consecutive ORIGINAL line numbers. An ignored
// line in the middle leaves a hole, so the two sides cannot form one block.
function toRuns(relPath, kept) {
  const runs = [];
  let cur = null;
  for (const item of kept) {
    if (cur && item.orig === cur.items[cur.items.length - 1].orig + 1) {
      cur.items.push(item);
    } else {
      cur = { file: relPath, items: [item] };
      runs.push(cur);
    }
  }
  return runs;
}

const runs = [];
let scannedLines = 0;
for (const relPath of files) {
  const kept = significantLines(relPath);
  scannedLines += kept.length;
  for (const run of toRuns(relPath, kept)) if (run.items.length >= MIN) runs.push(run);
}

// ---------- hash every window of MIN lines ----------
// A window is identified by run index + offset; equal keys mean the paired
// lines are identical up to whitespace.

const SEP = '\u0001';
const buckets = new Map();
for (let r = 0; r < runs.length; r += 1) {
  const { items } = runs[r];
  for (let i = 0; i + MIN <= items.length; i += 1) {
    let key = '';
    for (let k = 0; k < MIN; k += 1) key += items[i + k].norm + SEP;
    let arr = buckets.get(key);
    if (!arr) { arr = []; buckets.set(key, arr); }
    if (arr.length < 500) arr.push({ run: r, i });
  }
}

// ---------- grow each duplicate group to its maximal block ----------

const lineAt = (run, i) => {
  const items = runs[run].items;
  return i >= 0 && i < items.length ? items[i] : null;
};

const covered = new Set();
const key = (run, i) => `${run}:${i}`;

// Deterministic order: by first occurrence (file path, then line number).
const groups = [];
for (const [hash, occ] of buckets) {
  if (occ.length < 2) continue;
  const first = runs[occ[0].run].items[occ[0].i];
  groups.push({ hash, occ, file: runs[occ[0].run].file, line: first.orig });
}
groups.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line));

const findings = [];
for (const g of groups) {
  // Skip occurrences already swallowed by a longer block we have reported.
  const live = g.occ.filter((o) => !covered.has(key(o.run, o.i)));
  if (live.length < 2) continue;

  const start = live.map((o) => ({ run: o.run, i: o.i }));
  let len = MIN;

  // Grow forward while every copy still agrees.
  for (;;) {
    const head = lineAt(start[0].run, start[0].i + len);
    if (!head) break;
    let ok = true;
    for (let k = 1; k < start.length; k += 1) {
      const l = lineAt(start[k].run, start[k].i + len);
      if (!l || l.norm !== head.norm) { ok = false; break; }
    }
    if (!ok) break;
    len += 1;
  }

  // Grow backward the same way (each copy shifts its own start).
  for (;;) {
    const prev = lineAt(start[0].run, start[0].i - 1);
    if (!prev) break;
    let ok = true;
    for (let k = 1; k < start.length; k += 1) {
      const l = lineAt(start[k].run, start[k].i - 1);
      if (!l || l.norm !== prev.norm) { ok = false; break; }
    }
    if (!ok) break;
    for (const s of start) s.i -= 1;
    len += 1;
  }

  for (const s of start) for (let k = 0; k < len; k += 1) covered.add(key(s.run, s.i + k));

  const places = start
    .map((s) => {
      const items = runs[s.run].items;
      return {
        file: runs[s.run].file,
        from: items[s.i].orig,
        to: items[s.i + len - 1].orig,
      };
    })
    .sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.from - b.from));

  findings.push({ length: len, preview: runs[start[0].run].items[start[0].i].norm, places });
}

findings.sort((a, b) => b.length - a.length || b.places.length - a.places.length || (a.places[0].file < b.places[0].file ? -1 : 1));

// ---------- report ----------

const totalLines = findings.reduce((n, f) => n + f.length * f.places.length, 0);
const filesInvolved = new Set(findings.flatMap((f) => f.places.map((p) => p.file))).size;

if (AS_JSON) {
  console.log(JSON.stringify({ min: MIN, files: files.length, scannedLines, findings }, null, 2));
  process.exit(0);
}

const shown = findings.slice(0, TOP);
const short = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

for (let idx = 0; idx < shown.length; idx += 1) {
  const f = shown[idx];
  console.log(`#${idx + 1}  ${f.length} lines  x${f.places.length}   ${short(f.preview, 72)}`);
  for (const p of f.places) console.log(`     ${p.file}:${p.from}-${p.to}`);
  console.log('');
}

const dupLines = findings.reduce((n, f) => n + f.length * (f.places.length - 1), 0);
console.log(
  `SUMMARY  min=${MIN}  files=${files.length}  lines=${scannedLines}  ` +
  `blocks=${findings.length}  shown=${shown.length}  ` +
  `duplicateLines=${dupLines}  touched=${filesInvolved}`,
);
if (findings.length === 0) console.log(`NO DUPLICATES of >= ${MIN} consecutive significant lines.`);
process.exit(0);
