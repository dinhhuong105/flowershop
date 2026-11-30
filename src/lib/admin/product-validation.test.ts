import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { siteConfig } from "@/config/site";
import {
  isServerImageUrl,
  parseTags,
  slugifyName,
  validateProductCore,
  validateProductForm,
  type ProductFormInput,
} from "./product-validation";

function baseInput(overrides: Partial<ProductFormInput> = {}): ProductFormInput {
  return {
    name: "Bó Hoa Đồng Tiền Thử Nghiệm",
    slug: "",
    sku: "",
    categoryId: "1",
    price: "750000",
    salePrice: "",
    description: "Mô tả thử nghiệm",
    tags: "sinh-nhat, khai-truong",
    sortOrder: "0",
    isActive: true,
    inStock: true,
    isFastDelivery: false,
    isFeatured: false,
    images: [],
    seoTitle: "",
    seoDescription: "",
    ...overrides,
  };
}

describe("slugifyName", () => {
  it("Bó Hoa Đồng Tiền Thử Nghiệm → bo-hoa-dong-tien-thu-nghiem", () => {
    assert.equal(slugifyName("Bó Hoa Đồng Tiền Thử Nghiệm"), "bo-hoa-dong-tien-thu-nghiem");
  });
  it("bỏ dấu, đ→d, gộp dấu gạch nối", () => {
    assert.equal(slugifyName("  Hoa   Hồng!! Đỏ  "), "hoa-hong-do");
    assert.equal(slugifyName("Đẹp & Lạ"), "dep-la");
  });
});

describe("parseTags", () => {
  it("cách nhau dấu phẩy → dạng slug, bỏ trùng, bỏ rỗng", () => {
    assert.deepEqual(parseTags("Sinh Nhật, khai-truong, sinh nhật , ,"), [
      "sinh-nhat",
      "khai-truong",
    ]);
  });
  it("rỗng → []", () => {
    assert.deepEqual(parseTags(""), []);
  });
});

