// Mô-đun xử lý ảnh phía máy chủ (Ngày 26 A1) — ĐIỂM DUY NHẤT mã
// hóa lại ảnh tải lên / nhập từ ngoài.
//
// Luồng: nhận dạng theo magic bytes (không tin Content-Type hay
// đuôi file) → kiểm điểm ảnh/kích thước (chống bom giải nén) →
// sharp rotate() theo EXIF rồi bỏ TOÀN BỘ metadata (EXIF/GPS/ICC)
// → mã hóa lại theo kind → tên file theo băm sha256 của BẢN ĐẦU
// RA (bản hiển thị; bản thu nhỏ dùng chung hash đó để thumbUrl()
// đổi -d.webp → -t.webp một cách tất định).
//
// Đầu ra theo kind:
// - product/category/article: WebP q82, cạnh dài ≤1600 (-d) +
//   WebP cạnh dài ≤480 (-t).
// - logo: một bản WebP (giữ alpha), cạnh dài ≤600.
// - og: một bản JPEG q85, cạnh dài ≤1200.
// - favicon: một bản PNG (dự phòng WebP khi PNG vượt 256 KB),
//   ≤256 KB.
//
// Giới hạn: limitInputPixels 40 triệu, failOn "error", hủy nếu quá
// 8 s. Chỉ nhận JPEG/PNG/WebP; từ chối GIF (kể cả động), SVG,
// AVIF/HEIC/TIFF, tệp hỏng/cắt cụt, 0 byte, polyglot (ảnh chứa
// HTML/script/PHP).
import { createHash } from "node:crypto";
import sharp, { type Metadata, type OutputInfo, type Sharp } from "sharp";
import { imageDimensions } from "./admin/upload-rules";

export type ImageKind = "product" | "category" | "article" | "logo" | "og" | "favicon";

/** Điểm ảnh tối đa của ảnh đầu vào (chống bom giải nén). */
export const IMAGE_MAX_INPUT_PIXELS = 40_000_000;
/** Mỗi chiều tối đa (Ngày 17 S5 giữ 6000 px). */
export const IMAGE_MAX_DIMENSION = 6000;
/** Ngân sách thời gian xử lý một ảnh (ms). */
export const IMAGE_PIPELINE_TIMEOUT_MS = 8000;
/** Kích thước đầu vào tối đa theo kind (byte) — route kiểm sớm
 *  bằng cùng các số này; pipeline kiểm lại để không tin caller. */
export const IMAGE_INPUT_MAX_BYTES: Record<ImageKind, number> = {
  product: 4 * 1024 * 1024,
  category: 4 * 1024 * 1024,
  article: 4 * 1024 * 1024,
  logo: 1 * 1024 * 1024,
  og: 1 * 1024 * 1024,
  favicon: 256 * 1024,
};
export const IMAGE_DISPLAY_MAX_EDGE = 1600;
export const IMAGE_THUMB_MAX_EDGE = 480;
export const IMAGE_DISPLAY_QUALITY = 82;
export const IMAGE_LOGO_MAX_EDGE = 600;
export const IMAGE_OG_MAX_EDGE = 1200;
export const IMAGE_OG_QUALITY = 85;
export const IMAGE_FAVICON_MAX_BYTES = 256 * 1024;

export type ImagePipelineErrorCode =
  | "empty"
  | "too-large"
  | "unsupported"
  | "animated"
  | "too-many-pixels"
  | "too-large-dimension"
  | "unreadable"
  | "timeout";

export class ImagePipelineError extends Error {
  readonly code: ImagePipelineErrorCode;
  constructor(code: ImagePipelineErrorCode, message: string) {
    super(message);
    this.name = "ImagePipelineError";
    this.code = code;
  }
}

export type ProcessedVariant = {
  /** Buffer đã mã hóa lại. */
  buffer: Buffer;
  /** Đuôi file (webp/jpg/png). */
  ext: "webp" | "jpg" | "png";
  /** Tên file do máy chủ sinh (<hash>-d.webp, <hash>-t.webp, ...). */
  fileName: string;
  width: number;
  height: number;
};

