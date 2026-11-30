// Test CÓ DB thật (Ngày 26 Phần D) — chặn xuất bản khi còn chỗ
// `[CẦN ĐIỀN`, và nội dung nháp trong DB khớp module POLICY_DRAFTS.
// Chỉ chạy khi DATABASE_URL trỏ localhost. Trang thử dùng slug
// riêng (policy-draft-*-test) rồi tự xóa; ba trang chính sách thật
// chỉ đọc, không sửa.

import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";

process.loadEnvFile(".env");

const dbHost = (() => {
  try {
    return new URL((process.env.DATABASE_URL ?? "").trim()).hostname;
  } catch {
    return "";
  }
})();
if (dbHost !== "localhost" && dbHost !== "127.0.0.1" && dbHost !== "::1") {
  throw new Error(
    `[test:db] Từ chối chạy: DATABASE_URL không phải localhost (host: ${dbHost || "(trống)"}).`,
  );
}

import { db } from "../db";
import {
  POLICY_DRAFTS,
  POLICY_DRAFT_SLUGS,
  countPlaceholders,
} from "@/lib/policy-drafts";
import {
  UNFILLED_PLACEHOLDER_MESSAGE,
  createAdminPage,
  seedDefaultPages,
  setAdminPagePublished,
  updateAdminPage,
} from "./pages";
import { evaluateReadiness, getReadinessData } from "./readiness";

const SLUG = "policy-draft-test";

function values(
  slug: string,
  content: string,
  isPublished: boolean,
) {
  return {
    title: `Trang thử ${slug}`,
    slug,
    content,
    seoTitle: "",
    seoDescription: "",
    sortOrder: 99,
    isPublished,
    showInFooter: false,
    legacyPath: null,
    confirmReplace: false,
  };
}