describe("validateProductForm", () => {
  it("hợp lệ: slug tự sinh từ tên, SKU về chữ hoa", () => {
    const { errors, values } = validateProductForm(
      baseInput({ sku: "ht-999", tags: "Sinh Nhật" }),
    );
    assert.deepEqual(errors, {});
    assert.equal(values?.slug, "bo-hoa-dong-tien-thu-nghiem");
    assert.equal(values?.sku, "HT-999");
    assert.deepEqual(values?.tags, ["sinh-nhat"]);
    assert.equal(values?.salePrice, null);
  });
  it("tên 2 ký tự → lỗi, không có values; tên 160 ký tự → ok (Ngày 21 A3d)", () => {
    const { errors, values } = validateProductForm(baseInput({ name: "ab" }));
    assert.equal(errors.name, "Tên sản phẩm phải từ 3 đến 160 ký tự.");
    assert.equal(values, null);
    // Tên 160 ký tự qua kiểm tên; slug tự sinh từ tên (160 ký tự)
    // vượt 80 nên vẫn lỗi slug — đó là lỗi slug riêng, không phải lỗi tên.
    const long = validateProductForm(baseInput({ name: "a".repeat(160) }));
    assert.equal(long.errors.name, undefined);
    assert.ok(long.errors.slug);
    assert.ok(validateProductForm(baseInput({ name: "a".repeat(161) })).errors.name);
  });
  it("giá 0, -1, 1.5, abc, 1000000001 → lỗi; 100000001 và 1000000000 → ok (Ngày 21 A3d)", () => {
    for (const price of ["0", "-1", "1.5", "abc", "1000000001"]) {
      const { errors, values } = validateProductForm(baseInput({ price }));
      assert.ok(errors.price, `giá ${price} phải lỗi`);
      assert.equal(values, null);
    }
    assert.equal(validateProductForm(baseInput({ price: "100000001" })).values?.price, 100000001);
    assert.equal(validateProductForm(baseInput({ price: "1000000000" })).values?.price, 1000000000);
  });
  it("salePrice bằng hoặc lớn hơn giá gốc → lỗi; nhỏ hơn → ok", () => {
    assert.ok(validateProductForm(baseInput({ salePrice: "750000" })).errors.salePrice);
    assert.ok(validateProductForm(baseInput({ salePrice: "800000" })).errors.salePrice);
    assert.ok(validateProductForm(baseInput({ salePrice: "0" })).errors.salePrice);
    assert.equal(
      validateProductForm(baseInput({ salePrice: "700000" })).values?.salePrice,
      700000,
    );
  });
  it("K-3: salePrice 1 ₫ và 999 ₫ → lỗi (phải ≥ 1.000); 1.000 → ok", () => {
    assert.equal(
      validateProductForm(baseInput({ salePrice: "1" })).errors.salePrice,
      "Giá khuyến mãi phải từ 1.000 ₫ và nhỏ hơn giá gốc.",
    );
    assert.ok(validateProductForm(baseInput({ salePrice: "999" })).errors.salePrice);
    assert.equal(
      validateProductForm(baseInput({ salePrice: "1000" })).values?.salePrice,
      1000,
    );
  });
  it("SEO: rỗng → chuỗi rỗng; ≤ 120/160 → nhận; quá dài → lỗi (Ngày 14 D1)", () => {
    const { errors, values } = validateProductForm(
      baseInput({ seoTitle: "Bó hồng đỏ đẹp", seoDescription: "Mô tả ngắn gọn." }),
    );
    assert.deepEqual(errors, {});
    assert.equal(values?.seoTitle, "Bó hồng đỏ đẹp");
    assert.equal(values?.seoDescription, "Mô tả ngắn gọn.");
    assert.equal(
      validateProductForm(baseInput({ seoTitle: "T".repeat(121) })).errors.seoTitle,
      "Tiêu đề SEO tối đa 120 ký tự.",
    );
    assert.equal(
      validateProductForm(baseInput({ seoDescription: "M".repeat(161) })).errors
        .seoDescription,
      "Mô tả SEO tối đa 160 ký tự.",
    );
  });
  it("K-4: ảnh do client gửi không có trong DB → lỗi, dù action đã đọc ảnh đã có từ DB", () => {
    // existingImages là ảnh action đọc từ DB theo id sản phẩm (không
    // lấy từ FormData) — xem updateProductAction. Client gửi thêm
    // "/images/khac.svg" (không nằm trong DB) → lỗi "Ảnh không hợp lệ."
    const placeholder = "/images/placeholder.svg";
    assert.equal(
      validateProductForm(baseInput({ images: ["/images/khac.svg"] }), [placeholder])
        .errors.images,
      "Ảnh không hợp lệ.",
    );
    // Tạo mới (không có ảnh đã có) gửi ảnh lạ → lỗi.
    assert.ok(
      validateProductForm(baseInput({ images: ["/images/khac.svg"] })).errors.images,
    );
    // Ảnh đã có trong DB thì được giữ.
    assert.deepEqual(
      validateProductForm(baseInput({ images: [placeholder] }), [placeholder]).errors,
      {},
    );
  });
  it("slug hoa/khoảng trắng/'--' → lỗi", () => {
    for (const slug of ["Hoa Hong", "hoa  hong", "hoa--hong", "-hoa", "hoa-"]) {
      const { errors } = validateProductForm(baseInput({ slug }));
      assert.ok(errors.slug, `slug ${slug} phải lỗi`);
    }
  });
  it("slug dài quá 80 → lỗi", () => {
    const { errors } = validateProductForm(baseInput({ slug: "a".repeat(81) }));
    assert.ok(errors.slug);
  });
  it("SKU sai mẫu → lỗi", () => {
    const { errors } = validateProductForm(baseInput({ sku: "a" }));
    assert.ok(errors.sku);
  });
  it("11 tag → lỗi; tag dài quá 30 → lỗi", () => {
    const many = Array.from({ length: 11 }, (_, i) => `tag-${i}`).join(", ");
    assert.ok(validateProductForm(baseInput({ tags: many })).errors.tags);
    assert.ok(
      validateProductForm(baseInput({ tags: "a".repeat(31) })).errors.tags,
    );
  });
  it("danh mục không chọn → lỗi; sortOrder ngoài 0–9999 → lỗi", () => {
    assert.ok(validateProductForm(baseInput({ categoryId: "" })).errors.categoryId);
    assert.ok(validateProductForm(baseInput({ sortOrder: "10000" })).errors.sortOrder);
    assert.ok(validateProductForm(baseInput({ sortOrder: "-1" })).errors.sortOrder);
  });
  it("mô tả quá 2000 ký tự → lỗi", () => {
    assert.ok(
      validateProductForm(baseInput({ description: "x".repeat(2001) })).errors.description,
    );
  });
  it("tên chứa thẻ HTML được giữ nguyên dạng văn bản (React thoát khi hiển thị)", () => {
    const { errors, values } = validateProductForm(baseInput({ name: "<b>x</b> Hoa" }));
    assert.deepEqual(errors, {});
    assert.equal(values?.name, "<b>x</b> Hoa");
  });
  it("quá 8 ảnh hoặc URL ảnh lạ → lỗi (Ngày 26 A3)", () => {
    const eight = Array.from({ length: 8 }, () => "/uploads/0123456789ab-d.webp");
    assert.equal(validateProductForm(baseInput({ images: eight })).values?.images.length, 8);
    const nine = [...eight, "/uploads/0123456789ab-d.webp"];
    assert.ok(validateProductForm(baseInput({ images: nine })).errors.images);
    assert.ok(
      validateProductForm(baseInput({ images: ["https://example.com/x.jpg"] })).errors.images,
    );
  });
  it("sửa: ảnh đã có của sản phẩm (vd placeholder mẫu) được giữ, ảnh lạ vẫn lỗi", () => {
    // Ảnh mẫu của sản phẩm seed không khớp mẫu /uploads/... nhưng là
    // ảnh đã lưu hợp lệ — sửa giá/tên không được bắt gỡ ảnh.
    const placeholder = "/images/placeholder.svg";
    assert.ok(
      validateProductForm(baseInput({ images: [placeholder] })).errors.images,
      "tạo mới vẫn từ chối placeholder",
    );
    const { errors, values } = validateProductForm(
      baseInput({ images: [placeholder] }),
      [placeholder],
    );
    assert.deepEqual(errors, {});
    assert.deepEqual(values?.images, [placeholder]);
    assert.ok(
      validateProductForm(baseInput({ images: ["https://example.com/x.jpg"] }), [
        placeholder,
      ]).errors.images,
      "URL ngoài không nằm trong ảnh đã có vẫn bị từ chối",
    );
  });
});

