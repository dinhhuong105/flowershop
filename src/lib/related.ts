// Quy tắc chọn sản phẩm liên quan (Ngày 22 C3 — thay quy tắc Ngày 4).
// Hàm thuần, có test. Trả tối đa 4 sản phẩm đang bán, loại chính nó:
// cùng danh mục trước, rồi lấy bù từ các danh mục con cùng cha
// (danh mục anh em) khi chưa đủ 4. Trong mỗi nhóm sắp theo:
// sortOrder tăng dần, rồi id tăng dần (thứ tự ổn định, không xếp
// theo tag/giá nữa — đặc tả Ngày 22 C3).

export type RelatedInput = {
  id: number;
  categoryId: number;
  sortOrder: number;
};

export type RelatedCandidate = RelatedInput & { isActive: boolean };

export function selectRelated<T extends RelatedInput>(
  current: RelatedInput,
  candidates: Array<T & { isActive: boolean }>,
  siblingCategoryIds: number[] = [],
): T[] {
  const pool = candidates.filter((c) => c.id !== current.id && c.isActive);
  const byOrder = (a: RelatedInput, b: RelatedInput): number =>
    a.sortOrder !== b.sortOrder ? a.sortOrder - b.sortOrder : a.id - b.id;
  const same = pool
    .filter((c) => c.categoryId === current.categoryId)
    .sort(byOrder);
  const siblings = pool
    .filter(
      (c) =>
        c.categoryId !== current.categoryId &&
        siblingCategoryIds.includes(c.categoryId),
    )
    .sort(byOrder);
  return [...same, ...siblings].slice(0, 4);
}
