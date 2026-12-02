import assert from "node:assert/strict";
import test from "node:test";
import {
  ApiRequestError,
  assertSameOrigin,
  readBoundedJson,
} from "../src/lib/request-security.ts";

test("same-origin chấp nhận đúng scheme, host và port", () => {
  const request = new Request("http://127.0.0.1:3000/api/projects", {
    headers: { host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000" },
  });
  assert.doesNotThrow(() => assertSameOrigin(request));
});

test("same-origin từ chối thiếu Origin hoặc khác scheme", () => {
  assert.throws(
    () => assertSameOrigin(new Request("https://khothiep.vn/api/projects")),
    (error) => error instanceof ApiRequestError && error.status === 403,
  );
  assert.throws(
    () => assertSameOrigin(new Request("https://khothiep.vn/api/projects", {
      headers: { host: "khothiep.vn", origin: "http://khothiep.vn" },
    })),
    (error) => error instanceof ApiRequestError && error.status === 403,
  );
});

test("đọc JSON hợp lệ với content type có charset", async () => {
  const value = await readBoundedJson(new Request("http://127.0.0.1:3000/api/projects", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ title: "Thiệp tiếng Việt" }),
  }));
  assert.deepEqual(value, { title: "Thiệp tiếng Việt" });
});

test("từ chối content type và JSON không hợp lệ", async () => {
  await assert.rejects(
    readBoundedJson(new Request("http://127.0.0.1:3000/api/projects", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: "{}",
    })),
    (error) => error instanceof ApiRequestError && error.status === 415,
  );
  await assert.rejects(
    readBoundedJson(new Request("http://127.0.0.1:3000/api/projects", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{broken",
    })),
    (error) => error instanceof ApiRequestError && error.status === 400,
  );
});

test("từ chối stream vượt 512 KB dù không có Content-Length", async () => {
  const oversized = `{"value":"${"x".repeat(512 * 1024)}"}`;
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(oversized));
      controller.close();
    },
  });
  await assert.rejects(
    readBoundedJson(new Request("http://127.0.0.1:3000/api/projects", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: stream,
      duplex: "half",
    })),
    (error) => error instanceof ApiRequestError && error.status === 413,
  );
});
