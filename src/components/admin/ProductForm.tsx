// Biểu mẫu tạo/sửa sản phẩm quản trị (Ngày 7 §3, §5).
// Kiểm tra ở MÁY CHỦ (Server Action): lỗi từng trường, giữ nguyên
// giá trị đã nhập (useActionState + defaultValue). Slug tự sinh từ
// tên khi chưa sửa tay; đổi slug ở chế độ sửa thì cảnh báo link cũ
// sẽ báo 404. Ảnh quản lý ở đây: tải lên (fetch tới
// /api/admin/upload), Lên/Xuống đổi thứ tự, Gỡ khỏi sản phẩm (file
// trên đĩa giữ lại) — ảnh chỉ lưu vào DB khi bấm "Lưu sản phẩm".
//
// QUY TẮC ĐỨNG (25/11, theo Henry): mọi màn thêm/sửa trong hệ
// thống đều mở dạng POPUP, không mở trang riêng — form này được
// dùng cả trong popup (intercepting route @modal, onSuccess="back")
// lẫn trang trực tiếp (onSuccess="list"). Khi thêm màn thêm/sửa
// mới (Danh mục, Bài viết, ...), làm popup tương tự, đừng tạo
// trang form riêng.
//
// Sau khi lưu thành công (state.ok) thì KHÔNG redirect ở action
// nữa — form tự điều hướng theo onSuccess: "back" quay lại trang
// trước (giữ nguyên bộ lọc trên URL, dùng trong popup), "list" về
// /admin/products (dùng ở trang trực tiếp). Lỗi validation vẫn
// hiện trong form như cũ.

"use client";

