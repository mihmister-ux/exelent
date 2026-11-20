// Fixture with known complexity values to validate scripts/complexity.mjs.
// Each expected number is the formula from the task:
//   1 + if + else-if + case + && + || + ? + catch
interface Row { a: number; b: number }

// 1 + 2 (two ifs) = 3
function plain(a: number): number {
  if (a > 0) return 1;
  if (a < 0) return -1;
  return 0;
}

// if + else-if + else-if = 3 ifs -> 1 + 3 = 4
function chained(x: number): string {
  if (x === 1) return 'one';
  else if (x === 2) return 'two';
  else if (x === 3) return 'three';
  return 'many';
}

// 1 + 3 cases + 1 catch = 5
function withSwitch(s: string): number {
  try {
    switch (s) {
      case 'a':
        return 1;
      case 'b':
        return 2;
      case 'c':
        return 3;
      default:
        return 0;
    }
  } catch (e) {
    return -1;
  }
}

// 1 + 1 && + 1 || + 1 ? = 4
const ternary = (r: Row): number => (r.a > 0 && r.b > 0 ? r.a || r.b : 0);

// 1 + 1 ? = 2; the "?:" inside the string is stripped and must not count
function stringCases(r: Row): string {
  const label = r.a > 0 ? 'pos' : 'neg';
  const tricky = "x ? y : z && a || b if while";
  return `${label}${tricky}`;
}

// 1 + 1 catch + 2 ifs = 4; loops are NOT part of the formula
export function handler(rows: readonly Row[]): number {
  let total = 0;
  for (const r of rows) {
    if (r.a > 0) total += r.a;
    if (r.b > 0) total += r.b;
  }
  try {
    total += 1;
  } catch {
    return 0;
  }
  return total;
}

export const expected = {
  plain: 3,
  chained: 4,
  withSwitch: 5,
  ternary: 4,
  stringCases: 2,
  handler: 4,
};
