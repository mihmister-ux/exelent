#!/usr/bin/env node
// RECONNAISSANCE ONLY.
// Counts how the three memory files would split across projects.
// Reads Брифы/*.md and prints a dry report. It NEVER writes, moves, renames or
// rewrites any memory file - no write API is imported at all (readFileSync and
// existsSync only), so a bug here cannot damage the memory.
//
// Usage: node scripts/split-memory.mjs [--dir=<path>] [--json] [--explain]
//
// Classification is a keyword heuristic, block-level and line-level. It is a
// mapping aid for a human decision, not an authority: every number below is
// "this looks like project X", never "this belongs to project X".

import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const FILES = ['00_PROJECT_CONTEXT.md', '01_HISTORY.md', '02_ROADMAP.md'];
const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const GENERAL = 'общее';

// Weighted keyword patterns per project. Weights: a strong proper noun or a
// project-specific identifier (3) beats a generic topic word (2) which beats a
// merely suggestive word (1). \b is unreliable around Cyrillic in JS, so
// Cyrillic patterns are written as plain substrings on purpose.
const PROJECTS = [
  {
    id: 'exelent',
    label: 'Excel / EXELent',
    patterns: [
      [/\bEXELent\b/gi, 3],
      [/\bExcel\b/gi, 3],
      [/датаматрикс|data\s?matrix/gi, 3],
      [/честн\w*\s+знак|chestny/gi, 3],
      [/AddItem\w*|ItemsPage|ItemCard|ShelfPage|ShelfGroups|ArchivePage|ArchiveTiles/i, 3],
      [/shelf-view|archive-data|new-item-draft|shelf-tabs/i, 3],
      [/срок\w*/gi, 2],
      [/парсер/gi, 2],
      [/сч[её]т/gi, 2],
      [/товар/gi, 2],
      [/поставщик/gi, 2],
      [/склад/gi, 2],
      [/журнал/gi, 2],
      [/уценк/gi, 2],
      [/штрихкод|штрих-код/gi, 2],
      [/ячейк|формул/gi, 1],
    ],
  },
  {
    id: 'wardrobe',
    label: 'Гардероб',
    patterns: [
      [/гардероб/gi, 3],
      [/\bwardrobe\b/gi, 3],
      [/\baiwardrobe\b/gi, 3],
      [/одежд/gi, 2],
      [/вещ[ьи]\b/gi, 2],
    ],
  },
  {
    id: 'professor',
    label: 'Профессор / AI_Professor',
    patterns: [
      [/профессор/gi, 3],
      [/\bAI_?Professor\b/gi, 3],
      [/преподава/gi, 2],
      [/лекц/gi, 2],
      [/студент/gi, 2],
      [/экзамен/gi, 2],
    ],
  },
  {
    id: 'harness',
    label: 'Харнесс / DSH',
    patterns: [
      [/харнесс/gi, 3],
      [/\bDSH\b/gi, 3],
      [/deepseek\s+harness/gi, 3],
      [/\bub-mode\b/gi, 3],
      [/planning-lite/gi, 3],
      [/\bdcp\b/gi, 3],
      [/\bcordis\b/gi, 3],
      [/скилл|skill/gi, 2],
      [/плагин|mcp|субагент/gi, 2],
      [/контекст|компакц|токен/gi, 1],
      [/модел[ьи]|flash|\bpro\b|\bsol\b/gi, 1],
    ],
  },
];

// A single weight-1 hit is noise ("Урок:" in a retro, "Стиль общения"), so a
// line needs this much before it is attributed at all. Same idea for blocks.
const MIN_LINE_SCORE = 2;
const MIN_BLOCK_SCORE = 3;
const PURE_SHARE = 0.7;
const HALF_SHARE = 0.4;

function labelOf(id) {
  if (id === GENERAL) return GENERAL;
  const p = PROJECTS.find((x) => x.id === id);
  return p ? p.label : id;
}

function norm(text) {
  const noBom = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  return noBom.replace(/\r\n?/g, '\n');
}

function loadFiles(dir) {
  return FILES.map((name) => {
    const path = join(dir, name);
    if (!existsSync(path)) return { name, path, missing: true, lines: [] };
    const text = norm(readFileSync(path, 'utf8'));
    return { name, path, missing: false, text, lines: text.split('\n') };
  });
}

