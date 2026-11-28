// Biểu mẫu tạo/sửa danh mục quản trị (25/11 — trang quản lý Danh mục).
// Kiểm tra ở MÁY CHỦ (Server Action): lỗi từng trường, giữ nguyên
// giá trị đã nhập (useActionState + defaultValue). Slug tự sinh từ
// tên khi chưa sửa tay; đổi slug ở chế độ sửa thì cảnh báo link cũ
// sẽ báo 404 (trang danh mục ngoài shop dùng slug trong URL).
//
// QUY TẮC ĐỨNG (25/11, theo Henry): mọi màn thêm/sửa trong hệ
// thống đều mở dạng POPUP, không mở trang riêng — form này được
// dùng cả trong popup (intercepting route @modal, onSuccess="back")
// lẫn trang trực tiếp (onSuccess="list"). Sau khi lưu thành công
// (state.ok) thì form tự điều hướng theo onSuccess: "back" quay lại
// trang trước (giữ nguyên bộ lọc trên URL, dùng trong popup), "list"
// về /admin/categories (dùng ở trang trực tiếp).

"use client";

import { useEffect, useRef, useState, useActionState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { slugifyName } from "@/lib/admin/product-validation";
import { MAX_UPLOAD_BYTES } from "@/lib/admin/upload-rules";
import SeoFieldsSection from "@/components/admin/SeoFieldsSection";
import {
  initialAdminCategoryState,
  type AdminCategoryState,
} from "@/lib/admin/category-form-state";

export type CategoryFormInitial = {
  name: string;
  slug: string;
  sortOrder: string;
  // Mô tả (Ngày 22 A6).
  description: string;
  seoTitle: string;
  seoDescription: string;
  // Cây cha–con một cấp (Ngày 21 B1): "" = cấp 1 (không cha).
  parentId: string;
  coverImage: string;
  isFeatured: boolean;
};

const inputClass =
  "mt-1 block w-full min-h-11 rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-900";
const labelClass = "block text-sm font-semibold text-slate-900";

export default function CategoryForm({
  mode,
  initial,
  action,
  originalSlug,
  siteName = "Hoa Tươi Demo",
  urlPath = "",
  fallbackDescription = "",
  onSuccess = "list",
  // Danh mục cấp 1 cho ô chọn "Danh mục cha" (Ngày 21 B1).
  parentOptions = [],
  // Id danh mục đang sửa (để loại chính nó khỏi ô chọn cha).
  currentId,
}: {
  mode: "create" | "edit";
  initial: CategoryFormInitial;
  action: (
    prevState: AdminCategoryState,
    formData: FormData,
  ) => Promise<AdminCategoryState>;
  originalSlug?: string;
  /** Tên shop cho xem trước SEO; trang gọi truyền tên thật từ Cài đặt. */
  siteName?: string;
  /** Đường dẫn trang để xem trước (rỗng khi tạo mới). */
  urlPath?: string;
  /** Mô tả danh mục hiện nay (để xem trước khi seoDescription trống). */
  fallbackDescription?: string;
  // Sau khi lưu thành công: "back" quay lại trang trước (popup),
  // "list" về /admin/categories (trang trực tiếp). Mặc định "list".
  onSuccess?: "back" | "list";
  parentOptions?: Array<{ id: number; name: string }>;
  currentId?: number;
}) {
  const router = useRouter();
  const [state, dispatch] = useActionState(action, initialAdminCategoryState);
  useEffect(() => {
    if (state.ok) {
      if (onSuccess === "back") router.back();
      else router.push("/admin/categories");
    }
  }, [state.ok, onSuccess, router]);
  const saved = state.values;
  const slugRef = useRef<HTMLInputElement | null>(null);
  const slugTouchedRef = useRef(false);
  const [slugValue, setSlugValue] = useState(saved?.slug ?? initial.slug);
  // Mô tả (Ngày 22 A6): đếm ký tự khi gõ (tối đa 300).
  const [descriptionValue, setDescriptionValue] = useState(
    saved?.description ?? initial.description,
  );
  // Tên hiện tại để xem trước SEO (theo dõi khi gõ — xem SeoFieldsSection).
  const [nameValue, setNameValue] = useState(saved?.name ?? initial.name);
  // Ảnh đại diện (Ngày 21 B1): URL đã tải lên qua /api/admin/upload
  // (mẫu ProductForm); lưu vào input ẩn "coverImage" để gửi kèm form.
  const [coverImage, setCoverImage] = useState(saved?.coverImage ?? initial.coverImage);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handleCoverUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploadError(null);
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError("File quá lớn (tối đa 2 MB/ảnh).");
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: form });
      const data: unknown = await res.json().catch(() => null);
      if (
        res.ok &&
        data &&
        typeof data === "object" &&
        (data as { ok?: unknown }).ok === true &&
        typeof (data as { url?: unknown }).url === "string"
      ) {
        setCoverImage((data as { url: string }).url);
      } else {
        const message =
          data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string"
            ? (data as { error: string }).error
            : "Không tải được ảnh, vui lòng thử lại.";
        setUploadError(message);
      }
    } catch {
      setUploadError("Không kết nối được máy chủ, vui lòng thử lại.");
    } finally {
      setUploading(false);
    }
  }

  const err = (field: keyof AdminCategoryState["fieldErrors"]) =>
    state.fieldErrors[field] ?? null;

  function fieldError(field: keyof AdminCategoryState["fieldErrors"]) {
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

  const slugChanged = mode === "edit" && originalSlug !== undefined && slugValue !== originalSlug;

  return (
    <form action={dispatch} className="space-y-5">
      {state.formError ? (
        <p role="alert" className="rounded-lg border border-danger/40 bg-danger/5 px-4 py-3 text-sm font-medium text-danger">
          {state.formError}
        </p>
      ) : null}

      <section aria-label="Thông tin danh mục" className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <label htmlFor="cf-name" className={labelClass}>
            Tên danh mục
          </label>
          <input
            id="cf-name"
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
          <label htmlFor="cf-slug" className={labelClass}>
            Đường dẫn (slug)
          </label>
          <input
            id="cf-slug"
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
              Đổi đường dẫn sẽ làm link cũ của trang danh mục báo 404.
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="cf-description" className={labelClass}>
            Mô tả
          </label>
          <textarea
            id="cf-description"
            name="description"
            rows={3}
            maxLength={300}
            value={descriptionValue}
            onChange={(e) => setDescriptionValue(e.target.value)}
            aria-invalid={err("description") ? true : undefined}
            aria-describedby={err("description") ? "description-error" : "cf-description-count"}
            className={inputClass}
            placeholder="Mô tả ngắn hiện dưới tiêu đề trang danh mục"
          />
          <p id="cf-description-count" className="mt-1 text-sm text-slate-500">
            {descriptionValue.length}/300 ký tự — để trống thì trang danh mục không hiện mô tả.
          </p>
          {fieldError("description")}
        </div>

        <div>
          <label htmlFor="cf-sort" className={labelClass}>
            Thứ tự sắp xếp
          </label>
          <input
            id="cf-sort"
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

        <div>
          <label htmlFor="cf-parent" className={labelClass}>
            Danh mục cha
          </label>
          <select
            id="cf-parent"
            name="parentId"
            defaultValue={saved?.parentId ?? initial.parentId}
            aria-invalid={err("parentId") ? true : undefined}
            aria-describedby={err("parentId") ? "parentId-error" : undefined}
            className={inputClass}
          >
            <option value="">— Không có (danh mục cấp 1) —</option>
            {parentOptions
              .filter((p) => p.id !== currentId)
              .map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.name}
                </option>
              ))}
          </select>
          {fieldError("parentId")}
          <p className="mt-1 text-sm text-slate-500">
            Chỉ danh mục cấp 1 mới được làm cha; danh mục đã có con thì
            không thể đặt làm con của danh mục khác.
          </p>
        </div>

        <div>
          <span className={labelClass}>Ảnh đại diện</span>
          <input type="hidden" name="coverImage" value={coverImage} />
          {coverImage ? (
            <div className="mt-2 flex items-center gap-3">
              <span className="block h-20 w-20 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                <Image
                  src={coverImage}
                  alt="Ảnh đại diện danh mục"
                  width={80}
                  height={80}
                  unoptimized
                  className="h-full w-full object-cover"
                />
              </span>
              <button
                type="button"
                onClick={() => setCoverImage("")}
                className="flex min-h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-bold text-slate-900 transition-colors hover:bg-slate-100"
              >
                Gỡ ảnh
              </button>
            </div>
          ) : (
            <p className="mt-1 text-sm text-slate-500">Chưa có ảnh đại diện.</p>
          )}
          <label
            htmlFor="cf-cover-upload"
            className="mt-2 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-bold text-slate-900 transition-colors hover:bg-slate-100"
          >
            {uploading ? "Đang tải lên…" : "Tải ảnh lên"}
          </label>
          <input
            id="cf-cover-upload"
            type="file"
            accept="image/*"
            onChange={handleCoverUpload}
            disabled={uploading}
            className="sr-only"
          />
          {uploadError ? (
            <p role="alert" className="mt-1 text-sm font-medium text-danger">
              {uploadError}
            </p>
          ) : null}
          {fieldError("coverImage")}
        </div>

        <div>
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-900">
            <input
              type="checkbox"
              name="isFeatured"
              defaultChecked={
                (saved?.isFeatured ?? (initial.isFeatured ? "on" : "false")) === "on"
              }
              className="h-5 w-5 accent-blue-600"
            />
            Nổi bật (hiện ở khối danh mục nổi bật trên trang chủ)
          </label>
          {fieldError("isFeatured")}
        </div>
      </section>

      {/* SEO riêng (Ngày 14 D1): phần gập, không bắt buộc. */}
      <SeoFieldsSection
        siteName={siteName}
        fallbackTitle={nameValue}
        fallbackDescription={fallbackDescription}
        fallbackDescriptionNote="Để trống thì dùng mô tả mặc định của danh mục."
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
          {mode === "create" ? "Lưu danh mục" : "Lưu thay đổi"}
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
            href="/admin/categories"
            className="flex min-h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-5 text-sm font-bold text-slate-900 transition-colors hover:bg-slate-100"
          >
            Hủy
          </Link>
        )}
      </div>
    </form>
  );
}
