import { NextResponse } from "next/server";
import { AdminNotConfiguredError, requireAdmin } from "@/lib/admin/auth";
import {
  MAX_CLIENT_UPLOAD_BYTES,
  MAX_IMAGES_PER_PRODUCT,
  MAX_UPLOAD_BYTES,
  checkUploadContentLength,
} from "@/lib/admin/uploads";
import { NO_JS_TOO_LARGE_MESSAGE } from "@/lib/client-image";
import {
  ImagePipelineError,
  StorageWriteError,
  deleteImage,
  isUploadUrl,
  saveImageVariants,
  thumbUrl,
  type ImageKind,
} from "@/lib/storage";
import { isServerImageUrl } from "@/lib/admin/product-validation";
import {
  UPLOAD_RATE_LIMIT_MESSAGE,
  checkImageUploadRateLimit,
} from "@/lib/admin/image-upload-limit";
import { db } from "@/lib/db";

// Tải ảnh lên (Ngày 7 §4, Ngày 26 A1–A3): POST multipart
// (productId tùy chọn — form tạo mới chưa có sản phẩm — kind tùy
// chọn product|category|article, và file). Route mã hóa lại ảnh
// qua pipeline (xoay EXIF, bỏ metadata/GPS, WebP -d/-t) rồi lưu;
// trả URL bản hiển thị + URL bản thu nhỏ. Biểu mẫu sản phẩm mới
// là nơi lưu danh sách ảnh vào DB.
//
// Thứ tự kiểm tra: requireAdmin → Origin → giới hạn 60 ảnh/giờ/
// phiên → Content-Length → file (kích thước, pipeline) → sản
// phẩm (nếu có productId).
//
// DELETE (Ngày 26 A3, cùng route — không thêm route mới): xóa
// một ảnh khỏi lưu trữ (CẢ CẶP -d/-t). Chỉ xóa khi ảnh không còn
// được dùng ở nơi khác (ngoại trừ chính sản phẩm đang sửa, vì
// form sẽ gỡ tham chiếu khi lưu).

export const dynamic = "force-dynamic";

// redirect() trong requireAdmin() ném lỗi có digest NEXT_REDIRECT —
// bắt để trả 401 thay vì redirect (route handler không nên redirect).
function isRedirectError(error: unknown): boolean {
  return (
    error instanceof Error &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    ((error as { digest: string }).digest.startsWith("NEXT_REDIRECT") ||
      (error as { digest: string }).digest.startsWith("NEXT_NOT_FOUND"))
  );
}

async function requireAdminJson(): Promise<
  | { ok: true; sessionId: number }
  | { ok: false; response: Response }
> {
  try {
    const session = await requireAdmin();
    return { ok: true, sessionId: session.id };
  } catch (error) {
    if (error instanceof AdminNotConfiguredError) {
      return {
        ok: false,
        response: NextResponse.json(
          { ok: false, error: "Chưa cấu hình quản trị." },
          { status: 503 },
        ),
      };
    }
    if (isRedirectError(error)) {
      return {
        ok: false,
        response: NextResponse.json({ ok: false, error: "Chưa đăng nhập." }, { status: 401 }),
      };
    }
    throw error;
  }
}

function checkOrigin(request: Request): Response | null {
  // Origin phải trùng Host (chống CSRF) — thiếu hoặc lạ → 403.
  // LƯU Ý: KHÔNG dùng new URL(request.url).host — máy chủ standalone
  // dựng request.url từ địa chỉ listen (0.0.0.0:3000) nên không bao
  // giờ trùng Origin; header Host mới là host trình duyệt thật dùng.
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin) {
    return NextResponse.json({ ok: false, error: "Thiếu Origin." }, { status: 403 });
  }
  if (!host) {
    return NextResponse.json({ ok: false, error: "Thiếu Host." }, { status: 403 });
  }
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return NextResponse.json({ ok: false, error: "Origin không hợp lệ." }, { status: 403 });
  }
  if (originHost !== host) {
    return NextResponse.json({ ok: false, error: "Origin không hợp lệ." }, { status: 403 });
  }
  return null;
}

