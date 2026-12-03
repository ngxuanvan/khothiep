import assert from "node:assert/strict";
import { File } from "node:buffer";
import test from "node:test";
import sharp from "sharp";
import {
  MAX_AUDIO_BYTES,
  MediaValidationError,
  assertMultipartRequestSize,
  prepareAudio,
  prepareImage,
  sanitizeOriginalFilename,
} from "../src/lib/media-validation.ts";
import {
  ensureMediaStorageReady,
  MediaStorageConfigurationError,
} from "../src/lib/media-storage.ts";

test("ảnh hợp lệ được giải mã và tối ưu thành WebP", async () => {
  const png = await sharp({
    create: { width: 32, height: 24, channels: 3, background: "#e65c70" },
  }).png().toBuffer();
  const result = await prepareImage(new File([png], "ảnh cưới.png", { type: "text/plain" }));

  assert.equal(result.contentType, "image/webp");
  assert.equal(result.extension, "webp");
  assert.equal(result.width, 32);
  assert.equal(result.height, 24);
  assert.equal(result.originalFilename, "ảnh cưới.png");
  assert.equal((await sharp(result.buffer).metadata()).format, "webp");
});

test("không tin MIME từ client và chặn file giả ảnh", async () => {
  const fake = new File([Buffer.from("<script>alert(1)</script>")], "anh.jpg", { type: "image/jpeg" });
  await assert.rejects(() => prepareImage(fake), MediaValidationError);
});

test("nhạc được nhận diện bằng chữ ký file thay vì tên hoặc MIME", async () => {
  const mp3Header = Buffer.from([0x49, 0x44, 0x33, 0x04, 0x00, 0x00, 0x00, 0x00]);
  const result = await prepareAudio(new File([mp3Header], "nhac.exe", { type: "application/octet-stream" }));
  assert.equal(result.contentType, "audio/mpeg");
  assert.equal(result.extension, "mp3");
});

test("từ chối audio vượt giới hạn trước khi đọc nội dung", async () => {
  const oversized = { size: MAX_AUDIO_BYTES + 1 };
  await assert.rejects(() => prepareAudio(oversized), MediaValidationError);
});

test("request multipart phải khai báo kích thước và nằm trong giới hạn", () => {
  assert.doesNotThrow(() => assertMultipartRequestSize(new Request("http://local/upload", {
    method: "POST",
    headers: { "content-length": "1024" },
  })));
  assert.throws(() => assertMultipartRequestSize(new Request("http://local/upload", { method: "POST" })), MediaValidationError);
});

test("tên gốc không thể tạo đường dẫn hoặc chứa ký tự điều khiển", () => {
  assert.equal(sanitizeOriginalFilename("../../anh\u0000cuoi.png"), "..-..-anh-cuoi.png");
});

test("local media provider không thể bật trong production", () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const previousProvider = process.env.MEDIA_STORAGE;
  process.env.NODE_ENV = "production";
  process.env.MEDIA_STORAGE = "local";
  try {
    assert.throws(() => ensureMediaStorageReady(), MediaStorageConfigurationError);
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousProvider === undefined) delete process.env.MEDIA_STORAGE;
    else process.env.MEDIA_STORAGE = previousProvider;
  }
});
