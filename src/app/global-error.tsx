// Trang lỗi toàn cục (Ngày 22 A1): thay trang trắng
// "Application error" khi lỗi ở layout gốc. Bắt buộc tự render
// <html>/<body> vì layout gốc đã lỗi. Ghi log đã làm sạch: chỉ mã
// digest, KHÔNG ghi message/stack.

"use client";

import { useEffect } from "react";
import { isVersionSkewError, shouldAutoReloadForSkew } from "@/lib/version-skew";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // Lệch phiên bản (Ngày 24 A4): xem chú thích ở
  // src/app/admin/error.tsx — tự tải lại một lần.
  const isSkew = isVersionSkewError(error);
  useEffect(() => {
    console.error("[global-error]", error.digest ?? "khong-co-ma");
  }, [error.digest]);
  useEffect(() => {
    if (isSkew && !shouldAutoReloadForSkew()) {
      window.location.reload();
    }
  }, [isSkew]);

  if (isSkew) {
    return (
      <html lang="vi">
        <body>
          <div style={{ maxWidth: 560, margin: "0 auto", padding: "64px 16px", textAlign: "center", fontFamily: "system-ui, sans-serif" }}>
            <h1 style={{ fontSize: 24, fontWeight: 700 }}>Trang đã được cập nhật</h1>
            <p style={{ marginTop: 8, fontSize: 14, color: "#475569" }}>
              Trang đã được cập nhật, vui lòng tải lại để dùng phiên bản mới nhất.
            </p>
            {error.digest ? (
              <p style={{ marginTop: 16, fontSize: 14, color: "#64748b" }}>
                Mã lỗi: <code>{error.digest}</code>
              </p>
            ) : null}
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{ marginTop: 24, minHeight: 44, padding: "0 24px", borderRadius: 8, border: "none", background: "#2563eb", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer" }}
            >
              Tải lại
            </button>
            <button
              type="button"
              onClick={() => reset()}
              style={{ marginTop: 12, display: "block", width: "100%", border: "none", background: "none", color: "#2563eb", fontSize: 14, fontWeight: 700, cursor: "pointer" }}
            >
              Thử lại không tải lại trang
            </button>
          </div>
        </body>
      </html>
    );
  }

  return (
    <html lang="vi">
      <body>
        <div style={{ maxWidth: 560, margin: "0 auto", padding: "64px 16px", textAlign: "center", fontFamily: "system-ui, sans-serif" }}>
          <h1 style={{ fontSize: 24, fontWeight: 700 }}>Có lỗi xảy ra</h1>
          <p style={{ marginTop: 8, fontSize: 14, color: "#475569" }}>
            Trang này tạm thời không tải được. Vui lòng thử lại.
          </p>
          {error.digest ? (
            <p style={{ marginTop: 16, fontSize: 14, color: "#64748b" }}>
              Mã lỗi: <code>{error.digest}</code>
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => reset()}
            style={{ marginTop: 24, minHeight: 44, padding: "0 24px", borderRadius: 8, border: "none", background: "#2563eb", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer" }}
          >
            Thử lại
          </button>
        </div>
      </body>
    </html>
  );
}
