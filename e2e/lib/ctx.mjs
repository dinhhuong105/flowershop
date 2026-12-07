// Helper mức trang cho các suite: điền form React (native setter),
// bấm nút theo chữ, chờ điều kiện, đăng nhập/xuất admin, đọc cookie.
import { evaljs, goto, setViewport, sleep, shot } from "./cdp.mjs";

export function createPageCtx({ cdp, sessionId, base, checks, log, shotsDir, repoRoot }) {
  const ctx = {
    cdp,
    sessionId,
    base,
    checks,
    log,
    shotsDir,
    repoRoot,
    async nav(path, opts) {
      // P1 Ngày 71: ghi URL vào ngữ cảnh trang để lỗi console/
      // exception về sau được đóng dấu trang gây lỗi.
      cdp.setPageCtx(sessionId, { url: path });
      await goto(cdp, sessionId, `${base}${path}`, opts);
    },
    async viewport(w, h = 1000) {
      // P1 Ngày 71: ghi viewport vào ngữ cảnh trang (kèm URL).
      cdp.setPageCtx(sessionId, { viewport: `${w}x${h}` });
      await setViewport(cdp, sessionId, w, h);
    },
    async eval(expr, awaitPromise = false) {
      return evaljs(cdp, sessionId, expr, awaitPromise);
    },
    async text() {
      return evaljs(cdp, sessionId, "document.body.innerText");
    },
    async html() {
      return evaljs(cdp, sessionId, "document.documentElement.outerHTML");
    },
    async url() {
      return evaljs(cdp, sessionId, "location.pathname + location.search");
    },
    async title() {
      return evaljs(cdp, sessionId, "document.title");
    },
    // Điền input React: native setter + sự kiện input/change để
    // onChange chạy (gán .value trực tiếp bị React ghi đè).
    async fill(selector, value) {
      const ok = await evaljs(
        cdp,
        sessionId,
        `(() => {
          const el = document.querySelector(${JSON.stringify(selector)});
          if (!el) return 'missing';
          const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype
            : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
          Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(value)});
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
          return 'ok';
        })()`,
      );
      if (ok !== "ok") throw new Error(`fill: không thấy ${selector}`);
    },
    async fillById(id, value) {
      return ctx.fill(`#${id}`, value);
    },
    // Bấm nút/link/button chứa đúng chuỗi (so khớp text đã trim).
    async clickText(text, tag = "button") {
      const ok = await evaljs(
        cdp,
        sessionId,
        `(() => {
          const els = [...document.querySelectorAll(${JSON.stringify(tag)})];
          const el = els.find(e => e.offsetParent !== null && e.textContent.trim().includes(${JSON.stringify(text)}));
          if (!el) return 'missing';
          el.click();
          return 'ok';
        })()`,
      );
      if (ok !== "ok") throw new Error(`clickText: không thấy ${tag} chứa "${text}"`);
      await sleep(700);
    },
    // Bấm phần tử theo selector bằng JS click (đủ cho hầu hết form
    // React; chỉ dùng click chuột thật khi cần hover/scroll).
    async click(selector) {
      const ok = await evaljs(
        cdp,
        sessionId,
        `(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return 'missing'; el.click(); return 'ok'; })()`,
      );
      if (ok !== "ok") throw new Error(`click: không thấy ${selector}`);
      await sleep(700);
    },
    async waitFor(fnExpr, { timeoutMs = 10000, label = "điều kiện" } = {}) {
      const start = Date.now();
      for (;;) {
        let ok = false;
        try {
          ok = await evaljs(cdp, sessionId, `!!(${fnExpr})`);
        } catch {}
        if (ok) return true;
        if (Date.now() - start > timeoutMs) throw new Error(`hết giờ chờ: ${label}`);
        await sleep(400);
      }
    },
    async waitUrl(pathPart, timeoutMs = 10000) {
      return ctx.waitFor(`location.pathname.includes(${JSON.stringify(pathPart)})`, {
        timeoutMs,
        label: `URL chứa ${pathPart}`,
      });
    },
    async screenshot(name) {
      const file = `${shotsDir}/${name}.png`;
      await shot(cdp, sessionId, file);
      return file;
    },
    // Đăng nhập admin bằng form /login (mật khẩu tạm do runner cấp).
    // Nếu đã có phiên admin (vào /login bị redirect sang /admin)
    // thì không cần điền form nữa.
    async loginAdmin(password, username = "admin") {
      await ctx.nav("/login");
      if ((await ctx.url()).startsWith("/admin")) return ctx.url();
      await ctx.fillById("login-username", username);
      await ctx.fillById("login-password", password);
      await ctx.click('button[type="submit"]');
      await ctx.waitFor(`location.pathname.startsWith('/admin') || document.body.innerText.includes('Xác minh')`, {
        timeoutMs: 12000,
        label: "vào admin hoặc trang xác minh 2FA",
      });
      return ctx.url();
    },
    async logoutAdmin() {
      await ctx.nav("/admin");
      // Nút đăng xuất nằm trong AdminShell; fallback: gọi API logout.
      const clicked = await evaljs(
        cdp,
        sessionId,
        `(() => {
          const els = [...document.querySelectorAll('button, a')];
          const el = els.find(e => e.offsetParent !== null && /Đăng xuất/.test(e.textContent));
          if (!el) return false; el.click(); return true;
        })()`,
      );
      if (!clicked) {
        await evaljs(cdp, sessionId, `fetch('/api/admin/logout', { method: 'POST' })`, true);
        await sleep(500);
      }
      await sleep(800);
    },
    async cookies() {
      const { cookies } = await cdp.send("Network.getAllCookies", {}, sessionId);
      return cookies;
    },
    async cookieHeader() {
      const cs = await ctx.cookies();
      return cs.map((c) => `${c.name}=${c.value}`).join("; ");
    },
    // Chạy helper DB e2e (tsx): baseline | cleanup | seed-shop |
    // delete-order <code>. Trả { ok, out }.
    async e2edb(cmd, ...args) {
      const { execFile } = await import("node:child_process");
      const fsMod = await import("node:fs");
      const nodeBin = fsMod.existsSync(`${process.env.HOME}/tools/node22/bin/node`)
        ? `${process.env.HOME}/tools/node22/bin/node`
        : "node";
      return new Promise((resolve) => {
        execFile(
          nodeBin,
          ["./node_modules/tsx/dist/cli.mjs", "e2e/lib/e2e-db.ts", cmd, ...args],
          { cwd: repoRoot },
          (err, stdout, stderr) => resolve({ ok: !err, out: (stdout + stderr).trim() }),
        );
      });
    },
  };
  return ctx;
}
