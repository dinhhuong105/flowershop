// Kiểm tra dữ liệu biểu mẫu sản phẩm quản trị (Ngày 7 §3) — kiểm
// ở MÁY CHỦ, lỗi từng trường, giữ nguyên giá trị đã nhập. File này
// chỉ chứa quy tắc thuần (không truy vấn DB); kiểm tra duy nhất/trùng
// (slug, SKU, danh mục tồn tại) nằm ở src/lib/admin/products.ts.

import { siteConfig } from "@/config/site";
import { MAX_IMAGES_PER_PRODUCT } from "./upload-rules";

// URL ảnh upload hợp lệ (Ngày 11 B1.3 — URL lưu/trả về là tuyệt
// đối): đường dẫn tương đối /uploads/<hash>.<ext> do máy chủ sinh,
// hoặc URL tuyệt đối trỏ đúng domain shop (disk) hoặc host Blob
// của Vercel (production). URL ngoài khác vẫn bị từ chối.
// Ngày 26 A1: nhận cả tên biến thể <hash>-d.webp / <hash>-t.webp.
export function isServerImageUrl(u: string): boolean {
  const t = u.trim();
  const rel = /^\/uploads\/[a-f0-9]{12}(?:-(?:d|t))?\.(jpg|png|webp)$/;
  if (rel.test(t)) return true;
  try {
    const parsed = new URL(t);
    const shopHost = new URL(siteConfig.url).host;
    const isBlobHost = /\.public\.blob\.vercel-storage\.com$/i.test(parsed.host);
    if (parsed.host === shopHost || isBlobHost) return rel.test(parsed.pathname);
  } catch {
    return false;
  }
  return false;
}

// Bỏ dấu tiếng Việt để sinh slug: NFD rồi bỏ dấu tổ hợp, đ→d.
export function slugifyName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const PRODUCT_SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const PRODUCT_SKU_RE = /^[A-Z0-9-]{2,20}$/;
// Ngày 21 A3d — giới hạn THỐNG NHẤT cho form tay + bộ nhập:
// tên 3–160 ký tự (trước đây form tay chỉ 120), giá nguyên VND
// 1.000–1.000.000.000 (trước đây form tay chỉ tới 100.000.000,
// nhập chỉ yêu cầu > 0).
export const MAX_PRODUCT_NAME_LENGTH = 160;
export const MAX_PRODUCT_SLUG_LENGTH = 80;
export const MAX_PRODUCT_DESCRIPTION_LENGTH = 2000;
export const MAX_PRODUCT_TAGS = 10;
export const MAX_PRODUCT_TAG_LENGTH = 30;
export const MIN_PRODUCT_PRICE = 1000;
export const MAX_PRODUCT_PRICE = 1000000000;
export const MIN_PRODUCT_SORT_ORDER = 0;
export const MAX_PRODUCT_SORT_ORDER = 9999;
// Giới hạn SEO riêng (Ngày 14 D1): tiêu đề ≤ 120, mô tả ≤ 160,
// cho phép rỗng (trống thì dùng tên/mô tả như hiện nay).
export const MAX_SEO_TITLE_LENGTH = 120;
export const MAX_SEO_DESCRIPTION_LENGTH = 160;

// Dữ liệu thô từ FormData (mọi trường đều là chuỗi).
export type ProductFormInput = {
  name: string;
  slug: string;
  sku: string;
  categoryId: string;
  price: string;
  salePrice: string;
  description: string;
  tags: string;
  sortOrder: string;
  isActive: boolean;
  inStock: boolean;
  isFastDelivery: boolean;
  // Nổi bật (Ngày 24 A2): checkbox ở popup sửa; không ảnh hưởng
  // validate (boolean thuần).
  isFeatured: boolean;
  images: string[];
  // SEO riêng (Ngày 14 D1): rỗng = dùng tên/mô tả như hiện nay.
  seoTitle: string;
  seoDescription: string;
};

