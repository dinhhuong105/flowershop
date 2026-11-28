// Mã hóa lại ảnh nhập sang WebP (Ngày 21 A3e).
//
// Mọi ảnh nhập (feed/URL) đều được mã hóa lại trước khi lưu:
//   - Định dạng đích luôn WebP (dù nguồn là JPEG/PNG/AVIF).
//   - Chiều dài nhất tối đa 1600 px (ảnh lớn hơn được thu nhỏ,
//     giữ tỉ lệ; ảnh nhỏ hơn giữ nguyên — withoutEnlargement).
//   - Bỏ metadata: sharp mặc định KHÔNG giữ EXIF/IPTC/XMP (chỉ
//     giữ khi gọi .withMetadata(), ở đây không gọi); .rotate()
//     áp dụng hướng EXIF vào ảnh rồi bỏ EXIF để ảnh không bị xoay
//     sai sau khi mất metadata.
//   - Chất lượng WebP 85 (cân bằng dung lượng/chất lượng cho ảnh
//     sản phẩm).
//
// Trả Buffer WebP, hoặc null khi ảnh không mã hóa được (caller coi
// là lỗi ảnh — SP vẫn tạo được nhưng thiếu ảnh đó, như mọi lỗi ảnh
// khác; không lưu ảnh gốc chưa mã hóa).
import sharp from "sharp";

/** Chiều dài nhất tối đa của ảnh nhập sau mã hóa lại (px). */
export const IMPORT_IMAGE_MAX_DIMENSION = 1600;

export async function reencodeImportImage(buf: Buffer): Promise<Buffer | null> {
  try {
    return await sharp(buf)
      .rotate()
      .resize({
        width: IMPORT_IMAGE_MAX_DIMENSION,
        height: IMPORT_IMAGE_MAX_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    return null;
  }
}
