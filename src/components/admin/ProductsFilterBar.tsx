// Thanh lọc trang sản phẩm (25/11, theo góp ý của Henry: lọc tự
// động, không còn nút "Lọc"). Chọn dropdown là lọc ngay; gõ tìm kiếm
// thì debounce ~400 ms, Enter lọc ngay. Là client component —
// trang server bọc trong <Suspense> vì dùng useSearchParams gián
// tiếp qua hook.

"use client";

import { FilterNumberInput, FilterSearchInput, FilterSelect, useFilterNavigation } from "./filter-controls";
import { PRODUCT_SOURCES, PRODUCT_SOURCE_LABELS } from "@/lib/admin/product-source";

export default function ProductsFilterBar({
  q,
  category,
  status,
  source,
  featured,
  categories,
  // Hàng đợi duyệt (Ngày 62 P2): chỉ hiện khi source=review.
  tag = "",
  minPrice = "",
  maxPrice = "",
  mismatch = "",
  reviewTags = [],
  showReviewFilters = false,
}: {
  q: string;
  category: string;
  status: string;
  // Nguồn (Ngày 17 P2): "" = tất cả, còn lại đúng 3 giá trị.
  source: string;
  // Nổi bật (Ngày 24 A2): "" = tất cả, "yes" = chỉ nổi bật,
  // "no" = chỉ không nổi bật.
  featured: string;
  categories: Array<{ id: number; name: string }>;
  tag?: string;
  minPrice?: string;
  maxPrice?: string;
  mismatch?: string;
  reviewTags?: string[];
  showReviewFilters?: boolean;
}) {
  const { updateFilter } = useFilterNavigation();
  return (
    <div className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <FilterSearchInput
        id="admin-q"
        label="Tìm theo tên/SKU"
        placeholder="Ví dụ: hong, HT-001"
        initialValue={q}
        onSearch={(value) => updateFilter("q", value)}
      />
      <FilterSelect
        id="admin-category"
        label="Danh mục"
        name="category"
        options={[
          { value: "", label: "Tất cả" },
          ...categories.map((c) => ({ value: String(c.id), label: c.name })),
        ]}
        value={category}
        onChange={(value) => updateFilter("category", value)}
      />
      <FilterSelect
        id="admin-status"
        label="Trạng thái"
        name="status"
        options={[
          { value: "all", label: "Tất cả" },
          { value: "active", label: "Đang bán" },
          { value: "hidden", label: "Đã ẩn" },
        ]}
        value={status}
        onChange={(value) => updateFilter("status", value)}
      />
      <FilterSelect
        id="admin-source"
        label="Nguồn"
        name="source"
        options={[
          { value: "", label: "Tất cả" },
          { value: "system", label: "Hệ thống" },
          ...PRODUCT_SOURCES.map((s) => ({ value: s, label: PRODUCT_SOURCE_LABELS[s] })),
          { value: "review", label: "Chờ duyệt" },
        ]}
        value={source}
        onChange={(value) => updateFilter("source", value)}
      />
      <FilterSelect
        id="admin-featured"
        label="Nổi bật"
        name="featured"
        options={[
          { value: "", label: "Tất cả" },
          { value: "yes", label: "Nổi bật" },
          { value: "no", label: "Không nổi bật" },
        ]}
        value={featured}
        onChange={(value) => updateFilter("featured", value)}
      />
      {showReviewFilters ? (
        <>
          <FilterSelect
            id="admin-review-tag"
            label="Tag"
            name="tag"
            testId="admin-review-tag"
            options={[
              { value: "", label: "Tất cả" },
              ...reviewTags.map((t) => ({ value: t, label: t })),
            ]}
            value={tag}
            onChange={(value) => updateFilter("tag", value)}
          />
          <FilterNumberInput
            id="admin-min-price"
            label="Giá từ (₫)"
            placeholder="Ví dụ: 500000"
            initialValue={minPrice}
            testId="admin-min-price"
            onSearch={(value) => updateFilter("minPrice", value)}
          />
          <FilterNumberInput
            id="admin-max-price"
            label="Giá đến (₫)"
            placeholder="Ví dụ: 2000000"
            initialValue={maxPrice}
            testId="admin-max-price"
            onSearch={(value) => updateFilter("maxPrice", value)}
          />
          <FilterSelect
            id="admin-mismatch"
            label="Tên lệch slug"
            name="mismatch"
            testId="admin-mismatch"
            options={[
              { value: "", label: "Tất cả" },
              { value: "yes", label: "Chỉ tên lệch slug" },
            ]}
            value={mismatch}
            onChange={(value) => updateFilter("mismatch", value)}
          />
        </>
      ) : null}
    </div>
  );
}
