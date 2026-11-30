// Thu nhỏ ảnh ngay trong trình duyệt (Ngày 26 A2) — chạy ở
// client, không import node:*.
//
// Quy tắc: file > 1,5 MB hoặc cạnh dài > 2200 px thì vẽ lại trên
// canvas (cạnh dài ≤ 2000 px, JPEG/WebP chất lượng ~0,85, giữ
// hướng đúng qua createImageBitmap imageOrientation). Hiển thị
// "2,4 MB → 310 KB" sau khi thu nhỏ. Trình duyệt nhận tối đa
// 20 MB; khi không có JS hoặc thu nhỏ lỗi thì gửi file gốc nếu
// ≤ 4 MB, lớn hơn báo lỗi đúng câu đặc tả.
import {
  CLIENT_DOWNSCALE_BYTES,
  CLIENT_DOWNSCALE_DIMENSION,
  CLIENT_DOWNSCALE_MAX_EDGE,
  MAX_CLIENT_UPLOAD_BYTES,
  MAX_UPLOAD_BYTES,
} from "@/lib/admin/upload-rules";

export const NO_JS_TOO_LARGE_MESSAGE =
  "Ảnh quá lớn; hãy bật JavaScript hoặc chọn ảnh nhỏ hơn 4 MB";

/** Định dạng dung lượng kiểu Việt: 2,4 MB / 310 KB / 512 B. */
export function formatBytesVi(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toLocaleString("vi-VN", { maximumFractionDigits: 0 })} KB`;
  }
  return `${(bytes / (1024 * 1024)).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} MB`;
}

/** Cạnh dài sau khi thu nhỏ (giữ tỉ lệ, không phóng to). */
export function downscaledDimensions(
  width: number,
  height: number,
  maxEdge: number = CLIENT_DOWNSCALE_MAX_EDGE,
): { width: number; height: number } {
  const long = Math.max(width, height);
  if (long <= maxEdge) return { width, height };
  const scale = maxEdge / long;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** Có cần thu nhỏ không (theo kích thước file hoặc kích thước
 *  điểm ảnh đã đọc được). */
export function needsDownscale(
  fileSize: number,
  width: number | null,
  height: number | null,
): boolean {
  if (fileSize > CLIENT_DOWNSCALE_BYTES) return true;
  if (width !== null && height !== null) {
    return Math.max(width, height) > CLIENT_DOWNSCALE_DIMENSION;
  }
  return false;
}

export type PreparedUploadFile = {
  /** Blob sẽ gửi (file gốc hoặc bản đã thu nhỏ). */
  blob: Blob;
  /** Tên file gửi kèm (giữ tên gốc; máy chủ không dùng tên này). */
  name: string;
  /** true khi đã thu nhỏ trên canvas. */
  resized: boolean;
  /** "2,4 MB → 310 KB" khi đã thu nhỏ, null khi gửi gốc. */
  note: string | null;
};

function outputMime(sourceType: string): { mime: string; ext: string } {
  // PNG có thể có alpha → WebP giữ alpha; JPEG → JPEG; WebP giữ WebP.
  if (sourceType === "image/png") return { mime: "image/webp", ext: "webp" };
  if (sourceType === "image/webp") return { mime: "image/webp", ext: "webp" };
  return { mime: "image/jpeg", ext: "jpg" };
}

function replaceExt(name: string, ext: string): string {
  const base = name.replace(/\.[^.]*$/, "");
  return `${base || "anh"}.${ext}`;
}

/**
 * Chuẩn bị file để gửi: thu nhỏ trên canvas khi cần. Lỗi thu nhỏ
 * (trình duyệt cũ, ảnh hỏng) → trả file gốc nếu ≤ 4 MB, ngược lại
 * ném lỗi đúng câu đặc tả để form hiện cho người dùng.
 */
export async function prepareUploadFile(file: File): Promise<PreparedUploadFile> {
  if (file.size > MAX_CLIENT_UPLOAD_BYTES) {
    throw new Error("Ảnh quá lớn (tối đa 20 MB).");
  }
  let bitmap: ImageBitmap | null = null;
  try {
    // imageOrientation: "from-image" giữ hướng EXIF khi vẽ.
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    bitmap = null;
  }
  if (bitmap === null) {
    if (file.size <= MAX_UPLOAD_BYTES) {
      return { blob: file, name: file.name, resized: false, note: null };
    }
    throw new Error(NO_JS_TOO_LARGE_MESSAGE);
  }
  try {
    const { width, height } = bitmap;
    if (!needsDownscale(file.size, width, height)) {
      return { blob: file, name: file.name, resized: false, note: null };
    }
    const target = downscaledDimensions(width, height);
    const canvas = document.createElement("canvas");
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      if (file.size <= MAX_UPLOAD_BYTES) {
        return { blob: file, name: file.name, resized: false, note: null };
      }
      throw new Error(NO_JS_TOO_LARGE_MESSAGE);
    }
    ctx.drawImage(bitmap, 0, 0, target.width, target.height);
    const { mime, ext } = outputMime(file.type);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, mime, 0.85),
    );
    if (!blob) {
      if (file.size <= MAX_UPLOAD_BYTES) {
        return { blob: file, name: file.name, resized: false, note: null };
      }
      throw new Error(NO_JS_TOO_LARGE_MESSAGE);
    }
    return {
      blob,
      name: replaceExt(file.name, ext),
      resized: true,
      note: `${formatBytesVi(file.size)} → ${formatBytesVi(blob.size)}`,
    };
  } finally {
    bitmap.close();
  }
}
