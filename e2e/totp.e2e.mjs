// Suite totp — 2FA: bật → đăng xuất → sai mã → đúng mã →
// dùng lại mã bị từ chối → mã khôi phục → tắt.
// Cuối suite 2FA phải TẮT để DB về trạng thái ban đầu.
import { totpCode, wrongTotpCode } from "./lib/totp.mjs";
import { sleep } from "./lib/cdp.mjs";

let manualKey = null;
let recoveryCode = null;

// Server từ chối mã TOTP cùng bước 30s với mã đã dùng trước đó
// (lastUsedStep): một mã "mới" tính trong cùng bước sẽ trùng mã cũ
// và bị từ chối. Chờ sang bước mới trước khi tính mã mới.
async function waitNextStep() {
  const ms = (Math.floor(Date.now() / 30000) + 1) * 30000 - Date.now() + 1000;
  if (ms > 0) await sleep(ms);
}

async function loginPasswordOnly(ctx) {
  await ctx.nav("/login");
  await ctx.fillById("login-username", "admin");
  await ctx.fillById("login-password", ctx.shared.adminPassword);
  await ctx.click('button[type="submit"]');
  // Chờ điều hướng thật thay vì sleep cố định: submit xong fetch
  // JSON rồi router.push — máy chậm có thể quá 1200ms (từng rớt
  // check cuối ở full run trong khi đăng nhập thật vẫn thành công).
  try {
    await ctx.waitFor(
      `location.pathname.startsWith('/admin') || location.pathname.startsWith('/login/verify') || !!document.querySelector('[role="alert"]')`,
      { timeoutMs: 10000, label: "chuyển trang sau khi đăng nhập" },
    );
  } catch {
    // Hết giờ: trả URL hiện tại để check gọi sau tự rớt có bằng chứng.
  }
  return ctx.url();
}

