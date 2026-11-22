// Растровые "пруфы" листов: PNG по каждому листу, чтобы наложение было видно глазами.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const BOOK = "C:\\Users\\user\\Desktop\\Excel\\book";
const HTML = path.join(BOOK, "recipe-book.html");
const OUT = path.join(BOOK, "_proof");
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9342;
const WANT_NUMS = [18, 8, 39];      // рецепты, на которые смотрим глазами
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = path.join(BOOK, "_chrome-profile-shots");
fs.rmSync(profile, { recursive: true, force: true });
fs.mkdirSync(profile, { recursive: true });
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
  "--disable-extensions", "--allow-file-access-from-files",
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "about:blank",
], { stdio: "ignore" });

let version = null;
for (let i = 0; i < 80 && !version; i++) {
  try { version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); }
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
const send = (method, params = {}, sid) => new Promise((resolve, reject) => {
  const id = nextId++;
  pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params, ...(sid ? { sessionId: sid } : {}) }));
});

const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
await send("Page.enable", {}, sessionId);
await send("Runtime.enable", {}, sessionId);
await send("Emulation.setEmulatedMedia", { media: "print" }, sessionId);

// вьюпорт = ширина полосы печати (180 мм = 680 px), как при печати
await send("Emulation.setDeviceMetricsOverride",
  { width: 680, height: 1009, deviceScaleFactor: 2, mobile: false }, sessionId);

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
await sleep(500);

const rects = JSON.parse((await send("Runtime.evaluate", {
  expression: `JSON.stringify([...document.querySelectorAll('.sheet')].map((s,i) => {
    const r = s.getBoundingClientRect();
    return { i: i+1, x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height,
             nums: [...s.querySelectorAll('.card')].map(c => +c.dataset.num) };
  }))`, returnByValue: true,
}, sessionId)).result.value);

const wanted = rects.filter((r) => r.nums.some((n) => WANT_NUMS.includes(n)));
for (const r of wanted) {
  const { data } = await send("Page.captureScreenshot", {
    format: "png", captureBeyondViewport: true, fromSurface: true,
    clip: { x: r.x, y: r.y, width: r.w, height: r.h, scale: 2 },
  }, sessionId);
  const f = path.join(OUT, `sheet-${String(r.i).padStart(2, "0")}-n${r.nums.join("-")}.png`);
  fs.writeFileSync(f, Buffer.from(data, "base64"));
  console.log(`${f}  ${Math.round(r.w)}x${Math.round(r.h)}  nums=${r.nums.join(",")}`);
}
try { ws.close(); } catch {}
try { process.kill(chrome.pid); } catch {}