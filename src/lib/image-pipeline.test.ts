// Test thuần — mô-đun xử lý ảnh (Ngày 26 A1/A5).
// Ảnh sinh bằng sharp, không dùng ảnh thật của bên thứ ba.
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import {
  IMAGE_PIPELINE_TIMEOUT_MS,
  ImagePipelineError,
  processImage,
} from "./image-pipeline";
import { thumbUrl, displayUrl } from "./image-urls";
import { deleteImage, saveImageVariants } from "./storage";
import { getUploadDir } from "./admin/uploads";

function isWebp(buf: Buffer): boolean {
  return (
    buf.length > 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  );
}

async function phoneJpeg(
  width = 6000,
  height = 4000,
): Promise<Buffer> {
  // Ảnh điện thoại: 6000×4000, EXIF xoay 6 + thẻ GPS + hãng máy.
  return sharp({
    create: { width, height, channels: 3, background: { r: 200, g: 60, b: 80 } },
  })
    .jpeg({ quality: 90 })
    .withMetadata({
      orientation: 6,
      // GPS không có trong kiểu Exif của sharp — ép kiểu; runtime
      // sharp vẫn ghi thẻ GPS (đã kiểm bằng probe tay).
      exif: {
        IFD0: { Make: "PhoneX" },
        GPS: {
          GPSLatitudeRef: "N",
          GPSLatitude: "10/1,30/1,0/1",
          GPSLongitudeRef: "E",
          GPSLongitude: "106/1,40/1,0/1",
        },
      } as never,
    })
    .toBuffer();
}

describe("thumbUrl / displayUrl (quy ước -d/-t)", () => {
  it("-d.webp → -t.webp (tương đối và tuyệt đối), giữ query", () => {
    assert.equal(thumbUrl("/uploads/abcdef012345-d.webp"), "/uploads/abcdef012345-t.webp");
    assert.equal(
      thumbUrl("https://shop.test/uploads/abcdef012345-d.webp?v=1"),
      "https://shop.test/uploads/abcdef012345-t.webp?v=1",
    );
    assert.equal(displayUrl("/uploads/abcdef012345-t.webp"), "/uploads/abcdef012345-d.webp");
  });
  it("ảnh cũ không theo quy ước → nguyên URL", () => {
    assert.equal(thumbUrl("/images/placeholder.svg"), "/images/placeholder.svg");
    assert.equal(thumbUrl("/uploads/abcdef012345.jpg"), "/uploads/abcdef012345.jpg");
    assert.equal(thumbUrl("/uploads/abcdef012345-t.webp"), "/uploads/abcdef012345-t.webp");
    assert.equal(thumbUrl(""), "");
    assert.equal(displayUrl("/uploads/abcdef012345-d.webp"), "/uploads/abcdef012345-d.webp");
  });
});

describe("processImage product (Ngày 26 A1)", () => {
  it("JPEG 6000×4000 EXIF xoay 6 + GPS → đúng hướng, không EXIF/GPS, ≤1600, WebP, ≤400 KB", async () => {
    const src = await phoneJpeg();
    const before = await sharp(src).metadata();
    assert.equal(before.orientation, 6, "ảnh nguồn phải có EXIF xoay 6");
    assert.ok(before.exif, "ảnh nguồn phải có EXIF để test có ý nghĩa");
    const out = await processImage("product", src);
    assert.equal(out.sourceType, "jpg");
    assert.ok(isWebp(out.display.buffer), "bản hiển thị phải là WebP");
    // Xoay 6: 6000×4000 → 4000×6000, thu về cạnh dài 1600.
    assert.equal(out.display.width, 1067);
    assert.equal(out.display.height, 1600);
    assert.ok(out.display.buffer.length <= 400 * 1024, `bản hiển thị ${out.display.buffer.length} B vượt 400 KB`);
    assert.match(out.display.fileName, /^[a-f0-9]{12}-d\.webp$/);
    const meta = await sharp(out.display.buffer).metadata();
    assert.equal(meta.format, "webp");
    assert.equal(meta.exif, undefined, "không còn EXIF");
    assert.equal(meta.icc, undefined, "không còn ICC");
    // Bản thu nhỏ cùng hash, cạnh dài ≤480.
    assert.ok(out.thumb !== null);
    assert.equal(out.thumb.fileName, out.display.fileName.replace("-d.webp", "-t.webp"));
    assert.equal(out.thumb.width, 320);
    assert.equal(out.thumb.height, 480);
    assert.ok(out.thumb.buffer.length <= 60 * 1024, `bản thu nhỏ ${out.thumb.buffer.length} B vượt 60 KB`);
    assert.equal(thumbUrl(`/uploads/${out.display.fileName}`), `/uploads/${out.thumb.fileName}`);
  });

  it("PNG có alpha (logo) → giữ alpha, cạnh dài ≤600, một bản", async () => {
    const png = await sharp({
      create: { width: 800, height: 400, channels: 4, background: { r: 0, g: 0, b: 255, alpha: 0.5 } },
    })
      .png()
      .toBuffer();
    const out = await processImage("logo", png);
    assert.equal(out.thumb, null, "logo chỉ có một bản");
    assert.equal(out.display.width, 600);
    assert.equal(out.display.height, 300);
    assert.equal((await sharp(out.display.buffer).metadata()).hasAlpha, true);
    assert.match(out.display.fileName, /^[a-f0-9]{12}\.webp$/);
  });

  it("OG → JPEG q~85, cạnh dài ≤1200, một bản", async () => {
    const src = await sharp({
      create: { width: 2000, height: 1200, channels: 3, background: { r: 30, g: 120, b: 60 } },
    })
      .jpeg()
      .toBuffer();
    const out = await processImage("og", src);
    assert.equal(out.thumb, null);
    assert.equal(out.display.ext, "jpg");
    assert.equal(out.display.width, 1200);
    assert.equal(out.display.height, 720);
    assert.equal((await sharp(out.display.buffer).metadata()).format, "jpeg");
  });

  it("favicon PNG nhỏ → PNG ≤256 KB, bỏ metadata", async () => {
    const png = await sharp({
      create: { width: 200, height: 200, channels: 4, background: { r: 255, g: 200, b: 0, alpha: 1 } },
    })
      .png()
      .toBuffer();
    const out = await processImage("favicon", png);
    assert.equal(out.display.ext, "png");
    assert.ok(out.display.buffer.length <= 256 * 1024);
    assert.equal((await sharp(out.display.buffer).metadata()).exif, undefined);
  });

  it("JPEG đổi đuôi .png (nhận theo nội dung) → WebP", async () => {
    const jpg = await sharp({
      create: { width: 100, height: 80, channels: 3, background: { r: 1, g: 2, b: 3 } },
    })
      .jpeg()
      .toBuffer();
    const out = await processImage("product", jpg);
    assert.ok(isWebp(out.display.buffer));
  });
});

