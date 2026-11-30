import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { UPLOAD_NAME_RE, type ImageType } from "./upload-rules";

// Tải ảnh lên (Ngày 7 §4) — PHẦN MÁY CHỦ (đọc/ghi đĩa). Quy tắc
// thuần (magic bytes, giới hạn) nằm ở ./upload-rules.ts.
// KHÔNG dùng sharp (chưa có trong bản build — không thêm phụ thuộc):
// lưu nguyên file đã kiểm magic bytes. Xem "Khác đặc tả" báo cáo Ngày 7.

export {
  UPLOAD_NAME_RE,
  checkUploadContentLength,
  contentTypeForImage,
  detectImageType,
  imageDimensions,
} from "./upload-rules";
export type { ImageType } from "./upload-rules";
export {
  MAX_CLIENT_UPLOAD_BYTES,
  MAX_IMAGES_PER_PRODUCT,
  MAX_IMAGE_DIMENSION,
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_CONTENT_LENGTH,
} from "./upload-rules";

// Thư mục lưu ảnh (Ngày 11 B1 — quyết định của Henry 26/11: lưu
// trên ĐĨA trong source, thư mục public/uploads): env UPLOAD_DIR,
// mặc định ./public/uploads (tự tạo). Đường dẫn tương đối tính từ
// thư mục làm việc của tiến trình. (Ngày 7 dùng ./data/uploads;
// đã chuyển sang public/uploads để ảnh nằm cùng source — file cũ
// duy nhất trong data/uploads đã dời sang đây.)
export function getUploadDir(): string {
  const dir = (process.env.UPLOAD_DIR ?? "./public/uploads").trim() || "./public/uploads";
  return path.isAbsolute(dir) ? dir : path.resolve(process.cwd(), dir);
}

// Tên file do máy chủ sinh: 12 ký tự đầu của sha256 nội dung + đuôi
// theo magic bytes (không dùng tên khách → không path traversal).
// Nội dung trùng thì dùng lại file cũ.
export function uploadFileName(buf: Buffer, ext: ImageType): string {
  const hash = createHash("sha256").update(buf).digest("hex");
  return `${hash.slice(0, 12)}.${ext}`;
}

export async function saveUpload(
  buf: Buffer,
  ext: ImageType,
  // Tên file cho trước (Ngày 26 A1: <hash>-d.webp / <hash>-t.webp
  // do pipeline sinh — phải khớp UPLOAD_NAME_RE); không truyền thì
  // sinh từ băm nội dung như cũ.
  fileName?: string,
): Promise<string> {
  const dir = getUploadDir();
  await mkdir(dir, { recursive: true });
  const name = fileName ?? uploadFileName(buf, ext);
  if (!UPLOAD_NAME_RE.test(name)) {
    throw new Error(`saveUpload: tên file không hợp lệ: ${name}`);
  }
  const dest = path.join(dir, name);
  try {
    await stat(dest);
    // File đã có (nội dung trùng) → dùng lại, không ghi đè.
  } catch {
    await writeFile(dest, buf);
  }
  return `/uploads/${name}`;
}

export async function readUpload(name: string): Promise<Buffer | null> {
  if (!UPLOAD_NAME_RE.test(name)) return null;
  try {
    return await readFile(path.join(getUploadDir(), name));
  } catch {
    return null;
  }
}

// Liệt kê file trong thư mục upload (dùng cho scripts/prune-uploads).
export async function listUploadFiles(): Promise<string[]> {
  try {
    const entries = await readdir(getUploadDir());
    return entries.filter((e) => UPLOAD_NAME_RE.test(e));
  } catch {
    return [];
  }
}