export type ProductFormValues = {
  name: string;
  slug: string;
  sku: string | null;
  categoryId: number;
  price: number;
  salePrice: number | null;
  description: string;
  tags: string[];
  sortOrder: number;
  isActive: boolean;
  inStock: boolean;
  isFastDelivery: boolean;
  isFeatured: boolean;
  images: string[];
  seoTitle: string;
  seoDescription: string;
};

export type ProductFormErrors = Partial<
  Record<
    | "name"
    | "slug"
    | "sku"
    | "categoryId"
    | "price"
    | "salePrice"
    | "description"
    | "tags"
    | "sortOrder"
    | "images"
    | "seoTitle"
    | "seoDescription",
    string
  >
>;

// Tags nhập cách nhau dấu phẩy → dạng slug, bỏ trùng, giữ thứ tự.
export function parseTags(raw: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const part of raw.split(",")) {
    const tag = slugifyName(part.trim());
    if (tag === "" || seen.has(tag)) continue;
    seen.add(tag);
    tags.push(tag);
  }
  return tags;
}

// Quy tắc CHUNG cho tên/giá/giá KM/mô tả (Ngày 21 A3d) — DÙNG
// CHUNG cho form tay (validateProductForm) và bộ nhập (parse.ts ở
// bước đọc + validateConvertedPrice sau chuyển đổi giá). Một hàm
// duy nhất giữ bộ quy tắc này, tránh hai nơi lệch nhau.
//   tên 3–160 ký tự; giá nguyên VND 1.000–1.000.000.000 (giá sẽ
//   lưu); giá KM (nếu có) nguyên, ≥ 1.000 và < giá gốc;
//   mô tả ≤ 2.000 ký tự.
// Hai giai đoạn vì bộ nhập có hệ số/làm tròn giá (B3):
//   stage "raw" (mặc định? KHÔNG — mặc định "final"): giá thô vừa
//     đọc — chỉ cần là số > 0, CHO PHÉP số lẻ và < 1.000 (hệ số
//     0.1–10 + làm tròn 1000/10000 ở bước chạy có thể đưa về hợp
//     lệ, vd giá thô 500 ×1,5 → 750 → làm tròn 1000). SalePrice
//     thô: số > 0 và < giá gốc.
//   stage "final": giá SẼ LƯU — nguyên, 1.000–1.000.000.000;
//     salePrice nguyên, ≥ 1.000 và < giá gốc. Form tay dùng
//     "final" trực tiếp; bộ nhập dùng "final" sau chuyển đổi.
// Đầu vào là giá trị ĐÃ phân tích: price/salePrice = null khi
// thiếu hoặc không phải số; salePriceInvalid = true khi đã nhập
// giá KM nhưng không phân tích được thành số (phân biệt "không
// có giá KM" với "giá KM nhập sai"). Việc phân tích chuỗi → số
// khác nhau theo nguồn (form tay chỉ nhận chuỗi số nguyên;
// nhập nhận diện cả "890.000" / "1,234,567") nên nằm ngoài hàm này.
export type ProductCoreInput = {
  name: string;
  price: number | null;
  salePrice: number | null;
  salePriceInvalid: boolean;
  description: string;
  stage?: "final" | "raw";
};
export type ProductCoreErrors = Partial<
  Record<"name" | "price" | "salePrice" | "description", string>
