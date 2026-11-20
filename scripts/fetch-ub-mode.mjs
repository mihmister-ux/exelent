#!/usr/bin/env node
// Fetch upstream unclebob/ub-mode SKILL.md into the DSH skills dir.
// Sandbox TLS is unreliable here, so the raw body is passed in via a file
// (one indirection: caller saves the web_fetch result, we only write it).
// Usage: node scripts/fetch-ub-mode.mjs <source-file> [dest-dir]
import { readFileSync, writeFileSync, copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const src = process.argv[2];
const destDir = resolve(process.argv[3] ?? join(process.env.USERPROFILE ?? '.', '.dsh', 'skills', 'ub-mode'));

if (!src || !existsSync(src)) {
  console.error(`FAIL: source not found: ${src}`);
  process.exit(1);
}
const body = readFileSync(src, 'utf8');
if (!body.startsWith('---')) {
  console.error('FAIL: source does not start with YAML frontmatter');
  process.exit(1);
}
if (!/^name:\s*ub-mode\s*$/m.test(body)) {
  console.error('FAIL: frontmatter has no name: ub-mode');
  process.exit(1);
}
mkdirSync(destDir, { recursive: true });
const target = join(destDir, 'SKILL.md');
if (existsSync(target)) copyFileSync(target, `${target}.prev`);
writeFileSync(target, body, 'utf8');
console.log(`OK  wrote ${target} (${body.length} bytes)`);
