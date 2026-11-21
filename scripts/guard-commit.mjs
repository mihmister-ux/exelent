#!/usr/bin/env node
/**
 * guard-commit.mjs — server-side twin of scripts/guard-staged.mjs.
 * Used by .github/workflows/guard.yml on push and pull_request.
 *
 * Block: *.bak, .env* (except .env.example), dist/, node_modules/,
 *        reports/video/, files over 10 MB.
 * Exit 0 = clean, 1 = junk found, 2 = bad usage / missing git data.
 *
 * GitHub passes inputs as env vars (no shell interpolation of commit SHAs).
 *   GUARD_EVENT=push|pull_request
 *   GUARD_BEFORE=<sha>       (push)
 *   GUARD_BASE=<sha>         (pull_request)
 *   GUARD_FIRST_PUSH=1       (push with no parent - scan HEAD tree)
 */
import { git, gitTry } from './lib/git-quiet.mjs';

const MAX_BYTES = 10 * 1024 * 1024;
const event = process.env.GUARD_EVENT || 'push';
const before = process.env.GUARD_BEFORE || '';
const base = process.env.GUARD_BASE || '';
const firstPush = process.env.GUARD_FIRST_PUSH === '1' || /^0+$/.test(before);

function commitExists(sha) {
  if (!sha) return false;
  return gitTry(['cat-file', '-e', `${sha}^{commit}`]).ok;
}

function violation(p, size) {
  const baseName = p.split('/').pop();
  if (p.endsWith('.bak')) return 'backup file (.bak)';
  if (/^\.env($|\.)/.test(baseName) && baseName !== '.env.example') return 'secrets (.env)';
  if (p === 'dist' || p.startsWith('dist/') || p.includes('/dist/')) return 'build output (dist/)';
  if (p === 'node_modules' || p.startsWith('node_modules/') || p.includes('/node_modules/')) return 'dependencies (node_modules/)';
  if (p === 'reports/video' || p.startsWith('reports/video/') || p.includes('/reports/video/')) return 'heavy media (reports/video/)';
  if (p === 'Брифы' || p.startsWith('Брифы/') || p.includes('/Брифы/')) return 'project memory (Брифы/)';
  if (size !== null && size > MAX_BYTES) return `file over 10 MB (${(size / 1024 / 1024).toFixed(1)} MB)`;
  return null;
}

let files = [];
try {
  if (event === 'pull_request') {
    if (!commitExists(base)) throw new Error(`merge base ${base || '(empty)'} is not available`);
    files = git(['diff', '--name-only', '--diff-filter=ACMR', '-z', `${base}..HEAD`])
      .split('\0').filter(Boolean);
    console.log(`Guard: checking PR range ${base}..HEAD`);
  } else if (firstPush) {
    files = git(['ls-tree', '-r', '--name-only', '-z', 'HEAD']).split('\0').filter(Boolean);
    console.log('Guard: first push - checking full HEAD tree');
  } else {
    if (!commitExists(before)) throw new Error(`parent commit ${before} is not available`);
    files = git(['diff', '--name-only', '--diff-filter=ACMR', '-z', `${before}..HEAD`])
      .split('\0').filter(Boolean);
    console.log(`Guard: checking push range ${before}..HEAD`);
  }
} catch (e) {
  console.error(`::error::guard-commit: ${e.message}`);
  process.exit(2);
}

const blocked = [];
for (const f of files) {
  const p = f.replace(/\\/g, '/');
  const sizeRes = gitTry(['cat-file', '-s', `HEAD:${f}`]);
  const size = sizeRes.ok ? Number(sizeRes.out.trim()) : null;
  const why = violation(p, size);
  if (why) blocked.push({ f: p, why });
}

if (blocked.length) {
  console.error('::error::Junk files found in commit:');
  for (const { f, why } of blocked) {
    console.error(`::error file=${f},title=Junk file::${f} — ${why}`);
    console.error(`   REJECTED: ${f} — ${why}`);
  }
  console.error('Remove the files above (or add them to .gitignore) and push again.');
  process.exit(1);
}

console.log(`Guard: checked ${files.length} file(s) — clean.`);
process.exit(0);
