// Máy chủ ảnh GIẢ cho diễn tập nhập CSV (Ngày 24 B1/B4).
// Phục vụ ảnh đã sinh sẵn trong ~/workspace/day24-shots/rehearsal/csv-images/
// trên 127.0.0.1:18777 — chỉ để đường nhập tải ảnh qua safeFetch
// (cần SAFE_FETCH_ALLOW_LOOPBACK=1 + SAFE_FETCH_TEST_MODE=1 khi
// chạy script nhập). KHÔNG dùng cho production.
//   npx tsx scripts/rehearsal-image-server.ts
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";

const DIR = path.join(process.env.HOME ?? "", "workspace/day24-shots/rehearsal/csv-images");
const PORT = 18777;

const TYPES: Record<string, string> = {
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
  const m = /^\/img\/([a-z0-9-]+\.(?:png|webp|jpg))$/.exec(url.pathname);
  if (!m) {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("not found");
    return;
  }
  try {
    const buf = await readFile(path.join(DIR, m[1]));
    res.writeHead(200, {
      "content-type": TYPES[path.extname(m[1])] ?? "application/octet-stream",
      "content-length": buf.length,
    });
    res.end(buf);
  } catch {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("not found");
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[rehearsal-image-server] Phục vụ ${DIR} tại http://127.0.0.1:${PORT}/img/`);
});