export type ProcessedImage = {
  kind: ImageKind;
  /** Định dạng nguồn theo magic bytes. */
  sourceType: "jpg" | "png" | "webp";
  display: ProcessedVariant;
  /** Chỉ có ở product/category/article. */
  thumb: ProcessedVariant | null;
};

function contentHash(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex").slice(0, 12);
}

// Nhận dạng theo magic bytes. Trả null khi không phải
// JPEG/PNG/WebP; phân biệt các loại bị từ chối để báo lỗi rõ.
function classifyBytes(buf: Buffer): "jpg" | "png" | "webp" | "unsupported" | "empty" {
  if (buf.length === 0) return "empty";
  // GIF (GIF87a/GIF89a) — kể cả 1 khung cũng từ chối theo A1.
  if (buf.length >= 6 && buf.subarray(0, 6).toString("ascii").startsWith("GIF8")) {
    return "unsupported";
  }
  // SVG / HTML / script / PHP ở đầu file (file text đội lốt ảnh).
  const head = buf.subarray(0, Math.min(buf.length, 512)).toString("latin1").toLowerCase();
  if (
    head.includes("<svg") ||
    head.includes("<html") ||
    head.includes("<script") ||
    head.includes("<?php") ||
    head.trimStart().startsWith("<")
  ) {
    return "unsupported";
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "png";
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }
  // AVIF/HEIC (ftyp), TIFF (II*\0 / MM\0*): nhận ra để từ chối rõ.
  if (
    buf.length >= 12 &&
    buf.subarray(4, 8).toString("ascii") === "ftyp"
  ) {
    return "unsupported";
  }
  if (
    buf.length >= 4 &&
    ((buf[0] === 0x49 && buf[1] === 0x49 && buf[2] === 0x2a && buf[3] === 0x00) ||
      (buf[0] === 0x4d && buf[1] === 0x4d && buf[2] === 0x00 && buf[3] === 0x2a))
  ) {
    return "unsupported";
  }
  return "unsupported";
}

// Quét polyglot: ảnh hợp lệ nhưng chứa đoạn HTML/script/PHP
// (kẻ tấn công nối thêm sau dữ liệu ảnh). Quét toàn bộ buffer
// dưới dạng latin1 — chuỗi ASCII nguy hiểm không thể ẩn trong
// dữ liệu nén của JPEG/PNG/WebP hợp lệ một cách tình cờ.
function isPolyglot(buf: Buffer): boolean {
  const text = buf.toString("latin1").toLowerCase();
  return (
    text.includes("<script") ||
    text.includes("<html") ||
    text.includes("<?php") ||
    text.includes("<svg") ||
    text.includes("javascript:")
  );
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(
      () => reject(new ImagePipelineError("timeout", "Xử lý ảnh quá lâu (quá 8 giây).")),
      ms,
    );
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
}

function sharpInput(buf: Buffer): Sharp {
  return sharp(buf, { limitInputPixels: IMAGE_MAX_INPUT_PIXELS, failOn: "error" });
}

async function encodeDisplay(
  buf: Buffer,
  kind: ImageKind,
): Promise<{ buffer: Buffer; ext: "webp" | "jpg" | "png"; width: number; height: number }> {
  if (kind === "og") {
    const out = await sharpInput(buf)
      .rotate()
      .resize({
        width: IMAGE_OG_MAX_EDGE,
        height: IMAGE_OG_MAX_EDGE,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: IMAGE_OG_QUALITY })
      .toBuffer({ resolveWithObject: true }) as { data: Buffer; info: OutputInfo };
    return { buffer: out.data, ext: "jpg", width: out.info.width, height: out.info.height };
  }
  if (kind === "favicon") {
    // PNG trước (favicon thường là PNG); nếu vượt 256 KB thì
    // chuyển WebP, rồi thu nhỏ dần — xem processImage.
    const out = (await sharpInput(buf)
      .rotate()
      .png()
      .toBuffer({ resolveWithObject: true })) as { data: Buffer; info: OutputInfo };
    return { buffer: out.data, ext: "png", width: out.info.width, height: out.info.height };
  }
  const maxEdge = kind === "logo" ? IMAGE_LOGO_MAX_EDGE : IMAGE_DISPLAY_MAX_EDGE;
  const out = (await sharpInput(buf)
    .rotate()
    .resize({ width: maxEdge, height: maxEdge, fit: "inside", withoutEnlargement: true })
    .webp({ quality: IMAGE_DISPLAY_QUALITY })
    .toBuffer({ resolveWithObject: true })) as { data: Buffer; info: OutputInfo };
  return { buffer: out.data, ext: "webp", width: out.info.width, height: out.info.height };
}

