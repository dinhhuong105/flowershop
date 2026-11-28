// Test mã hóa lại ảnh nhập sang WebP (Ngày 21 A3e).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { reencodeImportImage, IMPORT_IMAGE_MAX_DIMENSION } from "./reencode-image";

function isWebp(buf: Buffer): boolean {
  return (
    buf.length > 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  );
}

describe("reencodeImportImage (Ngày 21 A3e)", () => {
  it("PNG nhỏ → WebP, giữ nguyên kích thước (không phóng to)", async () => {
    const png = await sharp({
      create: { width: 100, height: 80, channels: 3, background: { r: 10, g: 20, b: 30 } },
    })
      .png()
      .toBuffer();
    const out = await reencodeImportImage(png);
    assert.ok(out !== null);
    assert.ok(isWebp(out), "đầu ra phải là WebP (RIFF....WEBP)");
    const meta = await sharp(out).metadata();
    assert.equal(meta.format, "webp");
    assert.equal(meta.width, 100);
    assert.equal(meta.height, 80);
  });

  it("ảnh lớn 2000×1200 → thu về tối đa 1600 px, giữ tỉ lệ", async () => {
    const big = await sharp({
      create: { width: 2000, height: 1200, channels: 3, background: { r: 200, g: 100, b: 50 } },
    })
      .jpeg()
      .toBuffer();
    const out = await reencodeImportImage(big);
    assert.ok(out !== null);
    assert.ok(isWebp(out));
    const meta = await sharp(out).metadata();
    assert.equal(meta.format, "webp");
    assert.ok((meta.width ?? 0) <= IMPORT_IMAGE_MAX_DIMENSION);
    assert.ok((meta.height ?? 0) <= IMPORT_IMAGE_MAX_DIMENSION);
    assert.equal(meta.width, 1600);
    assert.equal(meta.height, 960);
  });

  it("bỏ metadata EXIF (ảnh JPEG có EXIF → WebP không còn EXIF)", async () => {
    const withExif = await sharp({
      create: { width: 50, height: 50, channels: 3, background: { r: 0, g: 255, b: 0 } },
    })
      .jpeg()
      .withMetadata({ exif: { IFD0: { Make: "TestCam" } } })
      .toBuffer();
    const before = await sharp(withExif).metadata();
    assert.ok(before.exif, "ảnh nguồn phải có EXIF để test có ý nghĩa");
    const out = await reencodeImportImage(withExif);
    assert.ok(out !== null);
    const after = await sharp(out).metadata();
    assert.equal(after.exif, undefined, "WebP đầu ra không còn EXIF");
  });

  it("dữ liệu hỏng → null (caller coi là lỗi ảnh, không lưu ảnh gốc)", async () => {
    const out = await reencodeImportImage(Buffer.from("không phải ảnh"));
    assert.equal(out, null);
    const empty = await reencodeImportImage(Buffer.alloc(0));
    assert.equal(empty, null);
  });
});