function scoreLine(line, isHeading) {
  const out = Object.create(null);
  for (const p of PROJECTS) {
    let s = 0;
    for (const [re, w] of p.patterns) {
      const found = line.match(re);
      if (found) s += w * Math.min(found.length, 5);
    }
    out[p.id] = isHeading ? s * 3 : s;
  }
  return out;
}

function argmax(scores, minScore) {
  const ranked = PROJECTS.map((p) => ({ id: p.id, v: scores[p.id] || 0 })).sort((a, z) => z.v - a.v);
  const best = ranked[0];
  if (!best || best.v <= 0 || best.v < minScore) return { id: null, score: best ? best.v : 0, tie: false };
  const tie = !!ranked[1] && ranked[1].v === best.v;
  // A tie means the line genuinely belongs to more than one project: report it
  // as "общее" instead of letting array order silently decide.
  return { id: tie ? null : best.id, score: best.v, tie };
}

function buildBlocks(file, lines) {
  const blocks = [];
  let cur = null;
  for (let i = 0; i < lines.length; i += 1) {
    const m = /^(#{1,6})\s+(.*)$/.exec(lines[i]);
    if (m) {
      cur = { file, heading: m[2].trim(), level: m[1].length, start: i + 1, lines: [lines[i]] };
      blocks.push(cur);
    } else if (!cur) {
      cur = { file, heading: '(преамбула)', level: 0, start: i + 1, lines: [lines[i]] };
      blocks.push(cur);
    } else {
      cur.lines.push(lines[i]);
    }
  }
  for (const b of blocks) b.end = b.start + b.lines.length - 1;
  return blocks;
}

function measurePurity(b) {
  const counts = Object.create(null);
  let attributed = 0;
  let content = 0;
  for (let i = 0; i < b.lines.length; i += 1) {
    if (b.lines[i].trim() === '') continue;
    content += 1;
    const a = b.lineAttr[i];
    if (a === null) continue;
    counts[a] = (counts[a] || 0) + 1;
    attributed += 1;
  }
  const topCount = Math.max(0, ...Object.values(counts));
  b.contentLines = content; // every non-blank line: the real size of the block
  b.attributedLines = attributed; // only lines that matched a project
  b.counts = counts;
  b.purity = attributed ? topCount / attributed : 0;
  b.purityOwner = topCount ? Object.keys(counts).find((k) => counts[k] === topCount) : null;
  return b;
}

function scoreBlock(b) {
  b.scores = Object.create(null);
  b.lineAttr = [];
  for (let i = 0; i < b.lines.length; i += 1) {
    const line = b.lines[i];
    const isHeading = i === 0 && b.level > 0;
    const sc = scoreLine(line, isHeading);
    for (const p of PROJECTS) b.scores[p.id] = (b.scores[p.id] || 0) + sc[p.id];
    const a = argmax(sc, MIN_LINE_SCORE);
    b.lineAttr.push(line.trim() === '' ? null : a.id);
  }
  return measurePurity(b);
}

function classifyBlock(b) {
  const top = argmax(b.scores, MIN_BLOCK_SCORE);
  b.project = top.id || GENERAL;
  b.blockTie = top.tie;
  b.total = PROJECTS.reduce((s, p) => s + (b.scores[p.id] || 0), 0);
  const others = PROJECTS.filter((p) => p.id !== top.id)
    .map((p) => ({ id: p.id, v: b.scores[p.id] || 0 }))
    .filter((o) => o.v > 0)
    .sort((a, z) => z.v - a.v);
  b.mixed = !!top.id && others.length > 0 && others[0].v >= 2 && others[0].v >= b.scores[top.id] * 0.35;
  b.second = b.mixed ? others[0] : null;
  return b;
}

function analyse(dir) {
  const loaded = loadFiles(dir);
  const blocks = [];
  for (const f of loaded) {
    if (!f.missing) blocks.push(...buildBlocks(f.name, f.lines));
  }
  for (const b of blocks) classifyBlock(scoreBlock(b));
  return { loaded, blocks };
}

function blankBuckets() {
  const out = Object.create(null);
  for (const p of PROJECTS) out[p.id] = { lines: 0, blocks: 0, examples: [] };
  out[GENERAL] = { lines: 0, blocks: 0, examples: [] };
  return out;
}

function addBlockToProjects(b, perProject) {
  const bucket = perProject[b.project];
  bucket.blocks += 1;
  if (bucket.examples.length < 3) bucket.examples.push(`${b.file}:${b.start} ${b.heading}`);
  let content = 0;
  let blank = 0;
  for (let i = 0; i < b.lines.length; i += 1) {
    if (b.lines[i].trim() === '') {
      blank += 1;
      continue;
    }
    content += 1;
    perProject[b.lineAttr[i] || GENERAL].lines += 1;
  }
  return { content, blank };
}

function addBlockToMatrix(b, matrix, samples) {
  for (let i = 0; i < b.lines.length; i += 1) {
    const line = b.lines[i];
    if (line.trim() === '') continue;
    const key = b.lineAttr[i] || GENERAL;
    if (!matrix[key]) matrix[key] = Object.create(null);
    matrix[key][b.file] = (matrix[key][b.file] || 0) + 1;
    if (!samples[key]) samples[key] = [];
    if (samples[key].length < 4 && line.trim().length > 3) {
      samples[key].push(`${b.file}:${b.start + i} ${line.trim().slice(0, 90)}`);
    }
  }
}

function aggregate(blocks) {
  const perProject = blankBuckets();
  const matrix = Object.create(null);
  const matrixSample = Object.create(null);
  let totalLines = 0;
  let totalBlank = 0;
  for (const b of blocks) {
    const c = addBlockToProjects(b, perProject);
    totalLines += c.content;
    totalBlank += c.blank;
    addBlockToMatrix(b, matrix, matrixSample);
  }
  return { perProject, matrix, matrixSample, totalLines, totalBlank };
}

function buildRows(perProject, totalLines) {
  const order = [...PROJECTS.map((p) => p.id), GENERAL];
  return order
    .map((id) => ({
      project: labelOf(id),
      id,
      lines: perProject[id].lines,
      pct: totalLines ? Math.round((perProject[id].lines / totalLines) * 100) : 0,
      blocks: perProject[id].blocks,
      examples: perProject[id].examples,
    }))
    .filter((r) => r.lines > 0 || r.blocks > 0);
}

function buildFileRows(loaded, blocks) {
  return loaded.map((f) => {
    const own = blocks.filter((b) => b.file === f.name);
    const byProject = Object.create(null);
    for (const b of own) byProject[b.project] = (byProject[b.project] || 0) + b.lines.length;
    return { file: f.name, missing: !!f.missing, lines: f.lines.length, blocks: own.length, byProject };
  });
}

function summarisePurity(blocks) {
  const pure = blocks.filter((b) => b.purity >= PURE_SHARE && b.purityOwner && b.purityOwner !== GENERAL);
  const half = blocks.filter((b) => b.purity >= HALF_SHARE && b.purity < PURE_SHARE);
  const soup = blocks.filter((b) => b.purity < HALF_SHARE);
  const byProject = Object.create(null);
  for (const b of pure) byProject[b.purityOwner] = (byProject[b.purityOwner] || 0) + 1;
  return {
    pureBlocks: pure.map((b) => ({ file: b.file, start: b.start, end: b.end, heading: b.heading, owner: b.purityOwner, purity: b.purity })),
    halfBlocks: half.map((b) => ({ file: b.file, start: b.start, end: b.end, heading: b.heading, counts: b.counts, purity: b.purity })),
    soupBlocks: soup.map((b) => ({
      file: b.file,
      start: b.start,
      end: b.end,
      heading: b.heading,
      counts: b.counts,
      purity: b.purity,
      project: b.project,
    })),
    pureByProject: byProject,
  };
}

export function report(dir) {
  const { loaded, blocks } = analyse(dir);
  const { perProject, matrix, matrixSample, totalLines, totalBlank } = aggregate(blocks);
  return {
    dir,
    files: buildFileRows(loaded, blocks),
    rows: buildRows(perProject, totalLines),
    matrix,
    matrixSample,
    mixed: blocks.filter((b) => b.mixed),
    general: blocks.filter((b) => b.project === GENERAL),
    ...summarisePurity(blocks),
    totalLines,
    totalBlocks: blocks.length,
    totalBlank,
  };
}

function pad(s, n) {
  const v = String(s);
  return v + ' '.repeat(Math.max(0, n - v.length));
}

function formatCounts(counts) {
  return Object.entries(counts)
    .sort((a, z) => z[1] - a[1])
    .map(([k, v]) => `${k}:${v}`)
    .join(' ');
}

function headerLines(r) {
  const L = ['РАЗВЕДКА ПАМЯТИ (только чтение, ничего не переносится)', `каталог: ${r.dir}`, '', 'Файлы:'];
  for (const f of r.files) {
    L.push(f.missing ? `  MISSING  ${f.file}` : `  ${pad(f.file, 22)} ${pad(f.lines, 5)} строк   ${pad(f.blocks, 3)} блоков`);
  }
  L.push('');
  L.push(`Строк с содержимым: ${r.totalLines}   блоков: ${r.totalBlocks}   пустых строк: ${r.totalBlank}`);
  return L;
}

function projectTableLines(r) {
  const L = [''];
  L.push(`${pad('проект', 26)} ${pad('строк', 7)} ${pad('%', 5)} ${pad('блоков', 7)} примеры заголовков`);
  L.push('-'.repeat(110));
  for (const row of r.rows) {
    L.push(`${pad(row.project, 26)} ${pad(row.lines, 7)} ${pad(row.pct + '%', 5)} ${pad(row.blocks, 7)} ${row.examples[0] || ''}`);
    for (const ex of row.examples.slice(1)) L.push(`${' '.repeat(26)} ${' '.repeat(7)} ${' '.repeat(5)} ${' '.repeat(7)} ${ex}`);
  }
  return L;
}

function matrixLines(r) {
  const L = ['', 'Матрица «проект x файл», строк:'];
  L.push(`${pad('проект', 26)} ${pad('CONTEXT', 8)} ${pad('HISTORY', 8)} ${pad('ROADMAP', 8)} итого`);
  L.push('-'.repeat(64));
  for (const row of r.rows) {
    const m = r.matrix[row.id] || {};
    L.push(
      `${pad(row.project, 26)} ${pad(m['00_PROJECT_CONTEXT.md'] || 0, 8)} ${pad(m['01_HISTORY.md'] || 0, 8)} ${pad(m['02_ROADMAP.md'] || 0, 8)} ${row.lines}`,
    );
  }
  return L;
}

function orphanLines(r) {
  const L = ['', `Блоки без назначенного проекта (ничья по очкам или нет ключевых слов): ${r.general.length}`];
  for (const b of r.general) L.push(`  ${b.file}:${b.start}-${b.end}  ${b.heading}`);
  L.push('', `Смешанные блоки (по очкам ключевых слов): ${r.mixed.length}`);
  for (const b of r.mixed) {
    const others = PROJECTS.filter((p) => p.id !== b.project && (b.scores[p.id] || 0) > 0)
      .map((p) => `${p.id}:${b.scores[p.id]}`)
      .join(' ');
    L.push(`  ${b.file}:${b.start}-${b.end}  [${b.project} ${b.scores[b.project]}] vs ${others}  «${b.heading}»`);
  }
  return L;
}

function purityLines(r) {
  const L = ['', 'Чистота блоков (доля строк одного проекта внутри блока):'];
  L.push(`  чистых (>=70%, есть хозяин): ${r.pureBlocks.length}`);
  for (const p of PROJECTS) {
    const n = r.pureByProject[p.id] || 0;
    if (n) L.push(`    ${p.id}: ${n}`);
  }
  L.push(`  «мухи с котлетами» (40-70%): ${r.halfBlocks.length}`);
  for (const b of r.halfBlocks) {
    L.push(`    ${b.file}:${b.start}-${b.end}  ${Math.round(b.purity * 100)}%  ${formatCounts(b.counts)}  «${b.heading}»`);
  }
  L.push(`  каша (<40% ни у кого): ${r.soupBlocks.length}`);
  for (const b of r.soupBlocks) {
    const parts = formatCounts(b.counts) || 'нет попаданий';
    L.push(`    ${b.file}:${b.start}-${b.end}  ${Math.round(b.purity * 100)}%  ${parts}  «${b.heading}»`);
  }
  return L;
}

function tailLines(r) {
  const projects = r.rows.filter((x) => x.id !== GENERAL).length;
  const L = ['', 'UTF-8 проверка: ' + (containsCyrillic(r) ? 'кириллица читается корректно, U+FFFD нет' : 'ВНИМАНИЕ: кириллицы не найдено')];
  L.push('');
  L.push(`Итог: ${projects} проекта(ов) => до ${projects * 3} файлов (CONTEXT/HISTORY/ROADMAP на проект)`);
  if (r.general.length) L.push(`Плюс ${r.general.length} блок(ов) без хозяина — решить: общий файл или в проект.`);
  return L;
}

function printHuman(r) {
  return [...headerLines(r), ...projectTableLines(r), ...matrixLines(r), ...orphanLines(r), ...purityLines(r), ...tailLines(r)].join('\n');
}

function containsCyrillic(r) {
  const sample = JSON.stringify(r.rows.map((x) => x.project));
  return /[А-Яа-яЁё]/.test(sample) && !/\uFFFD/.test(sample);
}

function blocksLines(dir) {
  const { blocks } = analyse(dir);
  const L = [`${pad('блок', 25)} ${pad('строк', 6)} ${pad('опозн', 6)} ${pad('чистота', 8)} ${pad('хозяин', 10)} состав`];
  L.push('-'.repeat(100));
  for (const b of blocks) {
    L.push(
      `${pad(`${b.file.replace('_PROJECT_CONTEXT.md', 'CTX').replace('01_HISTORY.md', 'HIST').replace('02_ROADMAP.md', 'ROAD')}:${b.start}`, 25)} ` +
        `${pad(b.contentLines, 6)} ${pad(b.attributedLines, 6)} ${pad(Math.round(b.purity * 100) + '%', 8)} ${pad(b.purityOwner || '—', 10)} ${formatCounts(b.counts) || 'нет попаданий'}`,
    );
  }
  const total = blocks.reduce((s, b) => s + b.contentLines, 0);
  const attributed = blocks.reduce((s, b) => s + b.attributedLines, 0);
  L.push('-'.repeat(100));
  L.push(
    `блоков=${blocks.length}  строк=${total}  опознано=${attributed}  чистых=${blocks.filter((x) => x.purity >= PURE_SHARE && x.purityOwner && x.purityOwner !== GENERAL).length}`,
  );
  return L.join('\n');
}

function blockViewLines(dir, spec) {
  const { blocks } = analyse(dir);
  const key = spec.replace(/^.*[\\/]/, '');
  const b = blocks.find((x) => `${x.file}:${x.start}` === spec || `${x.file}:${x.start}` === key || x.heading.includes(spec));
  if (!b) return `Блок не найден: ${spec}`;
  const L = [`БЛОК ${b.file}:${b.start}-${b.end}  «${b.heading}»  проект=${b.project}  чистота=${Math.round(b.purity * 100)}%`];
  for (let i = 0; i < b.lines.length; i += 1) {
    if (b.lines[i].trim() === '') continue;
    const tag = pad(b.lineAttr[i] || '—', 10);
    L.push(`${pad(b.start + i, 5)} [${tag}] ${b.lines[i].trim().slice(0, 110)}`);
  }
  return L.join('\n');
}

function parseArgs(argv) {
  const out = { dir: join(REPO_ROOT, 'Брифы'), json: false, explain: false, block: null, blocks: false };
  for (const a of argv) {
    if (a === '--json') out.json = true;
    else if (a === '--explain') out.explain = true;
    else if (a === '--blocks') out.blocks = true;
    else if (a.startsWith('--block=')) out.block = a.slice(8);
    else if (a.startsWith('--dir=')) out.dir = resolve(a.slice(6));
  }
  return out;
}

function explainLines(r) {
  const L = ['', 'ПРИМЕРЫ СТРОК ПО ПРОЕКТАМ (для проверки, не для переноса)'];
  for (const row of r.rows) {
    L.push('', `[${row.project}]`);
    for (const s of r.matrixSample[row.id] || []) L.push(`  ${s}`);
  }
  return L.join('\n');
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  if (args.block) {
    process.stdout.write(blockViewLines(args.dir, args.block) + '\n');
  } else if (args.blocks) {
    process.stdout.write(blocksLines(args.dir) + '\n');
  } else {
    const r = report(args.dir);
    if (args.json) {
      console.log(JSON.stringify(r, null, 2));
    } else {
      process.stdout.write(printHuman(r) + '\n');
      if (args.explain) process.stdout.write(explainLines(r) + '\n');
    }
  }
}