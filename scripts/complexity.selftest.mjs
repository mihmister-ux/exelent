#!/usr/bin/env node
// Self-test for scripts/complexity.mjs. Pins the numbers the analyzer reports,
// so a parser fix cannot silently change them. Run from the repo root:
//   node scripts/complexity.selftest.mjs
import { analyzeFile, analyzeSource } from './complexity.mjs';

let checked = 0;
let failures = 0;

function eq(label, actual, expected) {
  checked += 1;
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) return;
  failures += 1;
  console.log(`FAIL ${label}\n     expected ${e}\n     actual   ${a}`);
}

/** name:complexity:lines, in the order the analyzer collected them */
const shape = (src) => analyzeSource(src).map((r) => `${r.name}:${r.complexity}:${r.lines}`);

// ---------------------------------------------------------------------------
// 1. The committed fixture: its `expected` map is the contract.
const fixture = analyzeFile('scripts/complexity.fixture.ts');
const EXPECTED = { plain: 3, chained: 4, withSwitch: 5, ternary: 4, stringCases: 2, handler: 4 };
for (const [name, want] of Object.entries(EXPECTED)) {
  const row = fixture.find((r) => r.name === name);
  eq(`fixture ${name}`, row ? row.complexity : null, want);
}
eq('fixture: one row per declared function', fixture.length, Object.keys(EXPECTED).length);

// ---------------------------------------------------------------------------
// 2. Signature shapes the parser used to mis-read. Each case is a snippet with
//    the exact complexity and line count the formula demands.
const CASES = [
  // Multi-line destructuring parameter: `}: CardProps) {` closes a PARAMETER,
  // not the body. Before the fix this reported 1 cplx / 1 line.
  [
    'multi-line destructuring props',
    `export function Card({
  title,
  body,
}: CardProps) {
  const flags = title ? 1 : 0;
  return <div>{flags}{body}</div>;
}`,
    ['Card:2:7'],
  ],
  // Same shape on an arrow function.
  [
    'arrow with destructured parameter',
    `const render = ({ id }: Row) => {
  return id > 0 ? id : 0;
};`,
    ['render:2:3'],
  ],
  // Return type holds a block AND continues with `| null`: the block is a type,
  // the body is the block after it. Before the fix this function was lost.
  [
    'object return type, then union',
    `function resolve(a: number, b: number): { day: number; month: number } | null {
  if (a > 12 && b <= 12) return { day: a, month: b };
  return null;
}`,
    ['resolve:3:4'],
  ],
  // Return type is a function type (`: (raw) => void`): its `=>` must not be
  // mistaken for the function's own arrow, or the body shrinks to the callback.
  [
    'function-type return annotation',
    `export function useHandler(setCode: (raw: string) => void): (raw: string) => void {
  const next = setCode;
  return (raw: string) => {
    next(raw);
  };
}`,
    ['useHandler:1:6'],
  ],
  // A ternary inside JSX is a branch, not a function declaration.
  [
    'jsx ternary is not a function',
    `export function Panel({ on }: Props) {
  return <div>{on ? <b>yes</b> : <i>no</i>}</div>;
}`,
    ['Panel:2:3'],
  ],
  // Object-literal method: body starts at `{`, not at the parameter braces.
  [
    'object-literal method',
    `const handlers = {
  onSave(row: Row) {
    return row.ok ? 1 : 0;
  },
};`,
    ['onSave:2:3'],
  ],
  // Object type as the return type, then the body.
  [
    'object return type then body',
    `function make(): { id: number } {
  return { id: 1 };
}`,
    ['make:1:3'],
  ],
  // Overload signatures have no body: only the implementation is a function.
  [
    'overload signatures are skipped',
    `function ping(input: string): string;
function ping(input: number): number;
function ping(input: unknown): string {
  return typeof input === 'string' ? input : String(input);
}`,
    ['ping:2:3'],
  ],
  // `?.` and `??` are not ternaries.
  [
    'optional chaining and nullish coal',
    `function peek(list: Row[] | null): number {
  return list?.[0]?.id ?? 0;
}`,
    ['peek:1:3'],
  ],
  // Generics on the declaration, defaults and a trailing comma in the params.
  [
    'generic declaration, default params',
    `function sum(
  rows: Row[],
  scale: number = 1,
): number {
  return rows.reduce((acc, r) => acc + (r.ok ? r.n : 0) * scale, 0);
}`,
    ['sum:2:6'],
  ],
  // A call that takes a callback is not a function declaration.
  [
    'call with callback is not a function',
    `const rows = items.map((row) => {
  if (row.ok) return row;
  return null;
});`,
    [],
  ],
  // Generic + union return type.
  [
    'generic with union return',
    `export function first<T>(items: T[]): T | null {
  if (!items.length) return null;
  return items[0];
}`,
    ['first:2:4'],
  ],
];

for (const [label, src, expected] of CASES) eq(label, shape(src), expected);

console.log(failures ? `\nFAILED  ${failures} of ${checked}` : `\nSELFTEST OK  ${checked} checks`);
process.exitCode = failures ? 1 : 0;