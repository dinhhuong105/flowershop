// Test đơn vị cho chú thích ngữ cảnh lỗi console (P1 Ngày 71).
// drainConsoleErrors() phải gắn URL trang + viewport + thời điểm vào
// mỗi lỗi, để lần sau #418 tái hiện thì log cho biết nó rơi vào
// trang nào, cỡ màn hình nào, lúc nào. Log lần rớt Ngày 70 không
// có gì trong 3 trường này — chỉ có message + stack chunk JS, và
// đoạn "vòng axe" trải 15 lần nav (5 cỡ màn hình × 3 trang) nên
// không xác định được trang/viewport gây lỗi.
// Ngữ cảnh được đóng dấu lúc sự kiện CDP tới (ev._ctx), do runner
// cập nhật qua CDP.setPageCtx() mỗi lần nav/viewport đổi.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { drainConsoleErrors } from "./cdp.mjs";

const CTX = { url: "/hoa-tuoi", viewport: "390x844", ts: "2026-12-07T08:15:59.000Z" };

type FakeEvent = {
  method: string;
  params?: Record<string, unknown>;
  _ctx?: { url?: string; viewport?: string; ts?: string };
};

function fakeCdp(events: FakeEvent[]) {
  return { events };
}

describe("drainConsoleErrors — chú thích ngữ cảnh trang", () => {
  it("exception có _ctx → dòng lỗi chứa URL + viewport + thời điểm", () => {
    const ev = {
      method: "Runtime.exceptionThrown",
      params: {
        exceptionDetails: {
          text: "Uncaught",
          exception: { description: "Minified React error #418" },
          url: "",
        },
      },
      _ctx: { ...CTX },
    };
    const out = drainConsoleErrors(fakeCdp([ev]));
    assert.equal(out.length, 1);
    assert.match(out[0], /\/hoa-tuoi/);
    assert.match(out[0], /390x844/);
    assert.match(out[0], /2026-12-07T08:15:59/);
    assert.match(out[0], /#418/);
  });

  it("console.error có _ctx → dòng lỗi chứa URL + viewport + thời điểm", () => {
    const ev = {
      method: "Runtime.consoleAPICalled",
      params: { type: "error", args: [{ value: "boom" }] },
      _ctx: { ...CTX },
    };
    const out = drainConsoleErrors(fakeCdp([ev]));
    assert.equal(out.length, 1);
    assert.match(out[0], /\/hoa-tuoi/);
    assert.match(out[0], /390x844/);
    assert.match(out[0], /2026-12-07T08:15:59/);
  });

  it("log.error có _ctx → dòng lỗi chứa URL trang + viewport + thời điểm", () => {
    const ev = {
      method: "Log.entryAdded",
      params: {
        entry: { level: "error", text: "Failed to load resource", url: "http://localhost:3321/x.png" },
      },
      _ctx: { ...CTX },
    };
    const out = drainConsoleErrors(fakeCdp([ev]));
    assert.equal(out.length, 1);
    assert.match(out[0], /\/hoa-tuoi/);
    assert.match(out[0], /390x844/);
  });

  it("event KHÔNG có _ctx → vẫn drain như cũ, không có chuỗi 'undefined'", () => {
    const ev = {
      method: "Runtime.exceptionThrown",
      params: {
        exceptionDetails: { text: "Uncaught", exception: { description: "boom" }, url: "http://x/chunk.js" },
      },
    };
    const out = drainConsoleErrors(fakeCdp([ev]));
    assert.equal(out.length, 1);
    assert.doesNotMatch(out[0], /undefined/);
    assert.match(out[0], /boom/);
  });

  it("drain với since → chỉ lấy lỗi từ mark, vẫn giữ chú thích", () => {
    const ev1 = {
      method: "Runtime.consoleAPICalled",
      params: { type: "error", args: [{ value: "old" }] },
      _ctx: { url: "/", viewport: "1440x1000", ts: "2026-12-07T08:00:00.000Z" },
    };
    const ev2 = {
      method: "Runtime.consoleAPICalled",
      params: { type: "error", args: [{ value: "new" }] },
      _ctx: { ...CTX },
    };
    const out = drainConsoleErrors(fakeCdp([ev1, ev2]), { since: 1 });
    assert.equal(out.length, 1);
    assert.match(out[0], /new/);
    assert.match(out[0], /\/hoa-tuoi/);
  });
});