export async function processImage(kind: ImageKind, input: Buffer): Promise<ProcessedImage> {
  if (!Buffer.isBuffer(input) || input.length === 0) {
    throw new ImagePipelineError("empty", "File rỗng.");
  }
  if (input.length > IMAGE_INPUT_MAX_BYTES[kind]) {
    throw new ImagePipelineError(
      "too-large",
      `File quá lớn (tối đa ${Math.round(IMAGE_INPUT_MAX_BYTES[kind] / 1024 / 1024)} MB/ảnh).`,
    );
  }
  const classified = classifyBytes(input);
  if (classified === "empty") {
    throw new ImagePipelineError("empty", "File rỗng.");
  }
  if (classified === "unsupported") {
    throw new ImagePipelineError(
      "unsupported",
      "Chỉ nhận ảnh JPEG, PNG hoặc WebP.",
    );
  }
  if (isPolyglot(input)) {
    throw new ImagePipelineError(
      "unsupported",
      "Chỉ nhận ảnh JPEG, PNG hoặc WebP.",
    );
  }
  const sourceType = classified;

  // Đọc kích thước từ header trước (không giải mã): bom điểm ảnh
  // và ảnh quá khổ bị từ chối ngay cả khi file chỉ có header
  // (sharp metadata() ném lỗi chung cho file thiếu dữ liệu pixel).
  const headerDims = imageDimensions(input);
  if (headerDims) {
    // Kiểm tổng điểm ảnh TRƯỚC từng chiều: ảnh 12000×12000 vi
    // phạm cả hai giới hạn, mã lỗi phải là bom điểm ảnh.
    if (headerDims.width * headerDims.height > IMAGE_MAX_INPUT_PIXELS) {
      throw new ImagePipelineError(
        "too-many-pixels",
        "Ảnh có quá nhiều điểm ảnh (tối đa 40 triệu điểm ảnh).",
      );
    }
    if (headerDims.width > IMAGE_MAX_DIMENSION || headerDims.height > IMAGE_MAX_DIMENSION) {
      throw new ImagePipelineError(
        "too-large-dimension",
        "Ảnh quá lớn (tối đa 6000×6000 điểm ảnh).",
      );
    }
  }

  // Đọc metadata trước khi giải mã toàn bộ: kích thước điểm ảnh
  // và số khung (ảnh động). Metadata lỗi (cắt cụt/hỏng) → từ chối.
  let meta: Metadata;
  try {
    meta = await withTimeout(
      sharpInput(input).metadata(),
      IMAGE_PIPELINE_TIMEOUT_MS,
    );
  } catch (error) {
    if (error instanceof ImagePipelineError) throw error;
    throw new ImagePipelineError("unreadable", "Không đọc được ảnh (file có thể đã hỏng).");
  }
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  if (width <= 0 || height <= 0) {
    throw new ImagePipelineError("unreadable", "Không đọc được kích thước ảnh.");
  }
  if (width * height > IMAGE_MAX_INPUT_PIXELS) {
    throw new ImagePipelineError(
      "too-many-pixels",
      "Ảnh có quá nhiều điểm ảnh (tối đa 40 triệu điểm ảnh).",
    );
  }
  if (width > IMAGE_MAX_DIMENSION || height > IMAGE_MAX_DIMENSION) {
    throw new ImagePipelineError(
      "too-large-dimension",
      "Ảnh quá lớn (tối đa 6000×6000 điểm ảnh).",
    );
  }
  if ((meta.pages ?? 1) > 1) {
    throw new ImagePipelineError("animated", "Không nhận ảnh động.");
  }

  let display: { buffer: Buffer; ext: "webp" | "jpg" | "png"; width: number; height: number };
  try {
    display = await withTimeout(encodeDisplay(input, kind), IMAGE_PIPELINE_TIMEOUT_MS);
  } catch (error) {
    if (error instanceof ImagePipelineError) throw error;
    throw new ImagePipelineError("unreadable", "Không mã hóa lại được ảnh.");
  }

  // Favicon: bắt buộc ≤256 KB — PNG vượt thì thử WebP, rồi thu
  // nhỏ dần tới 64 px; vẫn vượt thì từ chối.
  if (kind === "favicon" && display.buffer.length > IMAGE_FAVICON_MAX_BYTES) {
    let done = false;
    try {
      const webp = (await withTimeout(
        sharpInput(input)
          .rotate()
          .webp({ quality: 85 })
          .toBuffer({ resolveWithObject: true }),
        IMAGE_PIPELINE_TIMEOUT_MS,
      )) as { data: Buffer; info: OutputInfo };
      if (webp.data.length <= IMAGE_FAVICON_MAX_BYTES) {
        display = { buffer: webp.data, ext: "webp", width: webp.info.width, height: webp.info.height };
        done = true;
      }
    } catch {
      // Rơi xuống bước thu nhỏ.
    }
    if (!done) {
      for (const edge of [256, 128, 64]) {
        try {
          const small = (await withTimeout(
            sharpInput(input)
              .rotate()
              .resize({ width: edge, height: edge, fit: "inside", withoutEnlargement: true })
              .webp({ quality: 80 })
              .toBuffer({ resolveWithObject: true }),
            IMAGE_PIPELINE_TIMEOUT_MS,
          )) as { data: Buffer; info: OutputInfo };
          if (small.data.length <= IMAGE_FAVICON_MAX_BYTES) {
            display = { buffer: small.data, ext: "webp", width: small.info.width, height: small.info.height };
            done = true;
            break;
          }
        } catch {
          break;
        }
      }
    }
    if (!done) {
      throw new ImagePipelineError("too-large", "File quá lớn (tối đa 256 KB).");
    }
  }

  const hash = contentHash(display.buffer);
  const displayVariant: ProcessedVariant = {
    buffer: display.buffer,
    ext: display.ext,
    fileName:
      kind === "product" || kind === "category" || kind === "article"
        ? `${hash}-d.webp`
        : `${hash}.${display.ext}`,
    width: display.width,
    height: display.height,
  };

  let thumb: ProcessedVariant | null = null;
  if (kind === "product" || kind === "category" || kind === "article") {
    try {
      const t = (await withTimeout(
        sharpInput(input)
          .rotate()
          .resize({
            width: IMAGE_THUMB_MAX_EDGE,
            height: IMAGE_THUMB_MAX_EDGE,
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp({ quality: IMAGE_DISPLAY_QUALITY })
          .toBuffer({ resolveWithObject: true }),
        IMAGE_PIPELINE_TIMEOUT_MS,
      )) as { data: Buffer; info: OutputInfo };
      thumb = {
        buffer: t.data,
        ext: "webp",
        fileName: `${hash}-t.webp`,
        width: t.info.width,
        height: t.info.height,
      };
    } catch (error) {
      if (error instanceof ImagePipelineError) throw error;
      throw new ImagePipelineError("unreadable", "Không mã hóa lại được ảnh.");
    }
  }

  return { kind, sourceType, display: displayVariant, thumb };
}

/** Thông báo tiếng Việt cho người dùng theo mã lỗi pipeline. */
export function imagePipelineErrorMessage(error: unknown): string {
  if (error instanceof ImagePipelineError) return error.message;
  return "Không xử lý được ảnh, vui lòng thử lại.";
}

export { thumbUrl, displayUrl } from "./image-urls";