describe("processImage từ chối (Ngày 26 A1/A5)", () => {
  async function rejectsWith(buf: Buffer, code: string) {
    await assert.rejects(() => processImage("product", buf), (e: unknown) => {
      assert.ok(e instanceof ImagePipelineError, `phải là ImagePipelineError, được ${e}`);
      assert.equal((e as ImagePipelineError).code, code);
      return true;
    });
  }

  it("PNG khổng lồ chỉ vài KB nén (bom điểm ảnh 12000×12000) → từ chối", async () => {
    const bomb = await sharp({
      create: { width: 12000, height: 12000, channels: 3, background: { r: 1, g: 1, b: 1 } },
    })
      .png({ compressionLevel: 9 })
      .toBuffer();
    // 144 triệu điểm ảnh nén trong 446 KB (~1000×) — đúng dạng bom.
    assert.ok(bomb.length < 1024 * 1024, `bom phải nhỏ, được ${bomb.length} B`);
    await rejectsWith(bomb, "too-many-pixels");
  });

  it("PNG header-only 20000×20000 (không có pixel thật) → từ chối", async () => {
    const b = Buffer.alloc(24);
    b.writeUInt8(0x89, 0);
    b.write("PNG\r\n\x1a\n", 1, "ascii");
    b.writeUInt32BE(13, 8);
    b.write("IHDR", 12, "ascii");
    b.writeUInt32BE(20000, 16);
    b.writeUInt32BE(20000, 20);
    await rejectsWith(b, "too-many-pixels");
  });

  it(".png chứa HTML/script, SVG, GIF động, AVIF, TIFF → từ chối", async () => {
    await rejectsWith(Buffer.from("<html><script>alert(1)</script></html>", "utf8"), "unsupported");
    await rejectsWith(
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', "utf8"),
      "unsupported",
    );
    const gif = await sharp({
      create: { width: 10, height: 10, channels: 3, background: { r: 1, g: 2, b: 3 } },
    })
      .gif()
      .toBuffer();
    await rejectsWith(gif, "unsupported");
    const avif = Buffer.alloc(12);
    avif.write("RIFF", 0, "ascii");
    avif.write("ftyp", 4, "ascii");
    avif.write("avif", 8, "ascii");
    await rejectsWith(avif, "unsupported");
    const tiff = Buffer.from([0x49, 0x49, 0x2a, 0x00, 0, 0, 0, 0]);
    await rejectsWith(tiff, "unsupported");
  });

  it("polyglot: JPEG hợp lệ nối thêm <script> → từ chối", async () => {
    const jpg = await sharp({
      create: { width: 20, height: 20, channels: 3, background: { r: 9, g: 9, b: 9 } },
    })
      .jpeg()
      .toBuffer();
    await rejectsWith(Buffer.concat([jpg, Buffer.from("<script>alert(1)</script>", "utf8")]), "unsupported");
  });

  it("ảnh cắt cụt, 0 byte, quá 4 MB → từ chối", async () => {
    const jpg = await sharp({
      create: { width: 100, height: 100, channels: 3, background: { r: 9, g: 9, b: 9 } },
    })
      .jpeg()
      .toBuffer();
    await rejectsWith(jpg.subarray(0, Math.floor(jpg.length / 2)), "unreadable");
    await rejectsWith(Buffer.alloc(0), "empty");
    const big = Buffer.concat([jpg, Buffer.alloc(4 * 1024 * 1024)]);
    await rejectsWith(big, "too-large");
  });

  it("ảnh 7000×100 (mỗi chiều >6000) → từ chối", async () => {
    const b = Buffer.alloc(24);
    b.writeUInt8(0x89, 0);
    b.write("PNG\r\n\x1a\n", 1, "ascii");
    b.writeUInt32BE(13, 8);
    b.write("IHDR", 12, "ascii");
    b.writeUInt32BE(7000, 16);
    b.writeUInt32BE(100, 20);
    await rejectsWith(b, "too-large-dimension");
  });
});

