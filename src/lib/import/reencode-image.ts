// Mã hóa lại ảnh nhập sang WebP (Ngày 21 A3e).
//
// Ngày 26 A4: chỉ còn là wrapper tương thích trên mô-đun chung
// (lib/image-pipeline) — cùng quy tắc: xoay EXIF, bỏ metadata,
// WebP q82, cạnh dài ≤1600. Trả Buffer WebP (bản hiển thị), hoặc
// null khi ảnh không mã hóa được (caller coi là lỗi ảnh — SP vẫn
// tạo được nhưng thiếu ảnh đó, như mọi lỗi ảnh khác; không lưu ảnh
// gốc chưa mã hóa).
import { processImage } from "@/lib/image-pipeline";

/** Chiều dài nhất tối đa của ảnh nhập sau mã hóa lại (px). */
export const IMPORT_IMAGE_MAX_DIMENSION = 1600;

export async function reencodeImportImage(buf: Buffer): Promise<Buffer | null> {
  try {
    const processed = await processImage("product", buf);
    return processed.display.buffer;
  } catch {
    return null;
  }
}
