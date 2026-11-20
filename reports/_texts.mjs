// Снимок/сверка видимого текста: JSX-текст, строковые атрибуты JSX и
// строки/шаблоны с кириллицей или пробелом (тосты, подписи, примечания).
// Доказывает, что перенос разметки не поменял ни одной надписи/класса.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const [mode, ...rest] = process.argv.slice(2);
const opt = mode === "--out" ? "--out" : "--check";
const optIdx = rest.indexOf(opt);
// usage: --out snap.json files... — без повтора режима в rest.
const snapPath = optIdx >= 0 ? rest[optIdx + 1] : rest[0];
const files = optIdx >= 0 ? rest.filter((_, i) => i !== optIdx && i !== optIdx + 1) : rest.slice(1);

const visible = (t) => /[А-Яа-яЁё]/.test(t) || /\s/.test(t);

function inJsx(node) {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isJsxAttribute(p)) return true;
    if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isModuleDeclaration(p)) return false;
    if (ts.isSourceFile(p)) return false;
  }
  return false;
}

function textsOf(file) {
  const src = readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out = [];
  const walk = (n) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      if (inJsx(n) || visible(n.text)) out.push(n.text);
    } else if (ts.isTemplateExpression(n)) {
      for (const q of [n.head, ...n.templateSpans.map((s) => s.literal)]) {
        if (visible(q.text)) out.push(q.text);
      }
    } else if (ts.isJsxText(n)) {
      const t = n.text.replace(/\s+/g, " ").trim();
      if (t) out.push(t);
    }
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return out;
}

const all = [];
for (const f of files) for (const t of textsOf(f)) all.push(t);
all.sort();

if (mode === "--out") {
  writeFileSync(snapPath, JSON.stringify(all, null, 2));
  console.log(`saved ${all.length} strings -> ${snapPath}`);
} else if (mode === "--check") {
  const before = JSON.parse(readFileSync(snapPath, "utf8"));
  const count = (list) => {
    const m = new Map();
    for (const t of list) m.set(t, (m.get(t) ?? 0) + 1);
    return m;
  };
  const b = count(before);
  const a = count(all);
  const keys = new Set([...b.keys(), ...a.keys()]);
  const removed = [];
  const added = [];
  for (const k of keys) {
    const d = (a.get(k) ?? 0) - (b.get(k) ?? 0);
    if (d < 0) removed.push([k, d]);
    if (d > 0) added.push([k, d]);
  }
  console.log(`before=${before.length} after=${all.length} multiset=${removed.length === 0 && added.length === 0 ? "match" : "diff"}`);
  for (const [r, d] of removed) console.log("  - ", JSON.stringify(r), d);
  for (const [x, d] of added) console.log("  + ", JSON.stringify(x), d);
  console.log(removed.length === 0 && added.length === 0 ? "TEXTS OK" : "TEXTS DIFF");
} else {
  console.error("usage: --out snap.json files... | --check snap.json files...");
  process.exit(2);
}