>;
export function validateProductCore(input: ProductCoreInput): ProductCoreErrors {
  const errors: ProductCoreErrors = {};

  const name = input.name.trim();
  if (name.length < 3 || name.length > MAX_PRODUCT_NAME_LENGTH) {
    errors.name = `Tên sản phẩm phải từ 3 đến ${MAX_PRODUCT_NAME_LENGTH} ký tự.`;
  }

  const stage = input.stage ?? "final";
  if (stage === "raw") {
    if (input.price === null) {
      errors.price = "Giá không phải số.";
    } else if (!(input.price > 0)) {
      errors.price = "Giá phải lớn hơn 0.";
    }
    if (input.salePriceInvalid) {
      errors.salePrice = "Giá khuyến mãi không phải số.";
    } else if (input.salePrice !== null) {
      if (!(input.salePrice > 0)) {
        errors.salePrice = "Giá khuyến mãi phải lớn hơn 0.";
      } else if (input.price !== null && input.salePrice >= input.price) {
        errors.salePrice = "Giá khuyến mãi phải nhỏ hơn giá gốc.";
      }
    }
  } else {
    if (input.price === null || !Number.isInteger(input.price)) {
      errors.price = "Giá phải là số nguyên (VND).";
    } else if (input.price < MIN_PRODUCT_PRICE || input.price > MAX_PRODUCT_PRICE) {
      errors.price = "Giá phải từ 1.000 ₫ đến 1.000.000.000 ₫";
    }
    if (input.salePriceInvalid) {
      errors.salePrice = "Giá khuyến mãi phải là số nguyên (VND).";
    } else if (input.salePrice !== null) {
      if (!Number.isInteger(input.salePrice)) {
        errors.salePrice = "Giá khuyến mãi phải là số nguyên (VND).";
      } else if (
        input.salePrice < MIN_PRODUCT_PRICE ||
        (input.price !== null && input.salePrice >= input.price)
      ) {
        errors.salePrice = "Giá khuyến mãi phải từ 1.000 ₫ và nhỏ hơn giá gốc.";
      }
    }
  }

  const description = input.description.trim();
  if (description.length > MAX_PRODUCT_DESCRIPTION_LENGTH) {
    errors.description = "Mô tả tối đa 2.000 ký tự.";
  }

  return errors;
}

// Đọc một trường số nguyên từ chuỗi: "1.5", "abc", "" → null.
function parseIntField(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^-?\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return Number.isSafeInteger(n) ? n : null;
}

