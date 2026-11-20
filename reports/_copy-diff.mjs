// Сверка пользовательской копии до/после разбиения страницы.
// Сравниваем два независимых множества:
//   1) кириллические строки — всё, что человек читает (заголовки, тосты, подсказки);
//   2) ASCII-строки с пробелом — имена Tailwind-классов и прочие атрибуты.
// Артефакты эвристики «строка внутри JSX-атрибута» (режимы "sold", пустые "") сюда
// не попадают: после разбиения они живут в обычном коде и к копии не относятся.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const [snapPath, ...files] = process.argv.slice(2);

const isCyr = (t) => /[А-Яа-яЁё]/.test(t);
const isClass = (t) => /^[A-Za-z0-9_[\]/:.%(),!*&>'"-]+( [A-Za-z0-9_[\]/:.%(),!*&>'"-]+)+$/.test(t);

function literalsOf(file) {
  const src = readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out = [];
  const walk = (n) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) out.push(n.text);
    else if (ts.isTemplateExpression(n)) out.push(n.head.text, ...n.templateSpans.map((s) => s.literal.text));
    else if (ts.isJsxText(n)) {
      const t = n.text.replace(/\s+/g, " ").trim();
      if (t) out.push(t);
    }
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return out;
}

const before = JSON.parse(readFileSync(snapPath, "utf8"));
const after = files.flatMap(literalsOf);

const multiset = (list) => {
  const map = new Map();
  for (const t of list) map.set(t, (map.get(t) ?? 0) + 1);
  return map;
};

function compare(name, filter) {
  const a = multiset(before.filter(filter));
  const b = multiset(after.filter(filter));
  const keys = new Set([...a.keys(), ...b.keys()]);
  const diff = [];
  for (const key of keys) {
    const delta = (b.get(key) ?? 0) - (a.get(key) ?? 0);
    if (delta !== 0) diff.push([key, delta]);
  }
  console.log(`${name}: before=${a.size} after=${b.size} ${diff.length === 0 ? "match" : "DIFF"}`);
  for (const [key, delta] of diff) console.log(`   ${delta > 0 ? "+" : "-"} ${JSON.stringify(key)} ${delta}`);
  return diff.length;
}

const problems = compare("кириллица (то, что читает человек)", isCyr) + compare("классы/атрибуты", isClass);
console.log(problems === 0 ? "COPY OK" : "COPY DIFF");
process.exit(problems === 0 ? 0 : 1);