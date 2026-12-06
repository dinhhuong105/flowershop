// Suite Ngày 62 P2 — hàng đợi duyệt sản phẩm import: lọc theo tag /
// khoảng giá / cờ tên lệch slug, link nguồn gốc cạnh ảnh, duyệt
// hàng loạt qua đúng approveImportedProducts.
//
// Gieo 3 SP chờ duyệt qua e2e-db seed-review-queue:
//   A "E2E Hoa Hồng Sinh Nhật" (slug khớp, tag sinh-nhat, 1.200.000)
//   B "E2E Kệ Hoa Khai Trương" (slug gio-... lệch tên, tag khai-truong,
//     giá bán 1.900.000, có sourceUrl EdenGift)
//   C "E2E Bó Hoa Chúc Mừng" (slug khớp, tag chuc-mung, giá bán 750.000)
// Kiểm lọc bằng URL trực tiếp (thanh lọc đổi URL), rồi duyệt B+C
// bằng checkbox + hộp xác nhận (mặc định không chọn sẵn).
// Dọn 3 SP qua e2e-db cleanup-review-queue (finally) — không đụng SP
// thật, không tạo đơn, không chạm dữ liệu thật.
import { sleep } from "./lib/cdp.mjs";

const A = "E2E RV Hoa Hồng Sinh Nhật";
const B = "E2E RV Kệ Hoa Khai Trương";
const C = "E2E RV Bó Hoa Chúc Mừng";

async function reviewText(ctx) {
  return ctx.eval(`document.body.innerText`);
}

// Tick checkbox của 1 SP trong hàng đang HIỆN (bảng desktop và thẻ
// mobile cùng render trong DOM nên phải loại hàng ẩn offsetParent
// null — không thì tick 2 lần thành bỏ chọn).
async function tickVisibleRow(ctx, name) {
  return ctx.eval(`(() => {
    const rows = [...document.querySelectorAll('[data-testid="admin-product-row"]')]
      .filter((r) => r.offsetParent !== null && r.innerText.includes(${JSON.stringify(name)}));
    if (rows.length === 0) return "không thấy hàng";
    rows[0].querySelector('input[data-testid="bulk-product-checkbox"]').click();
    return "ok";
  })()`);
}

async function clickButtonByText(ctx, text) {
  return ctx.eval(`(() => {
    const btns = [...document.querySelectorAll("button")].filter(
      (b) => b.offsetParent !== null && b.innerText.trim() === ${JSON.stringify(text)},
    );
    if (btns.length === 0) return "không thấy nút";
    btns[0].click();
    return "ok";
  })()`);
}

