// URL ảnh theo quy ước -d/-t (Ngày 26 A1/A4) — PHẦN THUẦN, không
// import node:* nên dùng được cả ở component client (Gallery,
// ProductCard) và server.
//
// Quy ước: ảnh hiển thị `<hash>-d.webp`, bản thu nhỏ cùng hash
// `<hash>-t.webp`. Ảnh cũ không theo quy ước (vd
// /images/placeholder.svg, /uploads/<hash>.jpg) hiển thị nguyên.
export function thumbUrl(url: string): string {
  const u = (url ?? "").trim();
  if (!u) return u;
  // Tách hậu tố query/fragment để không làm hỏng URL có tham số.
  const cut = u.search(/[?#]/);
  const base = cut === -1 ? u : u.slice(0, cut);
  const suffix = cut === -1 ? "" : u.slice(cut);
  if (!base.endsWith("-d.webp")) return u;
  return `${base.slice(0, -"-d.webp".length)}-t.webp${suffix}`;
}

// URL hiển thị từ URL thu nhỏ (đảo của thumbUrl; ảnh không theo
// quy ước trả nguyên).
export function displayUrl(url: string): string {
  const u = (url ?? "").trim();
  if (!u) return u;
  const cut = u.search(/[?#]/);
  const base = cut === -1 ? u : u.slice(0, cut);
  const suffix = cut === -1 ? "" : u.slice(cut);
  if (!base.endsWith("-t.webp")) return u;
  return `${base.slice(0, -"-t.webp".length)}-d.webp${suffix}`;
}