export async function run(ctx) {
  const { checks } = ctx;
  const pw = ctx.shared.adminPassword;

  await ctx.loginAdmin(pw);
  await ctx.nav("/admin/security");
  let t = await ctx.text();
  const statusBefore = await ctx.eval(`document.querySelector('[data-testid="totp-status"]')?.textContent || ''`);
  checks.check("trang Bảo mật mở được, thấy trạng thái 2FA", /xác thực hai bước/i.test(t), statusBefore);
  const wasEnabled = /đang bật|đã bật/i.test(statusBefore);
  if (wasEnabled) {
    checks.check("2FA đang tắt trước khi bật (trạng thái ban đầu)", false, statusBefore);
  }

  // --- Bật: bắt đầu → lấy manual key → xác nhận bằng mã TOTP ---
  await ctx.click('[data-testid="totp-start"]');
  await ctx.waitFor(`!!document.querySelector('[data-testid="totp-manual-key"]')`, { timeoutMs: 10000, label: "hiện manual key" });
  manualKey = await ctx.eval(`document.querySelector('[data-testid="totp-manual-key"]')?.textContent?.trim() || ''`);
  checks.check("bắt đầu bật 2FA hiện mã khóa thủ công", !!manualKey && manualKey.length >= 16, manualKey?.slice(0, 8) + "...");
  const qrShown = await ctx.eval(`!!document.querySelector('[data-testid="totp-qr"]')`);
  checks.check("bắt đầu bật 2FA hiện mã QR", qrShown);
  const goodCode = totpCode(manualKey);
  await ctx.fillById("totp-confirm-code", goodCode);
  await ctx.click('[data-testid="totp-confirm"]');
  await ctx.waitFor(`!!document.querySelector('[data-testid="totp-recovery-codes"]')`, { timeoutMs: 10000, label: "hiện mã khôi phục" });
  const codes = await ctx.eval(`[...document.querySelectorAll('[data-testid="totp-recovery-codes"] code')].map(c => c.textContent.trim())`);
  checks.check("xác nhận bật 2FA hiện 10 mã khôi phục (một lần duy nhất)", codes.length === 10, `n=${codes.length}`);
  recoveryCode = codes[0] || null;
  await ctx.click('[data-testid="totp-codes-saved"]');
  // P3 Ngày 64: chờ trạng thái hiện "đang bật" thay chờ cứng 800ms.
  await ctx.waitFor(`/đang bật|đã bật/i.test(document.querySelector('[data-testid="totp-status"]')?.textContent || '')`, { timeoutMs: 10000, label: "trạng thái 2FA đang bật" });
  const statusOn = await ctx.eval(`document.querySelector('[data-testid="totp-status"]')?.textContent || ''`);
  checks.check("sau khi bật, trạng thái 2FA là đang bật", /đang bật|đã bật/i.test(statusOn), statusOn);
  await ctx.screenshot("totp-enabled-1440");

  // --- Đăng xuất → đăng nhập lại bằng mật khẩu → tới trang xác minh ---
  await ctx.logoutAdmin();
  const afterLogout = await ctx.nav("/login");
  void afterLogout;
  const urlAfterPw = await loginPasswordOnly(ctx);
  checks.check("2FA bật: đăng nhập mật khẩu đúng chuyển tới /login/verify", urlAfterPw.startsWith("/login/verify"), urlAfterPw);

  // --- Sai mã bị từ chối ---
  await ctx.fillById("verify-code", wrongTotpCode(manualKey));
  await ctx.click('button[type="submit"]');
  // P3 Ngày 64: chờ thông báo mã không đúng thay chờ cứng 1200ms.
  await ctx.waitFor(`/không đúng/i.test(document.body.innerText)`, { timeoutMs: 10000, label: "thông báo mã sai hiện" });
  let u = await ctx.url();
  t = await ctx.text();
  checks.check("nhập sai mã TOTP bị từ chối, ở lại trang xác minh", u.startsWith("/login/verify") && /không đúng/i.test(t), u);

  // --- Đúng mã vào được --- mã này phải ở bước mới so với mã
  // xác nhận bật 2FA (mã đó cũng tính là đã dùng — xem waitNextStep).
  await waitNextStep();
  const code2 = totpCode(manualKey);
  await ctx.fillById("verify-code", code2);
  await ctx.click('button[type="submit"]');
  await ctx.waitFor(`location.pathname.startsWith('/admin')`, { timeoutMs: 10000, label: "vào /admin sau mã đúng" });
  u = await ctx.url();
  checks.check("nhập đúng mã TOTP vào được /admin", u.startsWith("/admin"), u);

  // --- Dùng lại đúng mã vừa dùng bị từ chối ---
  await ctx.logoutAdmin();
  await loginPasswordOnly(ctx);
  await ctx.fillById("verify-code", code2);
  await ctx.click('button[type="submit"]');
  // P3 Ngày 64: chờ thông báo mã không đúng thay chờ cứng 1200ms.
  await ctx.waitFor(`/không đúng/i.test(document.body.innerText)`, { timeoutMs: 10000, label: "thông báo dùng lại mã hiện" });
  u = await ctx.url();
  t = await ctx.text();
  checks.check("dùng lại mã TOTP vừa dùng bị từ chối", u.startsWith("/login/verify") && /không đúng/i.test(t), u);

  // --- Mã khôi phục vào được (dùng 1 lần) ---
  if (!recoveryCode) {
    checks.check("mã khôi phục vào được (cần mã đã lưu)", false, "không lưu được mã khôi phục ở bước bật");
  } else {
    await ctx.fillById("verify-code", recoveryCode);
    await ctx.click('button[type="submit"]');
    await ctx.waitFor(`location.pathname.startsWith('/admin')`, { timeoutMs: 10000, label: "vào /admin bằng mã khôi phục" });
    u = await ctx.url();
    checks.check("nhập mã khôi phục vào được /admin", u.startsWith("/admin"), u);
    // Mã khôi phục đã dùng 1 lần → dùng lại phải bị từ chối.
    await ctx.logoutAdmin();
    await loginPasswordOnly(ctx);
    await ctx.fillById("verify-code", recoveryCode);
    await ctx.click('button[type="submit"]');
    // P3 Ngày 64: chờ ở lại trang xác minh thay chờ cứng 1200ms.
    await ctx.waitFor(`location.pathname.startsWith('/login/verify') && /không đúng/i.test(document.body.innerText)`, { timeoutMs: 10000, label: "mã khôi phục dùng lại bị từ chối" });
    u = await ctx.url();
    checks.check("mã khôi phục đã dùng rồi thì bị từ chối lần 2", u.startsWith("/login/verify"), u);
    // Vào lại bằng TOTP để tắt 2FA — mã mới phải ở bước khác
    // với mã đã dùng (xem waitNextStep).
    await waitNextStep();
    await ctx.fillById("verify-code", totpCode(manualKey));
    await ctx.click('button[type="submit"]');
    await ctx.waitFor(`location.pathname.startsWith('/admin')`, { timeoutMs: 10000, label: "vào /admin để tắt 2FA" });
  }

  // --- Tắt 2FA — mã tắt cũng phải ở bước mới so với mã vừa dùng ---
  await waitNextStep();
  await ctx.nav("/admin/security");
  await ctx.fillById("totp-disable-password", pw);
  await ctx.fillById("totp-disable-code", totpCode(manualKey));
  await ctx.click('[data-testid="totp-disable"]');
  // P3 Ngày 64: chờ trạng thái về chưa bật thay chờ cứng 1500ms.
  await ctx.waitFor(`/chưa bật|đang tắt|tắt/i.test(document.querySelector('[data-testid="totp-status"]')?.textContent || '')`, { timeoutMs: 10000, label: "trạng thái 2FA về chưa bật" });
  const statusOff = await ctx.eval(`document.querySelector('[data-testid="totp-status"]')?.textContent || ''`);
  checks.check("tắt 2FA xong trạng thái về chưa bật", /chưa bật|đang tắt|tắt/i.test(statusOff), statusOff);
  // Đăng nhập lại không còn hỏi mã.
  await ctx.logoutAdmin();
  const urlNoTotp = await loginPasswordOnly(ctx);
  const alertNoTotp = await ctx.eval(`document.querySelector('[role="alert"]')?.textContent || ''`);
  checks.check("sau khi tắt 2FA, đăng nhập mật khẩu vào thẳng /admin", urlNoTotp.startsWith("/admin"), `${urlNoTotp} alert=${alertNoTotp}`);
}

