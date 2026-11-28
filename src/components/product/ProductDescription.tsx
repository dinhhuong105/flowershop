"use client";

import { useState } from "react";

// Mô tả sản phẩm (Ngày 22 C2): văn bản thuần, giữ xuống dòng (mỗi
// đoạn một <p>), React escape sẵn nên không chèn HTML được. Hiển thị
// đầy đủ, không cắt cứng: mô tả dài (> 600 ký tự) thì thu gọn còn
// 2 đoạn đầu + nút "Xem thêm" / "Thu gọn".
const COLLAPSE_AFTER_CHARS = 600;
const COLLAPSED_PARAGRAPHS = 2;

export default function ProductDescription({ description }: { description: string }) {
  const paragraphs = description
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p !== "");
  const needsCollapse =
    description.length > COLLAPSE_AFTER_CHARS && paragraphs.length > COLLAPSED_PARAGRAPHS;
  const [expanded, setExpanded] = useState(false);
  const shown = needsCollapse && !expanded ? paragraphs.slice(0, COLLAPSED_PARAGRAPHS) : paragraphs;

  return (
    <div data-testid="pdp-description">
      {shown.map((p, i) => (
        <p key={i} className="mt-4 leading-relaxed text-ink-soft">
          {p}
        </p>
      ))}
      {needsCollapse ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="mt-3 min-h-11 text-sm font-bold text-green-800 underline underline-offset-2 hover:text-green-900"
        >
          {expanded ? "Thu gọn" : "Xem thêm"}
        </button>
      ) : null}
    </div>
  );
}
