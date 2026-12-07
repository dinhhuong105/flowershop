// CDP thô (không thêm phụ thuộc) — khởi chạy Chrome headless thật,
// kết nối WebSocket CDP, các helper dùng chung cho mọi suite e2e.
// Mẫu theo probe ngoài kho Ngày 25/26 (cdp-helper.mjs).
import { spawn } from "node:child_process";
import fs from "node:fs";

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const CHROME = process.env.E2E_CHROME || "/usr/bin/google-chrome";

export async function launchChrome(port, profileDir, width = 1440, height = 1000) {
  fs.rmSync(profileDir, { recursive: true, force: true });
  fs.mkdirSync(profileDir, { recursive: true });
  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profileDir}`,
      "--no-sandbox",
      "--disable-gpu",
      "--hide-scrollbars",
      `--window-size=${width},${height}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  let wsUrl = null;
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      const j = await res.json();
      wsUrl = j.webSocketDebuggerUrl;
      break;
    } catch {
      /* chưa lên */
    }
  }
  if (!wsUrl) {
    try {
      chrome.kill();
    } catch {}
    throw new Error("chrome không lên");
  }
  return { chrome, wsUrl };
}

let nextId = 1;
export class CDP {
  constructor(ws) {
    this.ws = ws;
    this.pending = new Map();
    this.events = [];
    // Ngữ cảnh trang lúc sự kiện tới (P1 Ngày 71): runner cập nhật
    // qua setPageCtx() mỗi lần nav/viewport đổi; onmessage đóng dấu
    // vào từng event để drainConsoleErrors() gắn URL + viewport +
    // thời điểm vào dòng lỗi — log lần rớt #418 Ngày 70 không có
    // gì trong 3 trường này nên không biết lỗi rơi vào trang nào.
    this.pageCtx = new Map();
  }
  // Cập nhật ngữ cảnh trang của một phiên (ghi đè từng phần).
  setPageCtx(sessionId, patch) {
    const cur = this.pageCtx.get(sessionId) || {};
    this.pageCtx.set(sessionId, { ...cur, ...patch });
  }
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => {
      ws.onopen = res;
      ws.onerror = rej;
    });
    const c = new CDP(ws);
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && c.pending.has(msg.id)) {
        const { resolve, reject } = c.pending.get(msg.id);
        c.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        // Đóng dấu ngữ cảnh trang + thời điểm vào event (P1 Ngày 71)
        // — chỉ khi phiên này đã có ngữ cảnh (đã nav/viewport ít
        // nhất 1 lần); event không có ngữ cảnh drain như cũ.
        const ctx = msg.sessionId ? c.pageCtx.get(msg.sessionId) : null;
        if (ctx && (ctx.url || ctx.viewport)) {
          msg._ctx = { ...ctx, ts: new Date().toISOString() };
        }
        c.events.push(msg);
      }
    };
    return c;
  }
  send(method, params = {}, sessionId) {
    const id = nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(payload));
    });
  }
  async newPage() {
    const { targetId } = await this.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await this.send("Target.attachToTarget", { targetId, flatten: true });
    return sessionId;
  }
  async closePage(sessionId) {
    try {
      const { targetId } = await this.send("Target.getTargetInfo", {}, sessionId).catch(() => ({}));
      if (targetId) await this.send("Target.closeTarget", { targetId });
    } catch {}
  }
  close() {
    try {
      this.ws.close();
    } catch {}
  }
}

export async function evaljs(cdp, sessionId, expression, awaitPromise = false) {
  const r = await cdp.send(
    "Runtime.evaluate",
    { expression, awaitPromise, returnByValue: true },
    sessionId,
  );
  if (r.exceptionDetails) {
    throw new Error("JS lỗi: " + JSON.stringify(r.exceptionDetails).slice(0, 600));
  }
  return r.result.value;
}

export async function goto(cdp, sessionId, url, { waitMs = 800 } = {}) {
  await cdp.send("Page.enable", {}, sessionId);
  await cdp.send("Page.navigate", { url }, sessionId);
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    try {
      const st = await evaljs(cdp, sessionId, "document.readyState");
      if (st === "complete") break;
    } catch {}
  }
  await sleep(waitMs);
}

export async function realClick(cdp, sessionId, x, y) {
  await cdp.send(
    "Input.dispatchMouseEvent",
    { type: "mousePressed", x, y, button: "left", clickCount: 1 },
    sessionId,
  );
  await cdp.send(
    "Input.dispatchMouseEvent",
    { type: "mouseReleased", x, y, button: "left", clickCount: 1 },
    sessionId,
  );
  await sleep(500);
}

export async function shot(cdp, sessionId, file) {
  fs.mkdirSync(file.slice(0, file.lastIndexOf("/")), { recursive: true });
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png" }, sessionId);
  fs.writeFileSync(file, Buffer.from(data, "base64"));
}

export async function setViewport(cdp, sessionId, width, height = 1000) {
  await cdp.send(
    "Emulation.setDeviceMetricsOverride",
    { width, height, deviceScaleFactor: 1, mobile: width < 768 },
    sessionId,
  );
  await sleep(400);
}

