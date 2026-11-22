/**
 * make-recipe-book.mjs — собирает кулинарную книгу из markdown + docx-выгрузки.
 *
 *   md (C:\Users\user\Desktop\рецепты.md)  → 65 рецептов (№9–73)
 *   РЕЦЕПТ 1.docx (сохранён в recipes_clean.json) → рецепты №1–8
 *
 * Шаги: parse → merge → HTML+CSS → PDF через headless Chrome (CDP, без npm-зависимостей).
 *
 * Запуск: node scripts/make-recipe-book.mjs
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const ROOT = "C:\\Users\\user\\Desktop\\Excel";
const BOOK = path.join(ROOT, "book");
const MD = path.join(BOOK, "recepty.md");
const JSON_SRC = path.join(BOOK, "recipes_clean.json");
const OUT_HTML = path.join(BOOK, "recipe-book.html");
const OUT_PDF = path.join(BOOK, "РЕЦЕПТЫ-КНИГА.pdf");
const ING_COL = Number(process.env.BOOK_ING_COL || 58);   // ширина колонки состава, мм
// Ширина полосы печати: A4 210 мм - поля 15+15 = 180 мм = 680 px; высота 267 мм = 1009 px.
// Меряем именно в ней — иначе раскладка считается для более широкой страницы, чем бумага.
const PRINT_W = Number(process.env.BOOK_PRINT_W || 680);
const PRINT_H = Number(process.env.BOOK_PRINT_H || 1009);
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

// ─────────────────────────────────────────────────────────────── 1. parse md
const FIELD_RE = {
  time: /^Время(?:\s+приготовления|\s+пропитки|\s+выпечки)?\s*:\s*(.+)$/i,
  servings: /^(?:Порции|Выход|Количество)\s*:\s*(.+)$/i,
};

function unescapeMd(s) {
  return s
    .replace(/\\(\~|\.|\*|\(|\)|\[|\]|#|`|_|>|\+|-|!)/g, "$1")
    .replace(/\u00a0/g, " ")
    .trim();
}

function cleanTitle(raw) {
  const warnings = [];
  let title = raw.trim();
  const paren = /\((?:на скриншоте|источник)[^)]*\)/gi;
  for (const m of title.match(paren) || []) warnings.push(unescapeMd(m.replace(/^\(|\)$/g, "")));
  title = title.replace(paren, " ").replace(/\s{2,}/g, " ").trim();
  return { title, warnings };
}

/** Убирает редакторские вставки из текста шага/ингредиента, возвращая их как пометки. */
function splitNotes(text, warnings) {
  let out = text;
  for (const b of out.match(/\[[^\]]{4,}\]/g) || []) {
    warnings.push(b.slice(1, -1).trim());
    out = out.replace(b, " ");
  }
  for (const p of out.match(/\((?:на скриншоте|в источнике|источник)[^)]*\)/gi) || []) {
    warnings.push(p.slice(1, -1).trim());
    out = out.replace(p, " ");
  }
  return out
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,;:])/g, "$1")
    .trim();
}