export async function cleanup(ctx) {
  // Bảo đảm 2FA tắt kể cả khi suite rớt giữa chừng. Cleanup cũ chỉ
  // tắt được khi page đang ở /admin/security; giờ xử lý mọi trạng
  // thái: nếu chưa đăng nhập thì đăng nhập lại đầy đủ (mật khẩu +
  // mã TOTP mới ở bước mới) rồi mới tắt.
  if (!manualKey) return;
  try {
    let status = "";
    try {
      if ((await ctx.url()).startsWith("/admin/security")) {
        status = await ctx.eval(`document.querySelector('[data-testid="totp-status"]')?.textContent || ''`);
      }
    } catch { /* không đọc được url/status thì đăng nhập lại */ }
    if (!/đang bật|đã bật/i.test(status)) {
      await loginPasswordOnly(ctx);
      const u2 = await ctx.url();
      if (u2.startsWith("/login/verify")) {
        await waitNextStep();
        await ctx.fillById("verify-code", totpCode(manualKey));
        await ctx.click('button[type="submit"]');
        // P3 Ngày 64: chờ vào /admin thay chờ cứng 1500ms (cleanup:
        // hết giờ thì ném lỗi để catch ngoài ghi log, như cũ).
        await ctx.waitFor(`location.pathname.startsWith('/admin')`, { timeoutMs: 8000, label: "vào /admin để tắt 2FA (cleanup)" });
      }
      if (!(await ctx.url()).startsWith("/admin")) return;
      await ctx.nav("/admin/security");
      // P3 Ngày 64: chờ ô trạng thái 2FA hiện thay chờ cứng 800ms.
      await ctx.waitFor(`!!document.querySelector('[data-testid="totp-status"]')`, { timeoutMs: 10000, label: "ô trạng thái 2FA hiện (cleanup)" });
    }
    await waitNextStep();
    await ctx.fillById("totp-disable-password", ctx.shared.adminPassword);
    await ctx.fillById("totp-disable-code", totpCode(manualKey));
    await ctx.click('[data-testid="totp-disable"]');
    // P3 Ngày 64: chờ trạng thái về chưa bật thay chờ cứng 1200ms.
    await ctx.waitFor(`/chưa bật|đang tắt|tắt/i.test(document.querySelector('[data-testid="totp-status"]')?.textContent || '')`, { timeoutMs: 10000, label: "trạng thái 2FA về chưa bật (cleanup)" });
    ctx.log("totp cleanup: đã tắt 2FA còn sót.");
  } catch (err) {
    ctx.log(`totp cleanup: không tắt được 2FA còn sót: ${err}`);
  }
}