describe("processImage hiệu năng (Ngày 26 A5)", () => {
  it("ảnh 12 MP < ngân sách 8 s", async () => {
    // 12 MP màu đặc (file nhỏ, dưới giới hạn đầu vào 4 MB) —
    // thời gian xử lý phụ thuộc số điểm ảnh, không phụ thuộc entropy.
    const src = await sharp({
      create: { width: 4000, height: 3000, channels: 3, background: { r: 120, g: 60, b: 200 } },
    })
      .jpeg({ quality: 90 })
      .toBuffer();
    const start = Date.now();
    const out = await processImage("product", src);
    const elapsed = Date.now() - start;
    assert.ok(elapsed < IMAGE_PIPELINE_TIMEOUT_MS, `xử lý 12 MP mất ${elapsed} ms`);
    assert.equal(out.display.width, 1600);
  });

  it("20 ảnh song song không rò bộ nhớ quá mức", async () => {
    const src = await sharp({
      create: { width: 2000, height: 1500, channels: 3, background: { r: 40, g: 90, b: 160 } },
    })
      .jpeg({ quality: 88 })
      .toBuffer();
    const before = process.memoryUsage();
    const results = await Promise.all(
      Array.from({ length: 20 }, () => processImage("product", src)),
    );
    assert.equal(results.length, 20);
    assert.ok(results.every((r) => r.display.buffer.length > 0));
    const after = process.memoryUsage();
    const heapDeltaMB = (after.heapUsed - before.heapUsed) / (1024 * 1024);
    const rssDeltaMB = (after.rss - before.rss) / (1024 * 1024);
    assert.ok(heapDeltaMB < 512, `heap tăng ${heapDeltaMB.toFixed(1)} MB`);
    assert.ok(rssDeltaMB < 1024, `RSS tăng ${rssDeltaMB.toFixed(1)} MB`);
  });
});

describe("saveImageVariants + deleteImage xóa cả cặp (disk tạm)", () => {
  let dir = "";
  before(() => {
    dir = mkdtempSync(join(tmpdir(), "hoa-variants-test-"));
    process.env.UPLOAD_DIR = dir;
  });
  after(() => {
    delete process.env.UPLOAD_DIR;
    rmSync(dir, { recursive: true, force: true });
  });

  it("lưu → cả hai file tồn tại; xóa bản hiển thị → cả cặp mất", async () => {
    const src = await sharp({
      create: { width: 1200, height: 900, channels: 3, background: { r: 250, g: 180, b: 40 } },
    })
      .jpeg()
      .toBuffer();
    const saved = await saveImageVariants("product", src);
    assert.match(saved.url, /\/uploads\/[a-f0-9]{12}-d\.webp$/);
    assert.match(saved.thumbUrl ?? "", /\/uploads\/[a-f0-9]{12}-t\.webp$/);
    const displayName = saved.url.split("/").pop()!;
    const thumbName = (saved.thumbUrl ?? "").split("/").pop()!;
    assert.equal(existsSync(join(getUploadDir(), displayName)), true);
    assert.equal(existsSync(join(getUploadDir(), thumbName)), true);
    assert.equal(await deleteImage(saved.url), true);
    assert.equal(existsSync(join(getUploadDir(), displayName)), false);
    assert.equal(existsSync(join(getUploadDir(), thumbName)), false);
    // Xóa lần nữa → false, không ném.
    assert.equal(await deleteImage(saved.url), false);
  });

  it("xóa từ bản thu nhỏ cũng xóa bản hiển thị", async () => {
    const src = await sharp({
      create: { width: 800, height: 600, channels: 3, background: { r: 10, g: 200, b: 120 } },
    })
      .png()
      .toBuffer();
    const saved = await saveImageVariants("product", src);
    assert.ok(saved.thumbUrl);
    assert.equal(await deleteImage(saved.thumbUrl), true);
    const displayName = saved.url.split("/").pop()!;
    const thumbName = saved.thumbUrl.split("/").pop()!;
    assert.equal(existsSync(join(getUploadDir(), displayName)), false);
    assert.equal(existsSync(join(getUploadDir(), thumbName)), false);
  });
});
