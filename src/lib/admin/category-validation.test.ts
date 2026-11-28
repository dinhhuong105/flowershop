// Unit test quy tắc thuần của biểu mẫu danh mục (25/11).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  validateCategoryForm,
  type CategoryFormInput,
} from "./category-validation";

// Input hợp lệ tối thiểu (Ngày 21 B1: parentId "" = cấp 1,
// coverImage "" = không ảnh, isFeatured "false" = không nổi bật;
// Ngày 22 A6: description "" = không mô tả).
function base(overrides: Partial<CategoryFormInput> = {}): CategoryFormInput {
  return {
    name: "Hoa Đẹp",
    slug: "hoa-dep",
    sortOrder: "1",
    description: "",
    seoTitle: "",
    seoDescription: "",
    parentId: "",
    coverImage: "",
    isFeatured: "false",
    ...overrides,
  };
}

describe("validateCategoryForm", () => {
  it("tên hợp lệ + slug trống → tự sinh slug từ tên", () => {
    const { errors, values } = validateCategoryForm(
      base({ name: "Hoa Khai Trương", slug: "", sortOrder: "" }),
    );
    assert.deepEqual(errors, {});
    assert.equal(values?.slug, "hoa-khai-truong");
    assert.equal(values?.sortOrder, 0);
  });

  it("tên quá ngắn → lỗi name", () => {
    const { errors, values } = validateCategoryForm(base({ name: "AB" }));
    assert.equal(values, null);
    assert.equal(errors.name, "Tên danh mục phải từ 3 đến 120 ký tự.");
  });

  it("slug nhập tay sai mẫu → lỗi slug", () => {
    const { errors, values } = validateCategoryForm(
      base({ slug: "Hoa Đẹp!" }),
    );
    assert.equal(values, null);
    assert.match(errors.slug ?? "", /chữ thường, số và dấu gạch nối/);
  });

  it("slug trùng đường dẫn cố định → lỗi slug", () => {
    const { errors, values } = validateCategoryForm(
      base({ name: "Giỏ Hàng", slug: "cart" }),
    );
    assert.equal(values, null);
    assert.equal(
      errors.slug,
      "Đường dẫn này đã được hệ thống dùng, vui lòng chọn đường dẫn khác.",
    );
  });

  it("slug trùng /admin cũng bị chặn", () => {
    const { values } = validateCategoryForm(base({ name: "Quản Trị", slug: "admin" }));
    assert.equal(values, null);
  });

  it("slug trùng đường dẫn cố định → lỗi slug (trang, checkout, search — Ngày 15 B1)", () => {
    for (const slug of ["trang", "checkout", "search"]) {
      const { values, errors } = validateCategoryForm(
        base({ name: "Danh Mục Thử", slug }),
      );
      assert.equal(values, null, `slug ${slug} phải bị từ chối`);
      assert.ok(errors.slug, `slug ${slug} phải có lỗi slug`);
    }
  });

  it("thứ tự ngoài khoảng → lỗi sortOrder", () => {
    const { errors, values } = validateCategoryForm(base({ sortOrder: "10000" }));
    assert.equal(values, null);
    assert.equal(errors.sortOrder, "Thứ tự sắp xếp phải từ 0 đến 9999.");
  });

  it("thứ tự không phải số nguyên → lỗi sortOrder", () => {
    const { errors } = validateCategoryForm(base({ sortOrder: "1.5" }));
    assert.equal(errors.sortOrder, "Thứ tự sắp xếp phải là số nguyên.");
  });

  it("SEO: rỗng → null chuỗi; ≤ 120/160 → nhận; quá dài → lỗi (Ngày 14 D1)", () => {
    const { values } = validateCategoryForm(base());
    assert.equal(values?.seoTitle, "");
    assert.equal(values?.seoDescription, "");
    const ok = validateCategoryForm(
      base({ seoTitle: "T".repeat(120), seoDescription: "M".repeat(160) }),
    );
    assert.deepEqual(ok.errors, {});
    assert.equal(ok.values?.seoTitle.length, 120);
    const longTitle = validateCategoryForm(base({ seoTitle: "T".repeat(121) }));
    assert.equal(longTitle.errors.seoTitle, "Tiêu đề SEO tối đa 120 ký tự.");
    const longDesc = validateCategoryForm(
      base({ seoDescription: "M".repeat(161) }),
    );
    assert.equal(longDesc.errors.seoDescription, "Mô tả SEO tối đa 160 ký tự.");
  });

  it("cha–con (Ngày 21 B1): parentId rỗng → null; số hợp lệ → số; không phải số → lỗi", () => {
    const none = validateCategoryForm(base({ parentId: "" }));
    assert.deepEqual(none.errors, {});
    assert.equal(none.values?.parentId, null);
    const some = validateCategoryForm(base({ parentId: "12" }));
    assert.deepEqual(some.errors, {});
    assert.equal(some.values?.parentId, 12);
    const bad = validateCategoryForm(base({ parentId: "abc" }));
    assert.equal(bad.values, null);
    assert.equal(bad.errors.parentId, "Danh mục cha không hợp lệ.");
    const zero = validateCategoryForm(base({ parentId: "0" }));
    assert.equal(zero.values, null);
    assert.equal(zero.errors.parentId, "Danh mục cha không hợp lệ.");
  });

  it("ảnh đại diện (Ngày 21 B1): rỗng → null; /uploads + https nhận; chuỗi lạ → lỗi; > 500 ký tự → lỗi", () => {
    const none = validateCategoryForm(base({ coverImage: "" }));
    assert.equal(none.values?.coverImage, null);
    const local = validateCategoryForm(base({ coverImage: "/uploads/anh.jpg" }));
    assert.deepEqual(local.errors, {});
    assert.equal(local.values?.coverImage, "/uploads/anh.jpg");
    const remote = validateCategoryForm(
      base({ coverImage: "https://example.invalid/anh.jpg" }),
    );
    assert.deepEqual(remote.errors, {});
    const bad = validateCategoryForm(base({ coverImage: "anh.jpg" }));
    assert.equal(bad.values, null);
    assert.equal(bad.errors.coverImage, "Ảnh đại diện phải là đường dẫn /... hoặc URL http(s).");
    const long = validateCategoryForm(base({ coverImage: `/uploads/${"a".repeat(500)}` }));
    assert.equal(long.values, null);
    assert.equal(long.errors.coverImage, "Đường dẫn ảnh đại diện tối đa 500 ký tự.");
  });

  it("nổi bật (Ngày 21 B1): 'on' → true; khác → false", () => {
    assert.equal(validateCategoryForm(base({ isFeatured: "on" })).values?.isFeatured, true);
    assert.equal(validateCategoryForm(base({ isFeatured: "false" })).values?.isFeatured, false);
    assert.equal(validateCategoryForm(base({ isFeatured: "" })).values?.isFeatured, false);
  });

  it("mô tả (Ngày 22 A6): rỗng → null; ≤ 300 ký tự → nhận; 301 → lỗi", () => {
    assert.equal(validateCategoryForm(base({ description: "" })).values?.description, null);
    assert.equal(
      validateCategoryForm(base({ description: "Mô tả ngắn." })).values?.description,
      "Mô tả ngắn.",
    );
    assert.equal(
      validateCategoryForm(base({ description: "x".repeat(300) })).values?.description,
      "x".repeat(300),
    );
    const over = validateCategoryForm(base({ description: "x".repeat(301) }));
    assert.equal(over.values, null);
    assert.equal(over.errors.description, "Mô tả danh mục tối đa 300 ký tự.");
  });
});
