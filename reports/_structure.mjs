// Dry structural report of one TSX/TS file: top-level decls, nested functions,
// branch-operator counts per function. Prints nothing but a table.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const file = process.argv[2];
const src = readFileSync(file, "utf8");
const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);

const line = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;

function branches(node) {
  let n = 0;
  const walk = (x) => {
    if (!x) return;
    if (ts.isIfStatement(x) && !(x.parent && ts.isIfStatement(x.parent) && x.parent.elseStatement === x)) n++;
    if (ts.isConditionalExpression(x)) n++;
    if (ts.isBinaryExpression(x)) {
      const k = x.operatorToken.kind;
      if (k === ts.SyntaxKind.AmpersandAmpersandToken || k === ts.SyntaxKind.BarBarToken || k === ts.SyntaxKind.QuestionQuestionToken) n++;
    }
    if (ts.isSwitchStatement(x)) n += Math.max(1, x.caseBlock.clauses.length);
    if (ts.isCatchClause(x)) n++;
    if (ts.isFunctionLike(x) && x !== node && x.body) return; // own functions counted separately
    ts.forEachChild(x, walk);
  };
  walk(node.body);
  return n;
}

function fnName(node) {
  if (node.name && ts.isIdentifier(node.name)) return node.name.text;
  const p = node.parent;
  if (p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) return p.name.text;
  if (node.parent && ts.isPropertyAssignment(node.parent) && ts.isIdentifier(node.parent.name)) return node.parent.name.text;
  return "(anonymous)";
}

const rows = [];
function collect(node, depth) {
  if (ts.isFunctionLike(node) && node.body) {
    const end = line(node.getEnd());
    rows.push({ depth, name: fnName(node), cplx: branches(node), from: line(node.getStart()), to: end, lines: end - line(node.getStart()) + 1 });
    return; // do not descend: nested functions get their own rows via outer scan
  }
  ts.forEachChild(node, (c) => collect(c, depth));
}

// top-level: scan statements; inside each, find nested fns at depth 2
for (const st of sf.statements) {
  if (ts.isFunctionLike(st) && st.body) {
    const end = line(st.getEnd());
    rows.push({ depth: 1, name: fnName(st), cplx: branches(st), from: line(st.getStart()), to: end, lines: end - line(st.getStart()) + 1 });
    ts.forEachChild(st, function findNested(n) {
      if (n !== st && ts.isFunctionLike(n) && n.body) {
        const e = line(n.getEnd());
        rows.push({ depth: 2, name: fnName(n), cplx: branches(n), from: line(n.getStart()), to: e, lines: e - line(n.getStart()) + 1 });
        return;
      }
      if (n !== st && ts.isFunctionLike(n) && !n.body) return;
      ts.forEachChild(n, findNested);
    });
    continue;
  }
  if (ts.isVariableStatement(st)) {
    for (const d of st.declarationList.declarations) {
      const init = d.initializer;
      if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) {
        const e = line(init.getEnd());
        rows.push({ depth: 1, name: d.name.getText(), cplx: branches(init), from: line(init.getStart()), to: e, lines: e - line(init.getStart()) + 1 });
      }
      if (init && ts.isCallExpression(init) && init.expression.getText() === "memo") {
        const arrow = init.arguments[0];
        if (arrow && ts.isFunctionLike(arrow) && arrow.body) {
          const e = line(arrow.getEnd());
          rows.push({ depth: 1, name: `memo(${d.name.getText()})`, cplx: branches(arrow), from: line(arrow.getStart()), to: e, lines: e - line(arrow.getStart()) + 1 });
        }
      }
    }
  }
  if (ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st)) {
    rows.push({ depth: 0, name: `${ts.SyntaxKind[st.kind]} ${st.name.getText()}`, cplx: 0, from: line(st.getStart()), to: line(st.getEnd()), lines: line(st.getEnd()) - line(st.getStart()) + 1 });
  }
}

rows.sort((a, b) => a.from - b.from);
for (const r of rows) {
  console.log(
    String(r.from).padStart(4), "-", String(r.to).padEnd(4), String(r.lines).padStart(4), "ln",
    "cplx~", String(r.cplx).padStart(3), " ",
    "  ".repeat(r.depth), r.depth === 2 ? "  └ " : "", r.name,
  );
}
console.log("TOTAL lines", sf.getLineAndCharacterOfPosition(sf.getEnd()).line + 1);