describe("isServerImageUrl (Ngày 11 B1.3 — URL ảnh tuyệt đối)", () => {
  it("tương đối /uploads/<hash>.<ext> → ok", () => {
    assert.equal(isServerImageUrl("/uploads/abcdef012345.png"), true);
    assert.equal(isServerImageUrl("/uploads/abcdef012345.jpg"), true);
    assert.equal(isServerImageUrl("/uploads/abcdef012345.webp"), true);
  });
  it("tuyệt đối cùng domain shop → ok; host Blob Vercel → ok", () => {
    assert.equal(isServerImageUrl(`${siteConfig.url}/uploads/abcdef012345.png`), true);
    assert.equal(
      isServerImageUrl(
        "https://abc123.public.blob.vercel-storage.com/uploads/abcdef012345.png",
      ),
      true,
    );
  });
  it("URL ngoài khác / placeholder / tên lạ → từ chối", () => {
    assert.equal(isServerImageUrl("https://example.com/uploads/abcdef012345.png"), false);
    assert.equal(isServerImageUrl("https://example.com/x.jpg"), false);
    assert.equal(isServerImageUrl("/images/placeholder.svg"), false);
    assert.equal(isServerImageUrl("/uploads/abcdef012345.svg"), false);
    assert.equal(isServerImageUrl("/uploads/../../etc/passwd"), false);
    assert.equal(isServerImageUrl(""), false);
  });
  it("validateProductForm nhận URL tuyệt đối do route upload trả về", () => {
    const { errors, values } = validateProductForm(
      baseInput({ images: [`${siteConfig.url}/uploads/abcdef012345.png`] }),
    );
    assert.deepEqual(errors, {});
    assert.deepEqual(values?.images, [`${siteConfig.url}/uploads/abcdef012345.png`]);
  });
});