// Trình duyệt không JS gửi form native tới ?nojs=1: trả trang HTML
// nhỏ (thay vì JSON) để quản trị viên đọc được URL/lỗi ngay trên
// trang kết quả.
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function nojsResponse(
  message: string,
  url: string | null,
  thumbUrlValue: string | null,
  status: number,
): Response {
  const body =
    "<!doctype html><html lang=\"vi\"><head><meta charset=\"utf-8\">" +
    "<title>Tải ảnh lên</title></head><body>" +
    `<p>${escapeHtml(message)}</p>` +
    (url ? `<p>URL ảnh: ${escapeHtml(url)}</p>` : "") +
    (thumbUrlValue ? `<p>URL bản thu nhỏ: ${escapeHtml(thumbUrlValue)}</p>` : "") +
    '<p><a href="javascript:history.back()">Quay lại</a></p>' +
    "</body></html>";
  return new NextResponse(body, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

function parseKind(raw: FormDataEntryValue | null): ImageKind {
  return raw === "category" || raw === "article" ? raw : "product";
}

export async function POST(request: Request): Promise<Response> {
  const auth = await requireAdminJson();
  if (!auth.ok) return auth.response;
  const originError = checkOrigin(request);
  if (originError) return originError;

  // Giới hạn 60 ảnh/giờ/phiên (Ngày 26 A3, fail-closed).
  const limit = await checkImageUploadRateLimit(auth.sessionId);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: UPLOAD_RATE_LIMIT_MESSAGE },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  // Gửi native không JS (?nojs=1): trần thân 20 MB (giới hạn phía
  // trình duyệt) để file 4–20 MB tới được bước kiểm kích thước và
  // nhận đúng câu lỗi đặc tả; gửi có JS giữ trần Vercel 4,5 MB.
  const nojs = new URL(request.url).searchParams.get("nojs") === "1";
  const respond = (error: string, status: number): Response =>
    nojs
      ? nojsResponse(error, null, null, status)
      : NextResponse.json({ ok: false, error }, { status });
  const lengthCheck = nojs
    ? checkUploadContentLength(
        request.headers.get("content-length"),
        MAX_CLIENT_UPLOAD_BYTES,
        "20 MB",
      )
    : checkUploadContentLength(request.headers.get("content-length"));
  if (lengthCheck) {
    return respond(lengthCheck.error, lengthCheck.status);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return respond("Không đọc được dữ liệu tải lên.", 400);
  }

  const kind = parseKind(form.get("kind"));
  const productIdRaw = form.get("productId");
  const productId =
    typeof productIdRaw === "string" && productIdRaw !== ""
      ? Number(productIdRaw)
      : null;
  const file = form.get("file");
  if (!(file instanceof File)) {
    return respond("Chưa chọn file ảnh.", 400);
  }

  // productId (nếu có) phải là sản phẩm tồn tại; kiểm số ảnh hiện có.
  if (productId !== null) {
    if (!Number.isInteger(productId) || productId <= 0) {
      return respond("Sản phẩm không hợp lệ.", 400);
    }
    const product = await db.product.findUnique({
      where: { id: productId },
      select: { images: true },
    });
    if (!product) {
      return respond("Không tìm thấy sản phẩm.", 404);
    }
    if (product.images.length >= MAX_IMAGES_PER_PRODUCT) {
      return respond(`Sản phẩm đã đủ ${MAX_IMAGES_PER_PRODUCT} ảnh.`, 400);
    }
  }

  if (file.size === 0) {
    return respond("File rỗng.", 400);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    // Không JS: đúng câu đặc tả (người dùng cần bật JS để thu nhỏ
    // hoặc chọn ảnh nhỏ hơn); có JS: câu ngắn theo giới hạn.
    return respond(
      nojs ? NO_JS_TOO_LARGE_MESSAGE : "File quá lớn (tối đa 4 MB/ảnh).",
      400,
    );
  }
  const buf = Buffer.from(await file.arrayBuffer());
  let saved: { url: string; thumbUrl: string | null };
  try {
    // Pipeline (Ngày 26 A1): nhận dạng theo magic bytes, xoay
    // EXIF, bỏ metadata/GPS, mã hóa lại WebP -d/-t.
    saved = await saveImageVariants(kind, buf);
  } catch (error) {
    if (error instanceof ImagePipelineError) {
      return respond(error.message, 400);
    }
    if (error instanceof StorageWriteError) {
      return respond(error.message, 500);
    }
    // UPLOAD_DIR không ghi được (sai quyền/volume chưa gắn...):
    // lỗi rõ ràng, không crash máy chủ (D7-22).
    return respond("Không lưu được ảnh — kiểm tra thư mục UPLOAD_DIR.", 500);
  }
  if (nojs) {
    return nojsResponse("Đã tải ảnh lên.", saved.url, saved.thumbUrl, 200);
  }
  return NextResponse.json({ ok: true, url: saved.url, thumbUrl: saved.thumbUrl });
}

export async function DELETE(request: Request): Promise<Response> {
  const auth = await requireAdminJson();
  if (!auth.ok) return auth.response;
  const originError = checkOrigin(request);
  if (originError) return originError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Thiếu dữ liệu." }, { status: 400 });
  }
  const url = (body as { url?: unknown } | null)?.url;
  const productIdRaw = (body as { productId?: unknown } | null)?.productId;
  const productId =
    typeof productIdRaw === "number" && Number.isInteger(productIdRaw) && productIdRaw > 0
      ? productIdRaw
      : null;
  if (typeof url !== "string" || url.trim() === "") {
    return NextResponse.json({ ok: false, error: "Thiếu URL ảnh." }, { status: 400 });
  }
  const target = url.trim();
  if (!isServerImageUrl(target) && !isUploadUrl(target)) {
    return NextResponse.json({ ok: false, error: "URL ảnh không hợp lệ." }, { status: 400 });
  }

  // Chặn xóa ảnh còn được dùng ở nơi khác (kể cả bản thu nhỏ
  // cùng hash). Ngoại lệ: chính sản phẩm đang sửa — form sẽ gỡ
  // tham chiếu khi bấm "Lưu sản phẩm".
  const counterpart = thumbUrl(target);
  const urls = counterpart === target ? [target] : [target, counterpart];
  const referencingProducts = await db.product.findMany({
    where: { OR: urls.map((u) => ({ images: { has: u } })) },
    select: { id: true },
  });
  const usedElsewhere =
    referencingProducts.some((p) => p.id !== productId) ||
    (await db.category.findFirst({
      where: { OR: urls.map((u) => ({ coverImage: u })) },
      select: { id: true },
    })) !== null ||
    (await db.newsArticle.findFirst({
      where: { OR: urls.map((u) => ({ coverImage: u })) },
      select: { id: true },
    })) !== null ||
    (await db.siteSetting.findFirst({
      where: { OR: urls.map((u) => ({ value: { contains: u } })) },
      select: { key: true },
    })) !== null;
  if (usedElsewhere) {
    return NextResponse.json(
      { ok: false, error: "Ảnh còn đang được dùng ở nơi khác, không xóa được." },
      { status: 409 },
    );
  }

  const deleted = await deleteImage(target);
  return NextResponse.json({ ok: true, deleted });
}