export async function run(ctx) {
  const { checks, log } = ctx;

  const seed = await ctx.e2edb("seed-review-queue");
  checks.check("gieo 3 SP chờ duyệt hàng đợi", seed.ok && seed.out.includes("e2e-rv-"), seed.out);
  if (!seed.ok) return;

  try {
    const pw = ctx.shared.adminPassword;
    const afterLogin = await ctx.loginAdmin(pw);
    checks.check("đăng nhập admin vào được /admin", afterLogin.startsWith("/admin"), afterLogin);

    // 1. Hàng đợi liệt kê đủ 3 SP + link nguồn gốc + cờ tên lệch slug.
    await ctx.nav("/admin/products?source=review");
    let text = await reviewText(ctx);
    for (const name of [A, B, C]) {
      checks.check(`hàng đợi liệt kê "${name}"`, text.includes(name), "");
    }
    const sourceLink = await ctx.eval(
      `(() => { const a = document.querySelector('a[data-testid="review-source-link"]'); return a ? a.getAttribute("href") : ""; })()`,
    );
    checks.check(
      "hàng chờ duyệt hiện link nguồn gốc EdenGift cạnh ảnh",
      sourceLink.includes("edengift.com.vn/products/e2e-rv-"),
      sourceLink,
    );
    const badgeCount = await ctx.eval(
      `[...document.querySelectorAll('[data-testid="admin-product-row"]')].filter((r) => r.offsetParent !== null && r.innerText.includes("Tên lệch slug")).length`,
    );
    checks.check("chỉ 1 hàng hiện cờ 'Tên lệch slug' (SP B)", String(badgeCount) === "1", String(badgeCount));

    // 2. Lọc tag: chỉ A.
    await ctx.nav("/admin/products?source=review&tag=sinh-nhat");
    text = await reviewText(ctx);
    checks.check("lọc tag sinh-nhat: thấy A", text.includes(A), "");
    checks.check("lọc tag sinh-nhat: không thấy B", !text.includes(B), "");
    checks.check("lọc tag sinh-nhat: không thấy C", !text.includes(C), "");

    // 3. Lọc khoảng giá 1.000.000–1.500.000 (theo giá hiển thị): chỉ A.
    await ctx.nav("/admin/products?source=review&minPrice=1000000&maxPrice=1500000");
    text = await reviewText(ctx);
    checks.check("lọc giá 1tr–1,5tr: thấy A", text.includes(A), "");
    checks.check("lọc giá 1tr–1,5tr: không thấy B (bán 1,9tr)", !text.includes(B), "");
    checks.check("lọc giá 1tr–1,5tr: không thấy C (bán 750k)", !text.includes(C), "");

    // 4. Lọc tên lệch slug: chỉ B.
    await ctx.nav("/admin/products?source=review&mismatch=yes");
    text = await reviewText(ctx);
    checks.check("lọc tên lệch slug: thấy B", text.includes(B), "");
    checks.check("lọc tên lệch slug: không thấy A", !text.includes(A), "");
    checks.check("lọc tên lệch slug: không thấy C", !text.includes(C), "");

    // 5. Duyệt hàng loạt B + C (mặc định không chọn sẵn).
    await ctx.nav("/admin/products?source=review");
    text = await reviewText(ctx);
    checks.check(
      "mặc định chưa chọn SP nào (không có thanh thao tác hàng loạt)",
      !text.includes("Đã chọn"),
      "",
    );
    checks.check("tick checkbox SP B", (await tickVisibleRow(ctx, B)) === "ok", "");
    checks.check("tick checkbox SP C", (await tickVisibleRow(ctx, C)) === "ok", "");
    await sleep(500);
    text = await reviewText(ctx);
    checks.check("đã chọn 2 SP thì hiện thanh thao tác", text.includes("Đã chọn 2 sản phẩm"), "");
    checks.check("mở hộp xác nhận duyệt 2 SP", (await clickButtonByText(ctx, "Duyệt 2 sản phẩm")) === "ok", "");
    await ctx.waitFor(`document.body.innerText.includes('Duyệt 2 sản phẩm chờ duyệt?')`, {
      timeoutMs: 10000,
      label: "hộp xác nhận duyệt hiện",
    });
    checks.check("bấm duyệt trong hộp xác nhận", (await clickButtonByText(ctx, "Duyệt sản phẩm")) === "ok", "");
    await ctx.waitFor(`document.body.innerText.includes('Đã duyệt 2 sản phẩm')`, {
      timeoutMs: 15000,
      label: "báo đã duyệt 2 sản phẩm",
    });
    // Về lại hàng đợi: B và C hết chờ duyệt, A còn.
    await ctx.nav("/admin/products?source=review");
    text = await reviewText(ctx);
    checks.check("sau duyệt: A vẫn chờ duyệt", text.includes(A), "");
    checks.check("sau duyệt: B hết chờ duyệt", !text.includes(B), "");
    checks.check("sau duyệt: C hết chờ duyệt", !text.includes(C), "");
  } finally {
    const cleaned = await ctx.e2edb("cleanup-review-queue");
    log(`day62reviewqueue: dọn SP e2e-rv: ${cleaned.out}`);
  }
}