describe("validateProductCore — hàm chung form tay + bộ nhập (Ngày 21 A3d)", () => {
  const base = {
    name: "Bó hoa thử nghiệm",
    price: 750000,
    salePrice: null as number | null,
    salePriceInvalid: false,
    description: "Mô tả thử nghiệm",
  };
  it("hợp lệ → không lỗi", () => {
    assert.deepEqual(validateProductCore(base), {});
    assert.deepEqual(validateProductCore({ ...base, salePrice: 700000 }), {});
  });
  it("tên < 3 hoặc > 160 → lỗi tên", () => {
    assert.ok(validateProductCore({ ...base, name: "ab" }).name);
    assert.ok(validateProductCore({ ...base, name: "a".repeat(161) }).name);
    assert.deepEqual(validateProductCore({ ...base, name: "a".repeat(160) }), {});
  });
  it("giá null, số lẻ, < 1000, > 1 tỷ → lỗi giá", () => {
    assert.ok(validateProductCore({ ...base, price: null }).price);
    assert.ok(validateProductCore({ ...base, price: 890000.5 }).price);
    assert.ok(validateProductCore({ ...base, price: 999 }).price);
    assert.ok(validateProductCore({ ...base, price: 1000000001 }).price);
    assert.deepEqual(validateProductCore({ ...base, price: 1000 }), {});
    assert.deepEqual(validateProductCore({ ...base, price: 1000000000 }), {});
  });
  it("giá KM: nhập sai chữ, số lẻ, < 1000, bằng/lớn hơn giá gốc → lỗi", () => {
    assert.ok(validateProductCore({ ...base, salePriceInvalid: true }).salePrice);
    assert.ok(validateProductCore({ ...base, salePrice: 700000.5 }).salePrice);
    assert.ok(validateProductCore({ ...base, salePrice: 999 }).salePrice);
    assert.ok(validateProductCore({ ...base, salePrice: 750000 }).salePrice);
    assert.ok(validateProductCore({ ...base, salePrice: 800000 }).salePrice);
    assert.deepEqual(validateProductCore({ ...base, salePrice: 1000 }), {});
  });
  it("giai đoạn raw (bước đọc nhập): số lẻ và giá < 1000 vẫn qua, 0/âm/chữ thì lỗi", () => {
    // Giá thô 500 và 890000.5 vẫn qua bước đọc — hệ số/làm tròn ở
    // bước chạy đưa về giá hợp lệ (vd 500 ×1,5 → 1000); kiểm
    // "final" sau chuyển đổi mới chặn < 1000 / số lẻ.
    assert.deepEqual(validateProductCore({ ...base, price: 500, stage: "raw" }), {});
    assert.deepEqual(validateProductCore({ ...base, price: 890000.5, stage: "raw" }), {});
    assert.deepEqual(
      validateProductCore({ ...base, price: 890000, salePrice: 5, stage: "raw" }),
      {},
    );
    assert.ok(validateProductCore({ ...base, price: 0, stage: "raw" }).price);
    assert.ok(validateProductCore({ ...base, price: -5, stage: "raw" }).price);
    assert.ok(validateProductCore({ ...base, price: null, stage: "raw" }).price);
    assert.ok(
      validateProductCore({ ...base, price: 100000, salePrice: 100000, stage: "raw" }).salePrice,
    );
  });
  it("mô tả > 2000 → lỗi mô tả", () => {
    assert.ok(validateProductCore({ ...base, description: "x".repeat(2001) }).description);
    assert.deepEqual(validateProductCore({ ...base, description: "x".repeat(2000) }), {});
  });
});