export function validateProductForm(
  input: ProductFormInput,
  // Ảnh đã có của sản phẩm khi SỬA (mặc định rỗng khi TẠO MỚI):
  // sản phẩm mẫu dùng /images/placeholder.svg, không khớp mẫu
  // /uploads/... — nhưng đó là ảnh đã lưu hợp lệ, phải cho sửa
  // giá/tên mà không bắt buộc gỡ ảnh. Ảnh MỚI thêm vào vẫn phải
  // khớp mẫu /uploads/... do máy chủ sinh. (Phát hiện Ngày 7 —
  // trước sửa này, sửa sản phẩm mẫu luôn lỗi "Ảnh không hợp lệ".)
  existingImages: string[] = [],
): {
  errors: ProductFormErrors;
  values: ProductFormValues | null;
} {
  const errors: ProductFormErrors = {};

  // Tên/giá/giá KM/mô tả kiểm bằng hàm CHUNG (Ngày 21 A3d) —
  // cùng bộ quy tắc với bộ nhập, tránh hai nơi lệch nhau.
  const name = input.name.trim();
  const price = parseIntField(input.price);
  let salePrice: number | null = null;
  let salePriceInvalid = false;
  if (input.salePrice.trim() !== "") {
    const parsed = parseIntField(input.salePrice);
    if (parsed === null) salePriceInvalid = true;
    else salePrice = parsed;
  }
  const description = input.description.trim();
  const coreErrors = validateProductCore({
    name,
    price,
    salePrice,
    salePriceInvalid,
    description,
  });
  if (coreErrors.name) errors.name = coreErrors.name;
  if (coreErrors.price) errors.price = coreErrors.price;
  if (coreErrors.salePrice) errors.salePrice = coreErrors.salePrice;
  if (coreErrors.description) errors.description = coreErrors.description;

  // Slug trống → tự sinh từ tên; slug nhập tay phải đúng mẫu, ≤ 80.
  const slug = input.slug.trim() === "" ? slugifyName(name) : input.slug.trim();
  if (slug === "" || slug.length > MAX_PRODUCT_SLUG_LENGTH) {
    errors.slug = "Đường dẫn phải từ 1 đến 80 ký tự.";
  } else if (!PRODUCT_SLUG_RE.test(slug)) {
    errors.slug = "Đường dẫn chỉ gồm chữ thường, số và dấu gạch nối, không bắt đầu/kết thúc bằng dấu gạch nối.";
  }

  // SKU tùy chọn; chuẩn hoá về chữ hoa rồi kiểm mẫu.
  const sku = input.sku.trim().toUpperCase();
  if (sku !== "" && !PRODUCT_SKU_RE.test(sku)) {
    errors.sku = "SKU chỉ gồm chữ hoa, số và dấu gạch nối, từ 2 đến 20 ký tự.";
  }

  const categoryId = parseIntField(input.categoryId);
  if (categoryId === null || categoryId <= 0) {
    errors.categoryId = "Vui lòng chọn danh mục.";
  }

  const tags = parseTags(input.tags);
  if (tags.length > MAX_PRODUCT_TAGS) {
    errors.tags = "Tối đa 10 thẻ tag.";
  } else if (tags.some((t) => t.length > MAX_PRODUCT_TAG_LENGTH)) {
    errors.tags = "Mỗi tag tối đa 30 ký tự.";
  }

  const sortOrder = input.sortOrder.trim() === "" ? 0 : parseIntField(input.sortOrder);
  if (sortOrder === null) {
    errors.sortOrder = "Thứ tự sắp xếp phải là số nguyên.";
  } else if (sortOrder < MIN_PRODUCT_SORT_ORDER || sortOrder > MAX_PRODUCT_SORT_ORDER) {
    errors.sortOrder = "Thứ tự sắp xếp phải từ 0 đến 9999.";
  }

  // Ảnh: mỗi URL phải đúng dạng /uploads/<12 ký tự hex>[-d|-t].<ext>
  // do máy chủ sinh (tương đối, hoặc tuyệt đối với domain shop /
  // host Blob — xem isServerImageUrl), hoặc là ảnh đã có của sản
  // phẩm đang sửa; tối đa 8 ảnh (Ngày 26 A3). URL ngoài khác bị
  // từ chối.
  const images = input.images.filter((u) => u.trim() !== "");
  const allowedExisting = new Set(existingImages);
  if (images.length > MAX_IMAGES_PER_PRODUCT) {
    errors.images = `Tối đa ${MAX_IMAGES_PER_PRODUCT} ảnh cho một sản phẩm.`;
  } else if (
    images.some((u) => !isServerImageUrl(u) && !allowedExisting.has(u))
  ) {
    errors.images = "Ảnh không hợp lệ.";
  }

  // SEO riêng (Ngày 14 D1): cho phép rỗng, tối đa 120/160 ký tự.
  const seoTitle = input.seoTitle.trim();
  if (seoTitle.length > MAX_SEO_TITLE_LENGTH) {
    errors.seoTitle = "Tiêu đề SEO tối đa 120 ký tự.";
  }
  const seoDescription = input.seoDescription.trim();
  if (seoDescription.length > MAX_SEO_DESCRIPTION_LENGTH) {
    errors.seoDescription = "Mô tả SEO tối đa 160 ký tự.";
  }

  if (Object.keys(errors).length > 0) return { errors, values: null };
  return {
    errors,
    values: {
      name,
      slug,
      sku: sku === "" ? null : sku,
      categoryId: categoryId as number,
      price: price as number,
      salePrice,
      description,
      tags,
      sortOrder: sortOrder as number,
      isActive: input.isActive,
      inStock: input.inStock,
      isFastDelivery: input.isFastDelivery,
      isFeatured: input.isFeatured,
      images,
      seoTitle,
      seoDescription,
    },
  };
}
