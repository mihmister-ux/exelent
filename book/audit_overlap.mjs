// Аудит ПЕРЕСЕЧЕНИЙ в готовой вёрстке. Числовой, без глаз:
// для каждой карточки проверяются все пары текстовых блоков, выход за границы
// карточки и листа. Так «налезает / не налезает» становится фактом, а не мнением.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const BOOK = "C:\\Users\\user\\Desktop\\Excel\\book";
const HTML = path.join(BOOK, "recipe-book.html");
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9341;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(port) {
  const profile = path.join(BOOK, "_chrome-profile-audit"); // абсолютный путь, не относительный
  fs.rmSync(profile, { recursive: true, force: true });
  fs.mkdirSync(profile, { recursive: true });
  const chrome = spawn(CHROME, [
    "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--disable-extensions", "--allow-file-access-from-files",
    `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "about:blank",
  ], { stdio: "ignore" });

  let version = null;
  for (let i = 0; i < 80 && !version; i++) {
    try { version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); }
    catch { await sleep(250); }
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
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id); pending.delete(m.id);
      m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result);
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });

  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  await send("Page.enable", {}, sessionId);
  await send("Runtime.enable", {}, sessionId);
  await send("Emulation.setEmulatedMedia", { media: "print" }, sessionId);
  // ширина полосы печати: A4 210 мм - поля 15+15 = 180 мм = 680 px
  await send("Emulation.setDeviceMetricsOverride",
    { width: 680, height: 1009, deviceScaleFactor: 1, mobile: false }, sessionId);

  const url = "file:///" + HTML.replace(/\\/g, "/").replace(/^\/+/, "");
  await send("Page.navigate", { url }, sessionId);
  for (let i = 0; i < 160; i++) {
    await sleep(200);
    const st = await send("Runtime.evaluate",
      { expression: `document.readyState + ':' + document.querySelectorAll('.card').length`, returnByValue: true }, sessionId);
    const [s, n] = String(st.result.value).split(":");
    if (s === "complete" && Number(n) > 0) break;
  }
  await send("Runtime.evaluate", { expression: "document.fonts.ready", awaitPromise: true }, sessionId);
  await sleep(400);

  const evaluate = async (expr) => {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true }, sessionId);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || "ошибка в странице");
    return r.result.value;
  };
  const close = async () => {
    try { ws.close(); } catch {}
    try { process.kill(chrome.pid); } catch {}
  };
  return { evaluate, close, version: version.Browser };
}

const AUDIT = `(() => {
  const PX = 25.4 / 96;                     // px -> мм
  const R = (e) => e.getBoundingClientRect();
  const mm = (v) => +(v * PX).toFixed(2);
  const rel = (a, b) => {                   // пересечение двух прямоугольников, px
    const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    return (w > 0.5 && h > 0.5) ? { w: +w.toFixed(1), h: +h.toFixed(1) } : null;
  };
  const isAnc = (a, b) => a.contains(b) || b.contains(a);
  const ownText = (e) => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length);

  const cards = [...document.querySelectorAll('.card')];
  const report = [], bad = [];

  for (const card of cards) {
    const cr = R(card);
    const num = +card.dataset.num;
    const issues = [];

    // 1. текст внутри карточки: все листовые блоки с собственным текстом
    const leaves = [...card.querySelectorAll('*')].filter(e => ownText(e) && R(e).height > 0);
    for (let i = 0; i < leaves.length; i++) {
      for (let j = i + 1; j < leaves.length; j++) {
        const a = leaves[i], b = leaves[j];
        if (isAnc(a, b)) continue;
        const it = rel(R(a), R(b));
        if (it) issues.push({ t: 'text-overlap', a: a.className || a.tagName, b: b.className || b.tagName, px: it });
      }
    }

    // 2. выход содержимого за пределы карточки (вниз / вправо)
    const bottom = Math.max(...[...card.querySelectorAll('*')].map(e => R(e).bottom));
    const right = Math.max(...[...card.querySelectorAll('*')].map(e => R(e).right));
    const overB = bottom - cr.bottom, overR = right - cr.right;
    if (overB > 0.5) issues.push({ t: 'overflow-bottom', mm: mm(overB) });
    if (overR > 0.5) issues.push({ t: 'overflow-right', mm: mm(overR) });
    if (card.scrollHeight - card.clientHeight > 1) issues.push({ t: 'scroll-y', px: card.scrollHeight - card.clientHeight });
    if (card.scrollWidth - card.clientWidth > 1) issues.push({ t: 'scroll-x', px: card.scrollWidth - card.clientWidth });

    // 3. обрезанный текст: элемент с overflow, у которого контент не влезает
    for (const e of card.querySelectorAll('*')) {
      const cs = getComputedStyle(e);
      if (cs.overflow === 'hidden' && (e.scrollHeight - e.clientHeight > 1 || e.scrollWidth - e.clientWidth > 1)) {
        issues.push({ t: 'clipped', node: e.className || e.tagName, px: Math.max(e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth) });
      }
    }

    const row = { num, hMm: mm(cr.height), ing: card.querySelectorAll('.ing-list li').length,
                  steps: card.querySelectorAll('.steps li').length, issues };
    report.push(row);
    if (issues.length) bad.push(row);
  }

  // 4. листы: высота содержимого против реальной полосы печати и залезание детей
  const PAGE_MM = 267;                       // A4 297 - поля 15+15
  const sheets = [...document.querySelectorAll('.sheet')].map((s, i) => {
    const sr = R(s), ch = [...s.children].map(e => R(e));
    const contentPx = Math.max(...ch.map(c => c.bottom)) - sr.top;
    let adj = 0;
    for (let k = 1; k < ch.length; k++) if (ch[k].top < ch[k - 1].bottom - 0.5) adj++;
    return { sheet: i + 1, cards: ch.length, contentMm: mm(contentPx),
             overPageMm: mm(Math.max(contentPx - PAGE_MM / PX, 0)), adjacentOverlaps: adj };
  });

  const sheetBad = sheets.filter(s => s.overPageMm > 0.5 || s.adjacentOverlaps > 0);

  return JSON.stringify({
    version: 'audit-1',
    cards: cards.length,
    sheets: sheets.length,
    problems: bad.length,
    badCards: bad,
    sheetProblems: sheetBad,
    worstSheets: [...sheets].sort((a, b) => b.contentMm - a.contentMm).slice(0, 5),
    sheetsMm: sheets.map((s) => s.contentMm),
    top5: [...report].sort((a, b) => b.hMm - a.hMm).slice(0, 5).map(r => ({ num: r.num, hMm: r.hMm, ing: r.ing })),
    specific: report.filter(r => r.num === 17 || r.num === 18),
  });
})()`;

const c = await open(PORT);
console.log("chrome:", c.version);
const out = await c.evaluate(AUDIT);
await c.close();
fs.writeFileSync(path.join(BOOK, "_audit.json"), out, "utf8");
console.log(out);