export async function setJsEnabled(cdp, sessionId, enabled) {
  await cdp.send("Emulation.setScriptExecutionDisabled", { value: !enabled }, sessionId);
}

export async function domQuery(cdp, sessionId, selector) {
  const { root } = await cdp.send("DOM.getDocument", { depth: -1 }, sessionId);
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector }, sessionId);
  if (!nodeId) throw new Error(`không thấy selector: ${selector}`);
  return nodeId;
}

export async function setFiles(cdp, sessionId, selector, files) {
  const nodeId = await domQuery(cdp, sessionId, selector);
  await cdp.send("DOM.setFileInputFiles", { nodeId, files }, sessionId);
}

export async function clickBox(cdp, sessionId, selector) {
  const nodeId = await domQuery(cdp, sessionId, selector);
  const { model } = await cdp.send("DOM.getBoxModel", { nodeId }, sessionId);
  const quad = model.content;
  const x = (quad[0] + quad[2]) / 2;
  const y = (quad[1] + quad[5]) / 2;
  await realClick(cdp, sessionId, x, y);
}

// Thu thập lỗi console + request lỗi trong một trang. Bật một lần
// sau khi tạo page; đọc bằng drainConsoleErrors().
export async function armConsoleWatch(cdp, sessionId) {
  await cdp.send("Runtime.enable", {}, sessionId);
  await cdp.send("Log.enable", {}, sessionId);
  await cdp.send("Network.enable", {}, sessionId);
}

// Tiền tố ngữ cảnh cho một dòng lỗi đã drain (P1 Ngày 71):
// "[<thời điểm ISO> <URL trang> @<viewport>] " — chỉ gồm các
// trường có mặt; event không có _ctx thì không có tiền tố.
function ctxPrefix(ev) {
  const c = ev._ctx;
  if (!c) return "";
  const parts = [c.ts, c.url, c.viewport ? `@${c.viewport}` : ""].filter(Boolean);
  return parts.length ? `[${parts.join(" ")}] ` : "";
}

export function drainConsoleErrors(cdp, { since = 0 } = {}) {
  const out = [];
  for (let i = since; i < cdp.events.length; i++) {
    const ev = cdp.events[i];
    if (ev.method === "Runtime.exceptionThrown") {
      const d = ev.params?.exceptionDetails;
      out.push(
        ctxPrefix(ev) +
          `exception: ${(d?.text || "")} ${(d?.exception?.description || "").slice(0, 300)} @ ${d?.url || ""}`,
      );
    } else if (ev.method === "Runtime.consoleAPICalled" && ev.params?.type === "error") {
      out.push(
        ctxPrefix(ev) +
          "console.error: " +
          (ev.params.args || []).map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 300),
      );
    } else if (ev.method === "Log.entryAdded" && ev.params?.entry?.level === "error") {
      const e = ev.params.entry;
      // CSP vi phạm + lỗi mạng đều về đây; bỏ qua lỗi favicon 404 đã biết.
      if (/favicon/i.test(e.url || "") && /404/.test(e.text || "")) continue;
      out.push(ctxPrefix(ev) + `log.error: ${e.text || ""} ${e.url || ""}`.slice(0, 300));
    }
  }
  return out;
}

export function axeSource(repoRoot) {
  return fs.readFileSync(`${repoRoot}/node_modules/axe-core/axe.min.js`, "utf8");
}

export async function runAxe(cdp, sessionId, repoRoot) {
  await evaljs(cdp, sessionId, axeSource(repoRoot));
  return evaljs(
    cdp,
    sessionId,
    "axe.run(document, {resultTypes:['violations']}).then(r => r.violations.filter(v => v.impact==='critical'||v.impact==='serious').map(v => v.id + ':' + v.nodes.length))",
    true,
  );
}

export const PERF_OBSERVER_SRC = `window.__lcp = { ms: null, url: null }; window.__cls = 0;
try { new PerformanceObserver((l) => { const e = l.getEntries().pop(); if (e) window.__lcp = { ms: Math.round(e.startTime), url: (e.url || '').slice(-60) }; }).observe({ type: 'largest-contentful-paint', buffered: true }); } catch (e) {}
try { new PerformanceObserver((l) => { for (const en of l.getEntries()) { if (!en.hadRecentInput) window.__cls += en.value; } }).observe({ type: 'layout-shift', buffered: true }); } catch (e) {}`;

export async function armPerfObserver(cdp, sessionId) {
  await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: PERF_OBSERVER_SRC }, sessionId);
}

export async function collectPerf(cdp, sessionId) {
  return evaljs(
    cdp,
    sessionId,
    `(() => {
    const imgs = performance.getEntriesByType('resource')
      .filter(r => /\\.(webp|jpg|jpeg|png|svg)(\\?|$)/.test(r.name))
      .map(r => ({ url: r.name, bytes: Math.round(r.transferSize || 0) }));
    return { imgs, totalImgBytes: imgs.reduce((a, i) => a + i.bytes, 0),
      lcp: window.__lcp || null, cls: Math.round((window.__cls || 0) * 1000) / 1000,
      imgCount: document.images.length,
      hOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  })()`,
  );
}
