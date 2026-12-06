// Suite Ngày 62 P2 — hàng đợi duyệt sản phẩm import: lọc theo tag /
// khoảng giá / cờ tên lệch slug, link nguồn gốc cạnh ảnh.
// Cập nhật Ngày 63 P1: duyệt hàng loạt và duyệt kèm hiện bị hàng
// rào chặn khi mục hoãn còn mở — kiểm banner hàng rào + nút duyệt
// hàng loạt bị khóa + duyệt LẺ (không hiện) vẫn được qua trang sửa.
//
// Gieo 3 SP chờ duyệt qua e2e-db seed-review-queue:
//   A "E2E Hoa Hồng Sinh Nhật" (slug khớp, tag sinh-nhat, 1.200.000)
//   B "E2E Kệ Hoa Khai Trương" (slug gio-... lệch tên, tag khai-truong,
//     giá bán 1.900.000, có sourceUrl EdenGift)
//   C "E2E Bó Hoa Chúc Mừng" (slug khớp, tag chuc-mung, giá bán 750.000)
// Kiểm lọc bằng URL trực tiếp (thanh lọc đổi URL), rồi kiểm hàng rào
// và duyệt lẻ B bằng trang sửa (mặc định không chọn sẵn).
// Dọn 3 SP qua e2e-db cleanup-review-queue (finally) — không đụng SP
// thật, không tạo đơn, không chạm dữ liệu thật.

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

// Bấm nút xác nhận trong hộp thoại <dialog> đang mở (Ngày 63 P1:
// nút "Duyệt" ở form sửa và nút xác nhận trong hộp thoại trùng chữ
// nên phải bấm đúng nút trong dialog).
async function clickDialogConfirm(ctx, text) {
  return ctx.eval(`(() => {
    const dlg = document.querySelector("dialog[open]");
    if (!dlg) return "không thấy hộp thoại";
    const btns = [...dlg.querySelectorAll("button")].filter(
      (b) => b.innerText.trim() === ${JSON.stringify(text)},
    );
    if (btns.length === 0) return "không thấy nút trong hộp thoại";
    btns[0].click();
    return "ok";
  })()`);
}

// Lấy href trang sửa của SP theo tên (hàng đang HIỆN trong DOM).
async function editHrefFor(ctx, name) {
  return ctx.eval(`(() => {
    const rows = [...document.querySelectorAll('[data-testid="admin-product-row"]')]
      .filter((r) => r.offsetParent !== null && r.innerText.includes(${JSON.stringify(name)}));
    if (rows.length === 0) return "";
    const a = rows[0].querySelector('a[href^="/admin/products/"]');
    return a ? a.getAttribute("href") : "";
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

    // 5. Hàng rào Ngày 63 P1: banner hiện + nút duyệt hàng loạt bị khóa.
    await ctx.nav("/admin/products?source=review");
    text = await reviewText(ctx);
    const banner = await ctx.eval(
      `(() => { const b = document.querySelector('[data-testid="import-gate-banner"]'); return b ? b.innerText : ""; })()`,
    );
    checks.check("banner hàng rào hiện trên hàng đợi duyệt", banner.length > 0, banner.slice(0, 80));
    checks.check(
      "banner nêu mục quyền ảnh EdenGift",
      banner.includes("Quyền dùng ảnh và nội dung EdenGift"),
      "",
    );
    checks.check(
      "banner nêu mục giá khuyến mãi 5%",
      banner.includes("Xác nhận giá khuyến mãi 5% đồng loạt"),
      "",
    );
    checks.check(
      "mặc định chưa chọn SP nào (không có thanh thao tác hàng loạt)",
      !text.includes("Đã chọn"),
      "",
    );
    checks.check("tick checkbox SP B", (await tickVisibleRow(ctx, B)) === "ok", "");
    checks.check("tick checkbox SP C", (await tickVisibleRow(ctx, C)) === "ok", "");
    // P3 Ngày 64: chờ thanh thao tác hiện thay chờ cứng 500ms.
    await ctx.waitFor(`document.body.innerText.includes('Đã chọn 2 sản phẩm')`, { timeoutMs: 10000, label: "thanh thao tác hiện sau khi tick 2 SP" });
    text = await reviewText(ctx);
    checks.check("đã chọn 2 SP thì hiện thanh thao tác", text.includes("Đã chọn 2 sản phẩm"), "");
    const approveDisabled = await ctx.eval(`(() => {
      const btns = [...document.querySelectorAll("button")].filter(
        (b) => b.offsetParent !== null && b.innerText.trim().startsWith("Duyệt 2 sản phẩm"),
      );
      return btns.length > 0 ? String(btns[0].disabled) : "không thấy nút";
    })()`);
    checks.check("nút duyệt hàng loạt bị khóa khi mục giá còn mở", approveDisabled === "true", approveDisabled);

    // 6. Duyệt LẺ SP B qua trang sửa (không hiện) vẫn được.
    const editHref = await editHrefFor(ctx, B);
    checks.check("lấy được link sửa SP B", editHref.startsWith("/admin/products/"), editHref);
    await ctx.nav(editHref);
    text = await reviewText(ctx);
    checks.check("trang sửa SP B hiện hộp duyệt lẻ", text.includes("Sản phẩm đang chờ duyệt"), "");
    const alsoShowDisabled = await ctx.eval(`(() => {
      const cb = document.querySelector('input[name="alsoShow"]');
      return cb ? String(cb.disabled) : "không thấy ô Hiện luôn";
    })()`);
    checks.check("ô 'Hiện luôn' bị khóa khi mục quyền ảnh còn mở", alsoShowDisabled === "true", alsoShowDisabled);
    checks.check("mở hộp xác nhận duyệt lẻ SP B", (await clickButtonByText(ctx, "Duyệt")) === "ok", "");
    await ctx.waitFor(`document.body.innerText.includes('Duyệt 1 sản phẩm này?')`, {
      timeoutMs: 10000,
      label: "hộp xác nhận duyệt lẻ hiện",
    });
    checks.check("bấm duyệt trong hộp xác nhận", (await clickDialogConfirm(ctx, "Duyệt")) === "ok", "");
    await ctx.waitFor(`!!document.querySelector('[data-testid="import-gate-banner"]')`, {
      timeoutMs: 15000,
      label: "duyệt lẻ xong quay về hàng đợi",
    });
    // P3 Ngày 64: bỏ chờ cứng 500ms — waitFor trên đã xác nhận về
    // hàng đợi; nav() tiếp theo tự chờ readyState complete + 800ms.
    // Về lại hàng đợi: B hết chờ duyệt, A và C còn.
    await ctx.nav("/admin/products?source=review");
    text = await reviewText(ctx);
    checks.check("sau duyệt lẻ: A vẫn chờ duyệt", text.includes(A), "");
    checks.check("sau duyệt lẻ: B hết chờ duyệt", !text.includes(B), "");
    checks.check("sau duyệt lẻ: C vẫn chờ duyệt", text.includes(C), "");
  } finally {
    const cleaned = await ctx.e2edb("cleanup-review-queue");
    log(`day62reviewqueue: dọn SP e2e-rv: ${cleaned.out}`);
  }
}
