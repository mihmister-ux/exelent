#!/usr/bin/env node
/**
 * fix-skill-frontmatter.mjs — чинит фронтматтер локальных скиллов под
 * @deepseek-ai/dsh-skill-filesystem (DSH >= текущей версии).
 *
 * Причина: старый формат ключей (camelCase `disableModelInvocation`,
 * `userInvocable`) и незакавыченные строки с `: ` внутри description
 * → YAML-парсер отбрасывает скилл ЦЕЛИКОМ, молча.
 *
 * Канон: name, description, whenToUse, disable-model-invocation,
 * user-invocable, metadata (version/category/tags).
 *
 * Usage: node fix-skill-frontmatter.mjs [--dry]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DRY = process.argv.includes('--dry');
const ROOT = path.join(os.homedir(), '.dsh', 'skills');

const q = (s) => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

function parseFront(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return null;
  const fields = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i < 1) continue;
    const key = line.slice(0, i).trim();
    let value = line.slice(i + 1).trim();
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1).replace(/\\"/g, '"');
    fields[key] = value;
  }
  return { fields, body: text.slice(m[0].length) };
}

function build(fields) {
  const lines = ['---'];
  lines.push(`name: ${fields.name}`);
  lines.push(`description: ${q(fields.description || '')}`);
  if (fields.whenToUse) lines.push(`whenToUse: ${q(fields.whenToUse)}`);
  lines.push('disable-model-invocation: false');
  lines.push('user-invocable: true');
  const meta = [];
  if (fields.version) meta.push(`  version: ${q(fields.version)}`);
  if (fields.category) meta.push(`  category: ${fields.category}`);
  if (fields.tags) meta.push(`  tags: ${fields.tags}`);
  if (meta.length) lines.push('metadata:', ...meta);
  lines.push('---', '');
  return lines.join('\n');
}

let fixed = 0;
for (const dir of fs.readdirSync(ROOT)) {
  const file = path.join(ROOT, dir, 'SKILL.md');
  if (!fs.existsSync(file)) continue;
  const parsed = parseFront(fs.readFileSync(file, 'utf8'));
  if (!parsed) {
    console.log(`SKIP  ${dir} — нет фронтматтера`);
    continue;
  }
  const { fields, body } = parsed;
  const needs =
    'disableModelInvocation' in fields ||
    'userInvocable' in fields ||
    !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fields.name || '') ||
    !fields.description;
  if (!needs) {
    console.log(`OK    ${dir}`);
    continue;
  }
  if (!DRY) fs.writeFileSync(file + '.bak', fs.readFileSync(file));
  const next = build(fields) + body.replace(/^\r?\n/, '');
  if (!DRY) fs.writeFileSync(file, next);
  fixed++;
  console.log(`FIX   ${dir} → name/description/quoted keys`);
}

console.log(DRY ? 'DRY-RUN' : `исправлено: ${fixed}`);