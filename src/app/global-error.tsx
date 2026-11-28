// Trang lỗi toàn cục (Ngày 22 A1): thay trang trắng
// "Application error" khi lỗi ở layout gốc. Bắt buộc tự render
// <html>/<body> vì layout gốc đã lỗi. Ghi log đã làm sạch: chỉ mã
// digest, KHÔNG ghi message/stack.

"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[global-error]", error.digest ?? "khong-co-ma");
  }, [error.digest]);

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
