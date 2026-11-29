// Chọn danh mục hiển thị trên thanh menu ngang (Ngày 25 A1).
// Quy tắc: thanh ngang chỉ hiện tối đa 6 danh mục cấp 1 đầu tiên theo
// sortOrder (danh mục thứ 7 chỉ hiện ở ≥ 1440 px qua CSS, xem
// `.nav-bar-link-wide` trong globals.css); phần còn lại chỉ có trong
// mega menu + ngăn kéo mobile. Giới hạn bằng dữ liệu (slice), KHÔNG
// đo bằng JavaScript nên vẫn đúng khi tắt JS (SSR render y hệt).
import type { NavCategory } from "./queries";

/** Số danh mục cấp 1 hiện trên thanh ngang ở mọi cỡ desktop. */
export const NAV_BAR_BASE_COUNT = 6;
/** Tổng số danh mục cấp 1 hiện trên thanh ngang ở ≥ 1440 px. */
export const NAV_BAR_WIDE_COUNT = 7;

export type NavBarSplit = {
  /** 6 danh mục đầu (hiện ở mọi cỡ desktop ≥ 1024 px). */
  shown: NavCategory[];
  /** Danh mục thứ 7 (chỉ hiện ở ≥ 1440 px; null khi không có). */
  wideOnly: NavCategory | null;
  /** Số danh mục cấp 1 còn lại — chỉ có trong mega menu / ngăn kéo. */
  restCount: number;
};

export function splitNavBarCategories(categories: NavCategory[]): NavBarSplit {
  return {
    shown: categories.slice(0, NAV_BAR_BASE_COUNT),
    wideOnly: categories[NAV_BAR_BASE_COUNT] ?? null,
    restCount: Math.max(0, categories.length - NAV_BAR_WIDE_COUNT),
  };
}
