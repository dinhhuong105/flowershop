// Test cảnh báo to khi cờ loopback bật (Ngày 21 A2).
//
// File riêng (tiến trình riêng) vì cảnh báo chỉ ghi MỘT LẦN mỗi
// tiến trình: file test safe-fetch chính đã gọi safeFetch với
// allowLoopbackForTest: true nhiều lần, nên không kiểm được "lần
// đầu ghi, lần sau không ghi" trong cùng tiến trình đó.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { safeFetch } from "./safe-fetch";

describe("cảnh báo loopback (Ngày 21 A2)", () => {
  it("lần đầu allowLoopbackForTest=true ghi cảnh báo to, lần sau không ghi nữa", async () => {
    const server = http.createServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end('{"items":[]}');
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as { port: number }).port;
    const warnings: string[] = [];
    const origWarn = console.warn;
    console.warn = (...args: unknown[]) => {
      warnings.push(args.map(String).join(" "));
    };
    try {
      const first = await safeFetch(`http://localhost:${port}/feed.json`, {
        resolve: async () => ["127.0.0.1"],
        allowLoopbackForTest: true,
      });
      assert.equal(first.status, 200);
      const loopbackWarnings = warnings.filter((w) => w.includes("SAFE-FETCH") && w.includes("loopback"));
      assert.equal(loopbackWarnings.length, 1);
      assert.match(loopbackWarnings[0], /KHÔNG BAO GIỜ bật trên production/);

      await safeFetch(`http://localhost:${port}/feed.json`, {
        resolve: async () => ["127.0.0.1"],
        allowLoopbackForTest: true,
      });
      assert.equal(
        warnings.filter((w) => w.includes("SAFE-FETCH") && w.includes("loopback")).length,
        1,
        "chỉ ghi một lần mỗi tiến trình",
      );
    } finally {
      console.warn = origWarn;
      await new Promise<void>((resolve) => {
        server.closeAllConnections?.();
        server.close(() => resolve());
      });
    }
  });

  it("không bật cờ thì fetch loopback bị chặn và không ghi cảnh báo", async () => {
    const warnings: string[] = [];
    const origWarn = console.warn;
    console.warn = (...args: unknown[]) => {
      warnings.push(args.map(String).join(" "));
    };
    try {
      // Không có cờ: loopback bị chặn ngay ở bước kiểm IP, không
      // chạm mạng, và không ghi cảnh báo.
      await assert.rejects(
        safeFetch("http://localhost:12345/feed.json", {
          resolve: async () => ["127.0.0.1"],
        }),
        (err: unknown) => err instanceof Error && err.message.includes("nội bộ"),
      );
      assert.equal(
        warnings.filter((w) => w.includes("SAFE-FETCH")).length,
        0,
      );
    } finally {
      console.warn = origWarn;
    }
  });
});