/** Первая буква — заглавная (единый вид списка состава). */
function capFirst(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

/** Заголовок в вид «Строчная», сохраняя аббревиатуры и № в тексте. */
function sentenceCase(t) {
  const KEEP = new Set(["ПП", "ПП-ВАФЛИ", "СВЧ", "БЖУ", "А-ЛЯ", "КАДИ-ЧА", "БРИ"]);
  return t
    .split(" ")
    .map((w, i) => {
      const bare = w.replace(/[«»"(),]/g, "");
      if (i === 0) return w[0].toUpperCase() + w.slice(1);
      if (KEEP.has(bare.toUpperCase())) return w;
      return w.toLowerCase();
    })
    .join(" ")
    .replace(/\s+([,.)»])/g, "$1");
}

function parseMd(text) {
  const lines = text.split(/\r?\n/);
  const recipes = [];
  let cur = null;
  let zone = null;

  const push = () => {
    if (cur) recipes.push(cur);
    cur = null;
    zone = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const head = line.match(/^РЕЦЕПТ\s+(\d+)\.\s*(.*)$/);
    if (head) {
      push();
      const { title, warnings } = cleanTitle(head[2]);
      cur = {
        num: Number(head[1]),
        rawTitle: head[2].trim(),
        title: sentenceCase(title),
        groups: [],
        steps: [],
        notes: [],
        warnings,
        meta: { time: "", servings: "" },
        source: "md",
      };
      continue;
    }
    if (!cur) continue;
    if (!line) continue;

    const zoneHead = line.match(/^(Ингредиенты|Приготовление|Заметки)\s*(\([^)]*\))?\s*:\s*$/);
    if (zoneHead) {
      const mark = zoneHead[1];
      zone = mark === "Ингредиенты" ? "ing" : mark === "Приготовление" ? "steps" : "notes";
      const yieldNote = zoneHead[2] ? unescapeMd(zoneHead[2].replace(/^\(|\)$/g, "")) : "";
      if (mark === "Ингредиенты") {
        cur.groups.push([null, []]);
        if (yieldNote && !cur.meta.servings) cur.meta.servings = yieldNote;
      }
      continue;
    }

    if (zone === "ing") {
      const m = line.match(/^[•\-*]\s*(.+)$/);
      if (m) {
        const item = splitNotes(unescapeMd(m[1]), cur.warnings);
        const clean = capFirst(item.replace(/\.$/, "").trim());
        const g = cur.groups[cur.groups.length - 1];
        if (!g[0] && !g[1].length) {
          const label = clean.match(/^(Для\s+[^:]{2,60}):\s*(.*)$/);
          if (label) {
            g[0] = label[1].trim();
            if (label[2].trim()) g[1].push(label[2].trim().replace(/\.$/, ""));
            continue;
          }
        }
        g[1].push(clean);
      }
      continue;
    }
    if (zone === "steps") {
      const m = line.match(/^\d+\\?\.\s*(.+)$/);
      if (m) {
        const step = splitNotes(unescapeMd(m[1]), cur.warnings).trim();
        if (step) cur.steps.push(step);
      }
      continue;
    }
    if (zone === "notes") {
      const m = line.match(/^[•\-*]\s*(.+)$/);
      if (m) {
        const note = unescapeMd(m[1]).replace(/\.$/, "");
        const t = note.match(FIELD_RE.time);
        const s = note.match(FIELD_RE.servings);
        if (t) cur.meta.time = t[1].trim();
        else if (s) cur.meta.servings = s[1].trim();
        else cur.notes.push(note);
      }
      continue;
    }
    // текст до первого раздела — считаем заметкой
    if (!cur.groups.length && !cur.steps.length) cur.notes.push(unescapeMd(line));
  }
  push();
  return recipes.filter((r) => r.steps.length || r.groups.length);
}

// ───────────────────────────────────── 2. merge: docx-выгрузка (№1–8) + метаданные
const parsedJson = JSON.parse(fs.readFileSync(JSON_SRC, "utf8"));
const jsonByNum = new Map(parsedJson.recipes.map((r) => [r.num, r]));

const md = fs.readFileSync(MD, "utf8");
const mdRecipes = parseMd(md);

const byNum = new Map();
for (const r of mdRecipes) byNum.set(r.num, r);

// рецепты, которых в md нет (это и есть содержимое «РЕЦЕПТ 1.docx»)
const docxOnly = [];
for (const r of parsedJson.recipes) {
  if (byNum.has(r.num)) continue;
  docxOnly.push({
    num: r.num,
    rawTitle: r.raw_title,
    title: r.title,
    groups: r.groups.map(([label, items]) => [label, items.map((i) => i.trim().replace(/\.$/, ""))]),
    steps: r.steps,
    notes: r.notes || [],
    warnings: r.warning ? [r.warning] : [],
    meta: { time: r.time || "", servings: r.servings || "" },
    source: "docx",
  });
}
for (const r of docxOnly) byNum.set(r.num, r);

// md-рецепты дополняем структурой ингредиентов и предупреждениями из json
for (const r of mdRecipes) {
  const j = jsonByNum.get(r.num);
  if (!j) continue;
  const labelled = j.groups.some(([label]) => label);
  const mdFlat = r.groups.reduce((n, [, items]) => n + items.length, 0);
  const jFlat = j.groups.reduce((n, [, items]) => n + items.length, 0);
  if (labelled || mdFlat === 0) {
    r.groups = j.groups.map(([label, items]) => [label, items.map((i) => i.trim().replace(/\.$/, ""))]);
  }
  if (!r.meta.time && j.time) r.meta.time = j.time;
  if (!r.meta.servings && j.servings) r.meta.servings = j.servings;
  if (j.warning && !r.warnings.includes(j.warning)) r.warnings.push(j.warning);
  if (!r.steps.length && j.steps.length) r.steps = j.steps;
}

// ─────────────────────────────────────────────────────────── 3. категории
// Порядок и названия — как в постановке; напитки и заготовки вынесены
// отдельными разделами, чтобы ни один рецепт не потерялся.
const CATEGORIES = [
  { id: "first", code: "I", title: "Первые блюда", nums: [50] },
  {
    id: "second",
    code: "II",
    title: "Вторые блюда и закуски",
    nums: [14, 15, 16, 17, 18, 22, 23, 28, 33, 34, 40, 60, 62, 64, 67, 73],
  },
  {
    id: "dessert",
    code: "III",
    title: "Десерты и выпечка",
    nums: [
      1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 19, 20, 21, 24, 25, 26, 27, 30, 31, 32, 35, 36, 38, 39,
      41, 42, 43, 47, 49, 51, 53, 54, 56, 57, 58, 59, 63, 65, 66, 68, 69, 70, 71, 72,
    ],
  },
  { id: "drinks", code: "IV", title: "Напитки и смузи", nums: [45, 48, 52, 55] },
  { id: "pantry", code: "V", title: "Соусы, пасты и заготовки", nums: [10, 29, 37, 44, 46, 61] },
];

const allNums = CATEGORIES.flatMap((c) => c.nums).sort((a, b) => a - b);
const missing = [...byNum.keys()].filter((n) => !allNums.includes(n));
const unknown = allNums.filter((n) => !byNum.has(n));
if (missing.length || unknown.length) {
  throw new Error(`категории не сходятся: лишние=${missing} отсутствующие=${unknown}`);
}

// ──────────────────────────────────────────────────────────── 4. HTML + CSS
const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const pageOf = new Map(); // заполняется после первой сборки PDF
function ingredientsHtml(r) {
  const groups = r.groups.length ? r.groups : [[null, []]];
  return groups
    .map(([label, items]) => {
      const head = label ? `<p class="ing-label">${esc(label)}</p>` : "";
      const list = items
        .filter((i) => i.trim())
        .map((i) => `<li>${esc(i.trim().replace(/;\s*$/, ""))}</li>`)
        .join("");
      return `${head}<ul class="ing-list">${list}</ul>`;
    })
    .join("");
}

function notesHtml(r) {
  const out = [];
  const seen = new Set();
  const push = (kind, text) => {
    const t = text.trim().replace(/^\(|\)$/g, "").replace(/\.$/, "");
    const k = t.toLowerCase();
    if (!t || seen.has(k)) return;
    seen.add(k);
    if (kind === "tip") out.push(`<p class="tip"><b>Совет.</b> ${esc(t)}</p>`);
    else out.push(`<p class="warn"><b>Уточнить.</b> ${esc(t)}</p>`);
  };
  for (const n of r.notes || []) push("tip", n);
  for (const w of r.warnings || []) push("warn", w);
  return out.join("");
}

function cardHtml(r) {
  const meta = [r.meta.time, r.meta.servings].filter(Boolean).join(" · ");
  const steps = r.steps.length
    ? `<ol class="steps">${r.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>`
    : `<p class="empty">Шаги в источнике отсутствуют.</p>`;
  return `<article class="card" data-num="${r.num}">
  <header class="card-head">
    <span class="num">№ ${String(r.num).padStart(2, "0")}</span>
    <h3 class="card-title">${esc(r.title)}</h3>
    ${meta ? `<span class="meta">${esc(meta)}</span>` : ""}
  </header>
  <div class="card-body">
    <div class="col-ing">
      <p class="col-head">Ингредиенты</p>
      ${ingredientsHtml(r)}
    </div>
    <div class="col-steps">
      <p class="col-head">Приготовление</p>
      ${steps}
      ${notesHtml(r)}
    </div>
  </div>
</article>`;
}

function sectionHeadHtml(cat) {
  const n = cat.nums.length;
  const word = n === 1 ? "рецепт" : n < 5 ? "рецепта" : "рецептов";
  return `<div class="section-head">
    <p class="section-kicker">Раздел ${cat.code}</p>
    <h2 class="section-title">${esc(cat.title)}</h2>
    <p class="section-sub">${n} ${word}</p>
  </div>`;
}

function sectionHtml(cat) {
  return `<section class="section" id="${cat.id}">
${sectionHeadHtml(cat)}
${cat.nums.map((n) => cardHtml(byNum.get(n))).join("\n")}
</section>`;
}

const contents = CATEGORIES.map(
  (c) => `<li><span class="toc-code">${c.code}</span>
    <span class="toc-title">${esc(c.title)}</span>
    <span class="toc-dots"></span>
    <span class="toc-num" data-toc="${c.id}">—</span></li>`
).join("");

const HTML = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>РЕЦЕПТЫ · домашняя кухня</title>
<style>
  @page { size: A4; margin: 15mm; }
  @page :first { margin: 15mm; }

  :root {
    --ink: #221f1b;
    --muted: #6f665c;
    --hair: #cfc6b8;
    --accent: #a9553a;
    --tint: #f6f2ea;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: Constantia, Georgia, "Times New Roman", serif;
    font-size: 11.5pt;          /* текст 11.5pt — в рамке 11–12pt */
    line-height: 1.28;
    color: var(--ink);
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  h1, h2, h3 { margin: 0; font-weight: 700; }

  /* ── титул ───────────────────────────────────────────── */
  .cover { height: 249mm; display: flex; flex-direction: column; justify-content: center; }
  .cover-kicker { font-family: "Segoe UI", sans-serif; font-size: 10pt; letter-spacing: .22em;
                  text-transform: uppercase; color: var(--muted); margin: 0 0 6mm; }
  .cover h1 { font-family: Georgia, serif; font-size: 54pt; line-height: 1; letter-spacing: .02em; }
  .cover-rule { width: 60mm; height: 1.2mm; background: var(--accent); margin: 8mm 0; }
  .cover-sub { font-size: 13pt; font-style: italic; color: var(--ink); max-width: 120mm; }
  .cover-meta { margin-top: 14mm; font-family: "Segoe UI", sans-serif; font-size: 9pt; color: var(--muted); }

  /* ── оглавление ──────────────────────────────────────── */
  .contents { break-before: page; }
  .contents h2 { font-family: Georgia, serif; font-size: 26pt; margin-bottom: 2mm; }
  .contents .lead { font-size: 11pt; font-style: italic; color: var(--muted); margin: 0 0 8mm; }
  ul.toc { list-style: none; margin: 0; padding: 0; }
  ul.toc li { display: flex; align-items: baseline; gap: 3mm; padding: 3.2mm 0;
              border-bottom: .3mm solid var(--hair); font-size: 12pt; }
  .toc-code { font-family: "Segoe UI", sans-serif; font-size: 9pt; font-weight: 700;
              color: var(--accent); width: 8mm; }
  .toc-title { font-weight: 700; }
  .toc-dots { flex: 1; border-bottom: .3mm dotted var(--hair); }
  .toc-num { font-family: "Segoe UI", sans-serif; font-size: 10pt; color: var(--muted); }

  /* ── лист = ровно одна страница A4 (раскладка посчитана заранее) ── */
  .sheet {
    break-before: page;
    /* Высота НЕ задаётся вообще — ни height, ни min-height. Лист занимает
       столько, сколько занимает содержимое, поэтому текст физически не может
       вылезти за свой лист и наложиться на соседний: переполнение просто
       уедет на следующий лист. Новую страницу даёт break-before, а не высота.
       (min-height:267mm пробовал — он равен полосе печати ровно, Chrome
       видит бокс на самой границе и выталкивает последнюю карточку: +1 стр.) */
    height: auto;
    display: block;          /* не flex: иначе карточки сжимаются и текст режется */
    overflow: visible;
  }
  .sheet:first-child { break-before: auto; }
  .sheet .card:last-child { margin-bottom: 0; }
  .sheet .section-head { break-after: avoid; }

  /* ── раздел ──────────────────────────────────────────── */
  .section-head { border-left: 2mm solid var(--accent); padding: 0 0 0 5mm; margin-bottom: 5mm; }
  .section-kicker { font-family: "Segoe UI", sans-serif; font-size: 9pt; font-weight: 700;
                    letter-spacing: .2em; text-transform: uppercase; color: var(--accent); margin: 0; }
  .section-title { font-family: Georgia, serif; font-size: 16pt; margin: 1.5mm 0 0; }  /* заголовок 16pt */
  .section-sub { font-family: "Segoe UI", sans-serif; font-size: 9.5pt; color: var(--muted); margin: 1mm 0 0; }

  /* ── карточка: не рвётся между страницами ────────────── */
  .card {
    break-inside: avoid; page-break-inside: avoid;
    height: auto; min-height: 0;          /* высота по контенту, без капкана */
    overflow: visible;                    /* текст не режется и не наезжает */
    margin: 0 0 4mm;                      /* между карточками < 0.5 см */
    padding: 2.6mm 3.4mm 2.8mm;
    background: var(--tint);
    border-left: 1.2mm solid var(--accent);
  }
  .card-head { display: flex; align-items: baseline; gap: 3mm;
               border-bottom: .3mm solid var(--hair); padding-bottom: 1.4mm; margin-bottom: 2mm; }
  .num { font-family: "Segoe UI", sans-serif; font-size: 9.5pt; font-weight: 700; color: var(--accent); }
  .card-title { font-size: 14pt; flex: 1; }   /* заголовок карточки 14pt */
  .meta { font-family: "Segoe UI", sans-serif; font-size: 9pt; color: var(--muted); white-space: nowrap; }
  .card-body { display: grid; grid-template-columns: ${ING_COL}mm 1fr; gap: 5mm; }
  .col-head { font-family: "Segoe UI", sans-serif; font-size: 8.5pt; font-weight: 700;
              letter-spacing: .16em; text-transform: uppercase; color: var(--accent); margin: 0 0 1mm; }
  .ing-label { font-size: 10pt; font-weight: 700; color: var(--muted); margin: 1.2mm 0 .4mm; }
  .ing-list { list-style: none; margin: 0; padding: 0; }
  .ing-list li { font-size: 11pt; line-height: 1.22; padding-left: 3.4mm; text-indent: -3.4mm; margin-bottom: 0; }
  .ing-list li::before { content: "· "; color: var(--accent); font-weight: 700; }
  ol.steps { margin: 0; padding: 0; list-style: none; counter-reset: s; }
  ol.steps li { font-size: 11.5pt; line-height: 1.28; padding-left: 5.6mm; text-indent: -5.6mm;
                margin-bottom: .7mm; }
  ol.steps li::before { counter-increment: s; content: counter(s) ". "; color: var(--accent); font-weight: 700; }
  .tip, .warn { font-size: 10pt; line-height: 1.26; font-style: italic; margin: 1.2mm 0 0;
                padding-left: 3mm; border-left: .8mm solid var(--accent); color: var(--muted); }
  .warn { border-left-color: #b07a3c; color: #7a5326; }
  .empty { font-size: 11pt; font-style: italic; color: var(--muted); margin: 0; }
</style>
</head>
<body>
<section class="cover">
  <p class="cover-kicker">Домашняя кулинарная коллекция</p>
  <h1>РЕЦЕПТЫ</h1>
  <div class="cover-rule"></div>
  <p class="cover-sub">73 рецепта: первые блюда, вторые, десерты, напитки и заготовки</p>
  <p class="cover-meta">Собрано из архива: рецепты.md (№9–73) и РЕЦЕПТ 1.docx (№1–8)</p>
</section>

<section class="contents">
  <h2>Содержание</h2>
  <p class="lead">Карточка устроена одинаково: слева состав, справа приготовление. Карточки не разрываются между страницами.</p>
  <ul class="toc">${contents}</ul>
</section>

${"<!--SHEETS-->"}
</body>
</html>`;

// ──────────────────────────────────────────── 6. Chrome по CDP (без npm-зависимостей)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function openChrome(port = 9333) {
  const profile = path.join(BOOK, "_chrome-profile");
  fs.rmSync(profile, { recursive: true, force: true });
  fs.mkdirSync(profile, { recursive: true });

  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--allow-file-access-from-files",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    { stdio: "ignore", detached: false }
  );

  let version = null;
  for (let i = 0; i < 60 && !version; i++) {
    try {
      version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
    } catch {
      await sleep(250);
    }
  }
  if (!version) throw new Error("Chrome не поднял отладочный порт");

  const ws = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener("open", res, { once: true });
    ws.addEventListener("error", rej, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    }
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });

  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  await send("Page.enable", {}, sessionId);
  await send("Runtime.enable", {}, sessionId);
  await send("Emulation.setEmulatedMedia", { media: "print" }, sessionId);
  // ВАЖНО: мерить надо в ширине полосы печати, а не в ширине окна.
  // A4 210 мм минус поля 15+15 = 180 мм = 680 px. При 800 px строки длиннее,
  // карточки выходят ниже реальных, и раскладка «влезает» только на экране.
  await send("Emulation.setDeviceMetricsOverride",
    { width: PRINT_W, height: PRINT_H, deviceScaleFactor: 1, mobile: false }, sessionId);

  const open = async (htmlPath, expectCards) => {
    const url = "file:///" + htmlPath.replace(/\\/g, "/").replace(/^\/+/, "");
    await send("Page.navigate", { url }, sessionId);
    for (let i = 0; i < 160; i++) {
      await sleep(250);
      const st = await send(
        "Runtime.evaluate",
        {
          expression: `document.readyState + ':' + document.querySelectorAll('.card').length`,
          returnByValue: true,
        },
        sessionId
      );
      const [state, n] = String(st.result.value).split(":");
      if (state === "complete" && Number(n) >= expectCards) break;
    }
    await send("Runtime.evaluate", { expression: "document.fonts.ready", awaitPromise: true }, sessionId);
    await sleep(350);
  };

  const evaluate = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, returnByValue: true }, sessionId);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || "ошибка в браузере");
    return r.result.value;
  };

  const close = async () => {
    try {
      ws.close();
    } catch {}
    try {
      process.kill(chrome.pid);
    } catch {}
    await sleep(250);
  };

  return { version: version.Browser, open, send, sessionId, evaluate, close };
}

/** Измеряет блоки (шапки разделов и карточки) в порядке документа. */
async function measureBlocks(measureHtmlPath) {
  const total = CATEGORIES.reduce((n, c) => n + c.nums.length, 0);
  const c = await openChrome(9334);
  await c.open(measureHtmlPath, total);
  const json = await c.evaluate(`(() => {
    const PX_MM = 25.4 / 96;
    const out = [];
    for (const sec of document.querySelectorAll('.section')) {
      const h = sec.querySelector('.section-head');
      out.push({ kind: 'head', id: sec.id, mm: +(h.getBoundingClientRect().height * PX_MM).toFixed(2) });
      for (const card of sec.querySelectorAll('.card')) {
        out.push({ kind: 'card', num: +card.dataset.num,
                   mm: +(card.getBoundingClientRect().height * PX_MM).toFixed(2) });
      }
    }
    return JSON.stringify(out);
  })()`);
  await c.close();
  return JSON.parse(json);
}

async function pdfFromHtml(htmlPath, pdfPath, port = 9333) {
  const cardCount = CATEGORIES.reduce((n, c) => n + c.nums.length, 0);
  const chrome = await openChrome(port);
  console.log("chrome:", chrome.version);
  await chrome.open(htmlPath, cardCount);

  const metrics = JSON.parse(
    await chrome.evaluate(`(() => {
      const PX_MM = 25.4 / 96, CAP = 267;
      const cards = [...document.querySelectorAll('.card')];
      const h = cards.map(c => c.getBoundingClientRect().height * PX_MM);
      const pick = (sel) => [...document.querySelectorAll(sel)]
        .map(e => parseFloat(getComputedStyle(e).fontSize) * 72 / 96);
      const stat = (a) => a.length ? { min: +Math.min(...a).toFixed(1), max: +Math.max(...a).toFixed(1) } : null;
      return JSON.stringify({
        cards: cards.length,
        sheets: document.querySelectorAll('.sheet').length,
        heights: h.map(x => Math.round(x * 10) / 10),
        max: Math.round(Math.max(...h) * 10) / 10,
        min: Math.round(Math.min(...h) * 10) / 10,
        over: h.filter(x => x > CAP).length,
        overflowSheets: [...document.querySelectorAll('.sheet')]
          .filter((s) => {
            const box = s.getBoundingClientRect();
            const bottom = Math.max(...[...s.children].map((c) => c.getBoundingClientRect().bottom));
            return bottom - box.top > s.clientHeight + 1;
          }).length,
        sheetFill: [...document.querySelectorAll('.sheet')].map((s) => {
          const box = s.getBoundingClientRect();
          const bottom = Math.max(...[...s.children].map((c) => c.getBoundingClientRect().bottom));
          return +(((bottom - box.top) * PX_MM)).toFixed(1);
        }),
        fonts: {
          ingredient: stat(pick('.ing-list li')),
          step: stat(pick('.steps li')),
          cardTitle: stat(pick('.card-title')),
          sectionTitle: stat(pick('.section-title')),
          note: stat(pick('.tip, .warn'))
        }
      });
    })()`)
  );

  const footer = `<div style="width:100%;font-family:'Segoe UI',sans-serif;font-size:8pt;color:#6f665c;
      padding:0 15mm;display:flex;justify-content:space-between;">
      <span>РЕЦЕПТЫ · домашняя коллекция</span>
      <span>стр. <span class="pageNumber"></span> из <span class="totalPages"></span></span>
    </div>`;
  const header = `<div style="width:100%;font-family:'Segoe UI',sans-serif;font-size:8pt;color:#a9553a;
      padding:0 15mm;text-align:right;">73 рецепта</div>`;

  const { data } = await chrome.send(
    "Page.printToPDF",
    {
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: true,
      headerTemplate: header,
      footerTemplate: footer,
      marginTop: 0.5906,
      marginBottom: 0.5906,
      marginLeft: 0.5906,
      marginRight: 0.5906,
      transferMode: "ReturnAsBase64",
    },
    chrome.sessionId
  );
  fs.writeFileSync(pdfPath, Buffer.from(data, "base64"));
  await chrome.close();

  return {
    pdfPath,
    cards: metrics.cards,
    sheets: metrics.sheets,
    maxCardMm: metrics.max,
    minCardMm: metrics.min,
    overPage: metrics.over,
    overflowSheets: metrics.overflowSheets,
    sheetFill: metrics.sheetFill,
    fonts: metrics.fonts,
    tallest: metrics.heights
      .map((mm, i) => ({ mm, i }))
      .sort((a, b) => b.mm - a.mm)
      .slice(0, 5),
  };
}


// ─────────────── 4b. первая сборка: нужна только чтобы измерить блоки в браузере
// В режиме измерения все разделы идут подряд, без постраничной раскладки.
const measureHtml = HTML.replace("<!--SHEETS-->", CATEGORIES.map(sectionHtml).join("\n")).replace(
  "</style>",
  `
  /* режим измерения: всё в один поток */
  .section { break-before: auto; }
  .card { break-inside: auto; }
  </style>`
);
const MEASURE_HTML = path.join(BOOK, "_measure.html");
fs.writeFileSync(MEASURE_HTML, measureHtml, "utf8");

const PAGE_MM = 267;   // A4 минус поля 15 мм
const GAP_MM = 4;      // отступ между карточками

const sizes = await measureBlocks(MEASURE_HTML);
if (sizes.length !== CATEGORIES.reduce((n, c) => n + c.nums.length + 1, 0)) {
  throw new Error(`измерено ${sizes.length} блоков, ожидалось ${CATEGORIES.reduce((n, c) => n + c.nums.length + 1, 0)}`);
}

// ─────────────── 4c. раскладка по страницам: раздел начинается с новой страницы,
// карточка не переносится, разрывы страниц ставятся вручную
const pages = [];
let cur = { items: [], used: 0 };
const flush = () => {
  if (cur.items.length) pages.push(cur);
  cur = { items: [], used: 0 };
};

let si = 0;
for (const cat of CATEGORIES) {
  flush();                                   // каждый раздел — с новой страницы
  const head = sizes[si++];
  cur.items.push({ kind: "head", cat, mm: head.mm });
  cur.used = head.mm + 5;                    // + отступ под шапкой раздела

  for (const num of cat.nums) {
    const block = sizes[si++];
    const need = block.mm + (cur.items.length ? GAP_MM : 0);
    if (cur.used + need > PAGE_MM && cur.items.length > 1) flush();
    cur.items.push({ kind: "card", num, mm: block.mm });
    cur.used += need;
  }
  flush();
}

const sheets = pages
  .map((pg, i) => {
    const body = pg.items
      .map((it) =>
        it.kind === "head" ? sectionHeadHtml(it.cat) : cardHtml(byNum.get(it.num))
      )
      .join("\n");
    return `<section class="sheet" data-page="${i + 1}">\n${body}\n</section>`;
  })
  .join("\n");

// план раскладки — для отчёта и для QA
fs.writeFileSync(
  path.join(BOOK, "_layout.json"),
  JSON.stringify(
    pages.map((pg, i) => ({
      sheet: i + 1,
      usedMm: +pg.used.toFixed(1),
      items: pg.items.map((it) =>
        it.kind === "head" ? { kind: "head", title: it.cat.title } : { kind: "card", num: it.num, mm: it.mm }
      ),
    })),
    null,
    2
  ),
  "utf8"
);

const finalHtml = HTML.replace("<!--SHEETS-->", sheets);
fs.writeFileSync(OUT_HTML, finalHtml, "utf8");

// ──────────────────────────────────────────── 5. манифест того, что реально нарисовано
// QA по PDF сверяется именно с ним, а не с исходным JSON (текст мог быть почищен).
const manifest = CATEGORIES.flatMap((c) =>
  c.nums.map((n) => {
    const r = byNum.get(n);
    return {
      num: n,
      category: c.title,
      title: r.title,
      steps: r.steps.map((s) => s.trim()).filter(Boolean),
      ingredients: r.groups.flatMap(([, items]) => items.map((i) => i.trim()).filter(Boolean)),
    };
  })
);
fs.writeFileSync(path.join(BOOK, "_manifest.json"), JSON.stringify(manifest, null, 2), "utf8");

const res = await pdfFromHtml(OUT_HTML, OUT_PDF);

// ─────────────────────────────────────────────────────────────── 7. отчёт
const report = {
  source: {
    md: { path: MD, recipes: mdRecipes.length },
    docx: { path: "РЕЦЕПТ 1.docx → recipes_clean.json", recipes: docxOnly.length },
    total: byNum.size,
  },
  categories: CATEGORIES.map((c) => ({ title: c.title, count: c.nums.length })),
  files: { html: OUT_HTML, pdf: OUT_PDF },
  layout: {
    pageSize: "A4, поля 15 мм",
    cardGapMm: GAP_MM,
    sheets: res.sheets,
    maxCardMm: res.maxCardMm,
    minCardMm: res.minCardMm,
    cardsTallerThanPage: res.overPage,
    sheetsOverflowing: res.overflowSheets,
    sheetFillMm: res.sheetFill,
    cardsPerSheet: pages.map((pg) => pg.items.filter((it) => it.kind === "card").length),
    fontsPt: res.fonts,
  },
  tallestCards: res.tallest.map(({ i, mm }) => ({ index: i + 1, mm })),
};
console.log(JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(BOOK, "_build.json"), JSON.stringify(report, null, 2), "utf8");