import { useEffect, useRef, useState, useActionState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { slugifyName } from "@/lib/admin/product-validation";
import { MAX_IMAGES_PER_PRODUCT } from "@/lib/admin/upload-rules";
import { thumbUrl } from "@/lib/image-urls";
import { uploadImageFile } from "@/components/admin/upload-client";
import NoJsUploadForm from "@/components/admin/NoJsUploadForm";
import { FilterSelectField, StyledCheckbox } from "@/components/admin/filter-controls";
import SeoFieldsSection from "@/components/admin/SeoFieldsSection";
import {
  initialAdminProductState,
  type AdminProductState,
} from "@/lib/admin/product-form-state";

export type ProductFormInitial = {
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
  // Nổi bật (Ngày 24 A2): popup sửa hiện nhãn + checkbox "Nổi bật".
  isFeatured: boolean;
  images: string[];
  seoTitle: string;
  seoDescription: string;
  /** Nguồn dữ liệu (B6, bản sau Retry) — chỉ có khi SP nhập từ
   *  ngoài; form hiện khối chỉ đọc, không cho sửa. */
  source?: {
    sourceName: string | null;
    sourceExternalId: string | null;
    sourceUrl: string | null;
    importBatchId: number | null;
    importedAt: string | null;
  } | null;
};

const inputClass =
  "mt-1 block w-full min-h-11 rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-900";
const labelClass = "block text-sm font-semibold text-slate-900";

export default function ProductForm({
  mode,
  categories,
  initial,
  action,
  originalSlug,
  productId,
  siteName = "Hoa Tươi Demo",
  urlPath = "",
  onSuccess = "list",
}: {
  mode: "create" | "edit";
  // Danh mục theo thứ tự cây (Ngày 21 B1): cha trước, con ngay sau
  // cha — ô chọn thụt lề tên con để phân biệt.
  categories: Array<{ id: number; name: string; parentId: number | null }>;
  initial: ProductFormInitial;
  action: (
    prevState: AdminProductState,
    formData: FormData,
  ) => Promise<AdminProductState>;
  originalSlug?: string;
  productId?: number;
  /** Tên shop cho xem trước SEO; trang gọi truyền tên thật từ Cài đặt. */
  siteName?: string;
  /** Đường dẫn trang để xem trước (rỗng khi tạo mới). */
  urlPath?: string;
  // Sau khi lưu thành công: "back" quay lại trang trước (popup —
  // giữ nguyên bộ lọc trên URL), "list" về /admin/products (trang
  // trực tiếp). Mặc định "list" để giữ đúng hành vi cũ.
  onSuccess?: "back" | "list";
}) {
  const router = useRouter();
  const [state, dispatch] = useActionState(action, initialAdminProductState);
  // Lưu xong: action đã revalidate nên dữ liệu danh sách mới.
  // "back" chỉ quay lại URL trước đó (có sẵn bộ lọc); "list" về
  // lại danh sách không lọc như redirect cũ.
  useEffect(() => {
    if (state.ok) {
      if (onSuccess === "back") router.back();
      else router.push("/admin/products");
    }
  }, [state.ok, onSuccess, router]);
  const saved = state.values;
  const slugRef = useRef<HTMLInputElement | null>(null);
  const slugTouchedRef = useRef(false);
  const [slugValue, setSlugValue] = useState(saved?.slug ?? initial.slug);
  // Tên hiện tại để xem trước SEO (theo dõi khi gõ — xem SeoFieldsSection).
  const [nameValue, setNameValue] = useState(saved?.name ?? initial.name);
  const [images, setImages] = useState<string[]>(initial.images);
  const [uploadError, setUploadError] = useState<string | null>(null);
  // Tiến độ từng ảnh đang tải (Ngày 26 A3): mỗi file một dòng —
  // tên, % tiến độ, ghi chú thu nhỏ ("2,4 MB → 310 KB"), lỗi riêng.
  type UploadItem = {
    id: number;
    name: string;
    status: "uploading" | "done" | "error";
    progress: number;
    note: string | null;
    error: string | null;
  };
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const uploadSeq = useRef(0);
  const uploading = uploads.some((u) => u.status === "uploading");

  const err = (field: keyof AdminProductState["fieldErrors"]) =>
    state.fieldErrors[field] ?? null;

  function fieldError(field: keyof AdminProductState["fieldErrors"]) {
    const message = err(field);
    if (!message) return null;
    return (
      <p id={`${field}-error`} role="alert" className="mt-1 text-sm font-medium text-danger">
        {message}
      </p>
    );
  }

  function handleNameChange(event: React.ChangeEvent<HTMLInputElement>) {
    setNameValue(event.target.value);
    if (!slugTouchedRef.current && slugRef.current) {
      const generated = slugifyName(event.target.value);
      slugRef.current.value = generated;
      setSlugValue(generated);
    }
  }

  function moveImage(index: number, dir: -1 | 1) {
    setImages((prev) => {
      const next = [...prev];
      const j = index + dir;
      if (j < 0 || j >= next.length) return prev;
      const tmp = next[index];
      next[index] = next[j];
      next[j] = tmp;
      return next;
    });
  }

  function setAsMain(index: number) {
    setImages((prev) => {
      if (index <= 0 || index >= prev.length) return prev;
      const next = [...prev];
      const [url] = next.splice(index, 1);
      next.unshift(url!);
      return next;
    });
  }

  // Gỡ ảnh khỏi sản phẩm (Ngày 26 A3): xóa luôn file trên máy chủ
  // (cả cặp -d/-t) qua DELETE /api/admin/upload; máy chủ chặn khi
  // ảnh còn dùng ở nơi khác (409) thì giữ ảnh trong danh sách và
  // báo lỗi.
  async function handleRemoveImage(index: number, url: string) {
    setUploadError(null);
    try {
      const res = await fetch("/api/admin/upload", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url,
          ...(productId !== undefined ? { productId } : {}),
        }),
      });
      const data: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const message =
          data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string"
            ? (data as { error: string }).error
            : "Không xóa được ảnh, vui lòng thử lại.";
        setUploadError(message);
        return;
      }
    } catch {
      setUploadError("Không kết nối được máy chủ, vui lòng thử lại.");
      return;
    }
    setImages((prev) => prev.filter((_, i) => i !== index));
  }

  // Tải nhiều ảnh một lần (Ngày 26 A2/A3): từng file thu nhỏ
  // trong trình duyệt khi > 1,5 MB hoặc cạnh dài > 2200 px rồi gửi
  // lần lượt (giữ đúng thứ tự đã chọn); lỗi từng file hiện riêng,
  // file đã tải xong vẫn giữ khi file khác lỗi.
  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    setUploadError(null);
    const slotsLeft = MAX_IMAGES_PER_PRODUCT - images.length;
    const queue = files.slice(0, Math.max(0, slotsLeft));
    const overflow = files.slice(queue.length);
    const now = Date.now();
    const overflowItems: UploadItem[] = overflow.map((f, i) => ({
      id: now + 1000 + i,
      name: f.name,
      status: "error",
      progress: 0,
      note: null,
      error: `Tối đa ${MAX_IMAGES_PER_PRODUCT} ảnh cho một sản phẩm.`,
    }));
    if (overflowItems.length > 0) {
      setUploads((prev) => [...prev, ...overflowItems]);
    }
    for (const file of queue) {
      const id = ++uploadSeq.current;
      setUploads((prev) => [
        ...prev,
        { id, name: file.name, status: "uploading", progress: 0, note: null, error: null },
      ]);
      try {
        const { result, note } = await uploadImageFile(
          file,
          "/api/admin/upload",
          productId !== undefined ? { productId: String(productId) } : {},
          (percent) =>
            setUploads((prev) =>
              prev.map((u) => (u.id === id ? { ...u, progress: percent } : u)),
            ),
        );
        setImages((prev) => (prev.includes(result.url) ? prev : [...prev, result.url]));
        setUploads((prev) =>
          prev.map((u) =>
            u.id === id ? { ...u, status: "done", progress: 100, note } : u,
          ),
        );
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Không tải được ảnh, vui lòng thử lại.";
        setUploads((prev) =>
          prev.map((u) =>
            u.id === id ? { ...u, status: "error", progress: 0, error: message } : u,
          ),
        );
      }
    }
  }

  const slugChanged = mode === "edit" && originalSlug !== undefined && slugValue !== originalSlug;

  return (
    <>
    <form action={dispatch} className="space-y-5">
      {state.formError ? (
        <p role="alert" className="rounded-lg border border-danger/40 bg-danger/5 px-4 py-3 text-sm font-medium text-danger">
          {state.formError}
        </p>
      ) : null}

      {initial.source?.sourceName ? (
        <section aria-label="Nguồn dữ liệu" className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-5">
          <h2 className="text-sm font-bold text-slate-900">Nguồn dữ liệu</h2>
          <dl className="grid gap-1 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">Tên nguồn</dt>
              <dd className="font-medium text-slate-900">{initial.source.sourceName}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Mã ngoài</dt>
              <dd className="font-medium text-slate-900">{initial.source.sourceExternalId ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Lô nhập</dt>
              <dd className="font-medium text-slate-900">
                {initial.source.importBatchId !== null ? (
                  <Link href={`/admin/products/import?batch=${initial.source.importBatchId}`} className="text-blue-700 hover:underline">
                    Lô #{initial.source.importBatchId}
                  </Link>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Ngày nhập</dt>
              <dd className="font-medium text-slate-900">
                {initial.source.importedAt
                  ? new Date(initial.source.importedAt).toLocaleString("vi-VN")
                  : "—"}
              </dd>
            </div>
            {initial.source.sourceUrl && /^https?:\/\//i.test(initial.source.sourceUrl) ? (
              <div className="sm:col-span-2">
                <dt className="text-slate-500">Địa chỉ nguồn</dt>
                <dd className="break-all font-medium">
                  <a href={initial.source.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline">
                    {initial.source.sourceUrl}
                  </a>
                </dd>
              </div>
            ) : null}
          </dl>
          <p className="text-xs text-slate-500">Thông tin nguồn chỉ đọc, không sửa được ở đây.</p>
        </section>
      ) : null}

      <section aria-label="Thông tin sản phẩm" className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <label htmlFor="pf-name" className={labelClass}>
            Tên sản phẩm
          </label>
          <input
            id="pf-name"
            name="name"
            type="text"
            required
            defaultValue={saved?.name ?? initial.name}
            onChange={handleNameChange}
            aria-invalid={err("name") ? true : undefined}
            aria-describedby={err("name") ? "name-error" : undefined}
            className={inputClass}
          />
          {fieldError("name")}
        </div>

        <div>
          <label htmlFor="pf-slug" className={labelClass}>
            Đường dẫn (slug)
          </label>
          <input
            id="pf-slug"
            name="slug"
            type="text"
            ref={slugRef}
            defaultValue={saved?.slug ?? initial.slug}
            onChange={(e) => {
              slugTouchedRef.current = true;
              setSlugValue(e.target.value);
            }}
            aria-invalid={err("slug") ? true : undefined}
            aria-describedby={err("slug") ? "slug-error" : undefined}
            className={inputClass}
          />
          {fieldError("slug")}
          {slugChanged ? (
            <p role="status" className="mt-1 text-sm font-medium text-danger">
              Đổi đường dẫn sẽ làm link cũ báo 404.
            </p>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pf-sku" className={labelClass}>
              SKU (tùy chọn)
            </label>
            <input
              id="pf-sku"
              name="sku"
              type="text"
              defaultValue={saved?.sku ?? initial.sku}
              aria-invalid={err("sku") ? true : undefined}
              aria-describedby={err("sku") ? "sku-error" : undefined}
              className={inputClass}
            />
            {fieldError("sku")}
          </div>
          <FilterSelectField
            id="pf-category"
            label="Danh mục"
            name="categoryId"
            options={categories.map((c) => ({
              value: String(c.id),
              label: c.parentId === null ? c.name : `↳ ${c.name}`,
            }))}
            defaultValue={saved?.categoryId ?? initial.categoryId}
          />
          {fieldError("categoryId")}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="pf-price" className={labelClass}>
              Giá (VND)
            </label>
            <input
              id="pf-price"
              name="price"
              type="number"
              min="1000"
              max="1000000000"
              step="1"
              required
              defaultValue={saved?.price ?? initial.price}
              aria-invalid={err("price") ? true : undefined}
              aria-describedby={err("price") ? "price-error" : undefined}
              className={inputClass}
            />
            {fieldError("price")}
          </div>
          <div>
            <label htmlFor="pf-sale" className={labelClass}>
              Giá khuyến mãi (VND, tùy chọn)
            </label>
            <input
              id="pf-sale"
              name="salePrice"
              type="number"
              min="1000"
              step="1"
              defaultValue={saved?.salePrice ?? initial.salePrice}
              aria-invalid={err("salePrice") ? true : undefined}
              aria-describedby={err("salePrice") ? "salePrice-error" : undefined}
              className={inputClass}
            />
            {fieldError("salePrice")}
          </div>
          <div>
            <label htmlFor="pf-sort" className={labelClass}>
              Thứ tự sắp xếp
            </label>
            <input
              id="pf-sort"
              name="sortOrder"
              type="number"
              min="0"
              max="9999"
              step="1"
              defaultValue={saved?.sortOrder ?? initial.sortOrder}
              aria-invalid={err("sortOrder") ? true : undefined}
              aria-describedby={err("sortOrder") ? "sortOrder-error" : undefined}
              className={inputClass}
            />
            {fieldError("sortOrder")}
          </div>
        </div>

        <div>
          <label htmlFor="pf-desc" className={labelClass}>
            Mô tả
          </label>
          <textarea
            id="pf-desc"
            name="description"
            rows={4}
            defaultValue={saved?.description ?? initial.description}
            aria-invalid={err("description") ? true : undefined}
            aria-describedby={err("description") ? "description-error" : undefined}
            className={`${inputClass} py-2`}
          />
          <p className="mt-1 text-xs text-slate-500">Tối đa 2.000 ký tự, văn bản thuần.</p>
          {fieldError("description")}
        </div>

        <div>
          <label htmlFor="pf-tags" className={labelClass}>
            Thẻ tag (cách nhau dấu phẩy, tối đa 10)
          </label>
          <input
            id="pf-tags"
            name="tags"
            type="text"
            defaultValue={saved?.tags ?? initial.tags}
            aria-invalid={err("tags") ? true : undefined}
            aria-describedby={err("tags") ? "tags-error" : undefined}
            className={inputClass}
            placeholder="sinh-nhat, khai-truong"
          />
          {fieldError("tags")}
        </div>

        <fieldset className="flex flex-wrap gap-x-6 gap-y-3">
          <legend className="sr-only">Trạng thái sản phẩm</legend>
          <StyledCheckbox name="isActive" defaultChecked={saved?.isActive ?? initial.isActive}>
            Đang bán (hiện trên shop)
          </StyledCheckbox>
          <StyledCheckbox name="inStock" defaultChecked={saved?.inStock ?? initial.inStock}>
            Còn hàng
          </StyledCheckbox>
          <StyledCheckbox
            name="isFastDelivery"
            defaultChecked={saved?.isFastDelivery ?? initial.isFastDelivery}
          >
            Giao nhanh
          </StyledCheckbox>
          <StyledCheckbox name="isFeatured" defaultChecked={saved?.isFeatured ?? initial.isFeatured}>
            Hiển thị trong mục Sản phẩm nổi bật ở trang chủ
          </StyledCheckbox>
        </fieldset>
      </section>

      <section aria-label="Ảnh sản phẩm" className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">Ảnh sản phẩm</h2>
        <p className="mt-1 text-sm text-slate-500">
          Ảnh đầu tiên là ảnh chính. Chỉ nhận JPEG, PNG, WebP; ảnh lớn
          tự thu nhỏ trong trình duyệt trước khi gửi (tối đa 4 MB/ảnh),
          tối đa {MAX_IMAGES_PER_PRODUCT} ảnh.
        </p>
        {images.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Chưa có ảnh nào.</p>
        ) : (
          <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
            {images.map((url, index) => (
              <li key={url} className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                <div className="relative aspect-square w-full overflow-hidden rounded bg-slate-100">
                  <Image src={thumbUrl(url)} alt={`Ảnh ${index + 1}`} width={300} height={300} unoptimized decoding="async" className="h-full w-full object-cover" />
                  {index === 0 ? (
                    <span className="absolute left-2 top-2 rounded bg-blue-600 px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
                      Ảnh chính
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 break-all text-xs text-slate-500">{url}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveImage(index, -1)}
                    aria-label={`Đưa ảnh ${index + 1} lên trước`}
                    className="flex min-h-11 flex-1 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-bold text-slate-900 disabled:opacity-40"
                  >
                    ↑ Lên
                  </button>
                  <button
                    type="button"
                    disabled={index === images.length - 1}
                    onClick={() => moveImage(index, 1)}
                    aria-label={`Đưa ảnh ${index + 1} xuống sau`}
                    className="flex min-h-11 flex-1 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-bold text-slate-900 disabled:opacity-40"
                  >
                    ↓ Xuống
                  </button>
                  {index !== 0 ? (
                    <button
                      type="button"
                      onClick={() => setAsMain(index)}
                      aria-label={`Đặt ảnh ${index + 1} làm ảnh chính`}
                      className="flex min-h-11 flex-1 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-bold text-slate-900"
                    >
                      Ảnh chính
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void handleRemoveImage(index, url)}
                    aria-label={`Gỡ ảnh ${index + 1} khỏi sản phẩm`}
                    className="flex min-h-11 flex-1 items-center justify-center rounded-lg border border-danger/40 bg-white text-sm font-bold text-danger"
                  >
                    Gỡ
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {images.map((url) => (
          <input key={url} type="hidden" name="images" value={url} />
        ))}
        <div className="mt-4">
          <label
            htmlFor="pf-upload"
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-blue-600 bg-white px-5 text-sm font-bold text-blue-600 transition-colors hover:bg-slate-100"
          >
            {uploading ? "Đang tải lên…" : "Tải ảnh lên"}
          </label>
          <input
            id="pf-upload"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={uploading || images.length >= MAX_IMAGES_PER_PRODUCT}
            onChange={handleUpload}
            className="sr-only"
          />
          <p className="mt-2 text-xs text-slate-500">
            Chọn được nhiều ảnh một lần. Gỡ ảnh khỏi sản phẩm sẽ xóa
            luôn file ảnh (cả bản thu nhỏ) trên máy chủ.
          </p>
          {uploads.length > 0 ? (
            <ul aria-label="Tiến độ tải ảnh" className="mt-3 space-y-2">
              {uploads.map((u) => (
                <li key={u.id} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                  <p className="break-all font-medium text-slate-900">
                    {u.name}
                    {u.status === "uploading" ? ` — Đang tải… ${u.progress}%` : null}
                    {u.status === "done" ? " — Đã tải lên" : null}
                    {u.note ? ` (${u.note})` : null}
                  </p>
                  {u.status === "uploading" ? (
                    <div
                      className="mt-1 h-2 overflow-hidden rounded bg-slate-200"
                      role="progressbar"
                      aria-valuenow={u.progress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Tiến độ tải ${u.name}`}
                    >
                      <div className="h-full bg-blue-600" style={{ width: `${u.progress}%` }} />
                    </div>
                  ) : null}
                  {u.status === "error" && u.error ? (
                    <p role="alert" className="mt-1 font-medium text-danger">
                      {u.error}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          {uploadError ? (
            <p role="alert" className="mt-2 text-sm font-medium text-danger">
              {uploadError}
            </p>
          ) : null}
          {fieldError("images")}
        </div>
      </section>

      {/* SEO riêng (Ngày 14 D1): phần gập, không bắt buộc. */}
      <SeoFieldsSection
        siteName={siteName}
        fallbackTitle={nameValue}
        fallbackDescription={saved?.description ?? initial.description}
        fallbackDescriptionNote="Để trống thì dùng mô tả sản phẩm (cắt 155 ký tự)."
        urlPath={urlPath}
        initialTitle={saved?.seoTitle ?? initial.seoTitle}
        initialDescription={saved?.seoDescription ?? initial.seoDescription}
        titleError={err("seoTitle")}
        descriptionError={err("seoDescription")}
      />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          className="flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-6 text-sm font-bold text-white transition-opacity hover:opacity-90"
        >
          {mode === "create" ? "Lưu sản phẩm" : "Lưu thay đổi"}
        </button>
        {onSuccess === "back" ? (
          <button
            type="button"
            onClick={() => router.back()}
            className="flex min-h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-5 text-sm font-bold text-slate-900 transition-colors hover:bg-slate-100"
          >
            Hủy
          </button>
        ) : (
          <Link
            href="/admin/products"
            className="flex min-h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-5 text-sm font-bold text-slate-900 transition-colors hover:bg-slate-100"
          >
            Hủy
          </Link>
        )}
      </div>
    </form>
      {/* Dự phòng không JS (Ngày 26 A2): form native gửi file gốc. */}
      <NoJsUploadForm kind="product" productId={productId} inputId="pf-upload-nojs" />
    </>
  );
}