describe("bản nháp chính sách (Ngày 26 Phần D)", () => {
  before(async () => {
    await db.page.deleteMany({ where: { slug: SLUG } });
    await db.settingsAudit.deleteMany({ where: { key: `page:${SLUG}` } });
  });

  after(async () => {
    await db.page.deleteMany({ where: { slug: SLUG } });
    await db.settingsAudit.deleteMany({ where: { key: `page:${SLUG}` } });
  });

  it("migration dữ liệu: 3 trang nháp trong DB khớp POLICY_DRAFTS, đều chưa xuất bản", async () => {
    const rows = await db.page.findMany({
      where: { slug: { in: [...POLICY_DRAFT_SLUGS] } },
      select: { slug: true, content: true, isPublished: true },
    });
    assert.equal(rows.length, 3);
    for (const slug of POLICY_DRAFT_SLUGS) {
      const row = rows.find((r) => r.slug === slug);
      assert.ok(row, `thiếu trang ${slug} trong DB`);
      assert.equal(row?.content, POLICY_DRAFTS[slug]!.content);
      assert.equal(row?.isPublished, false);
    }
    const total = rows.reduce((n, r) => n + countPlaceholders(r.content), 0);
    assert.equal(total, 13);
  });

  it("tạo trang đã xuất bản mà còn [CẦN ĐIỀN → xung đột 'Trang còn chỗ chưa điền', không tạo trang", async () => {
    const result = await createAdminPage(
      values(SLUG, "Nội dung [CẦN ĐIỀN: thời hạn đổi trả.]", true),
    );
    assert.ok("conflict" in result);
    assert.equal(result.conflict.field, "content");
    assert.equal(result.conflict.message, UNFILLED_PLACEHOLDER_MESSAGE);
    assert.equal(result.conflict.message, "Trang còn chỗ chưa điền");
    assert.equal(await db.page.count({ where: { slug: SLUG } }), 0);
  });

  it("tạo nháp còn [CẦN ĐIỀN thì được; nút nhanh xuất bản bị chặn; điền đủ rồi xuất bản được", async () => {
    const created = await createAdminPage(
      values(SLUG, "Nội dung [CẦN ĐIỀN: thời hạn đổi trả.]", false),
    );
    assert.ok(!("conflict" in created));
    const id = (created as { id: number }).id;

    // Nút nhanh (TogglePageButton → setAdminPagePublished): bị chặn.
    const blocked = await setAdminPagePublished(id, true);
    assert.deepEqual(blocked, { ok: false, reason: "placeholders" });
    const stillDraft = await db.page.findUnique({
      where: { id },
      select: { isPublished: true },
    });
    assert.equal(stillDraft?.isPublished, false);

    // Sửa từ form (popup) sang xuất bản mà còn chỗ trống: bị chặn.
    const refused = await updateAdminPage(
      id,
      values(SLUG, "Nội dung [CẦN ĐIỀN: thời hạn đổi trả.]", true),
    );
    assert.ok(refused !== null && "conflict" in refused);
    assert.equal(refused.conflict.message, "Trang còn chỗ chưa điền");

    // Điền đủ chỗ trống rồi xuất bản (cả hai đường) thì được.
    const saved = await updateAdminPage(
      id,
      values(SLUG, "Nội dung đã điền đủ, không còn chỗ trống.", true),
    );
    assert.ok(saved !== null && !("conflict" in saved));
    const published = await db.page.findUnique({
      where: { id },
      select: { isPublished: true },
    });
    assert.equal(published?.isPublished, true);

    // Chuyển về nháp lại vẫn được (chặn chỉ áp khi xuất bản).
    const toDraft = await setAdminPagePublished(id, false);
    assert.deepEqual(toDraft, { ok: true });
  });

  it("trang Sẵn sàng: đã có bản nháp, 13 chỗ cần điền", async () => {
    const data = await getReadinessData();
    assert.equal(data.policyDraftPlaceholders, 13);
    const check = evaluateReadiness(data).checks.find(
      (c) => c.id === "policy-pages",
    );
    assert.equal(check?.status, "fail");
    assert.equal(
      check?.detail,
      "Đã có bản nháp, 13 chỗ cần điền — điền đủ các chỗ [CẦN ĐIỀN: ...] rồi mới xuất bản được.",
    );
  });

  it("seedDefaultPages tạo đủ trang còn thiếu khi bảng đã có sẵn 1 trang (migration chèn trước)", async () => {
    // Hồi quy (fixup Pi Em, kiểm độc lập Ngày 26): bản cũ chỉ seed
    // khi bảng trống — migration dữ liệu Phần D chèn sẵn 1 trang Bảo
    // mật nên DB seed mới từ đầu chỉ còn 1/4 trang.
    const DEFAULT_SLUGS = ["gioi-thieu", ...POLICY_DRAFT_SLUGS];
    try {
      await db.page.deleteMany({ where: { slug: { in: DEFAULT_SLUGS } } });
      // Giả lập DB mới seed từ đầu: migration đã chèn sẵn 1 trang.
      await db.page.create({
        data: {
          ...POLICY_DRAFTS["chinh-sach-bao-mat"]!,
          isPublished: false,
          showInFooter: false,
        },
      });
      assert.equal(
        await db.page.count({ where: { slug: { in: DEFAULT_SLUGS } } }),
        1,
      );
      assert.equal(await seedDefaultPages(), 3);
      const rows = await db.page.findMany({
        where: { slug: { in: DEFAULT_SLUGS } },
        select: { slug: true, content: true, isPublished: true },
      });
      assert.equal(rows.length, 4);
      for (const slug of POLICY_DRAFT_SLUGS) {
        const row = rows.find((r) => r.slug === slug);
        assert.ok(row, `thiếu trang ${slug}`);
        assert.equal(row?.content, POLICY_DRAFTS[slug]!.content);
        assert.equal(row?.isPublished, false);
      }
      const intro = rows.find((r) => r.slug === "gioi-thieu");
      assert.ok(intro && intro.content.includes("Chủ shop cần điền"));
      assert.equal(intro?.isPublished, false);
      // Gọi lần nữa: không tạo thêm (lũy đẳng theo slug).
      assert.equal(await seedDefaultPages(), 0);
      assert.equal(
        await db.page.count({ where: { slug: { in: DEFAULT_SLUGS } } }),
        4,
      );
    } finally {
      // Khôi phục đúng 4 trang mặc định dù test rớt giữa chừng.
      await seedDefaultPages();
    }
  });
});
