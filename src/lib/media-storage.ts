import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export class MediaStorageConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MediaStorageConfigurationError";
  }
}

export interface MediaStorageProvider {
  readonly name: "local";
  write(storageKey: string, buffer: Buffer): Promise<void>;
  read(storageKey: string): Promise<Buffer>;
  delete(storageKey: string): Promise<void>;
}

function localRoot() {
  const configured = process.env.MEDIA_LOCAL_ROOT || ".data/media";
  if (configured !== ".data/media") {
    throw new MediaStorageConfigurationError("Media local chỉ được lưu trong .data/media của project.");
  }
  return path.join(process.cwd(), ".data", "media");
}

function assertSafeStorageKey(storageKey: string) {
  if (!/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+\/[a-f0-9-]+\.(webp|mp3|wav|ogg)$/.test(storageKey)) {
    throw new MediaStorageConfigurationError("Storage key không hợp lệ.");
  }
}

function assertLocalStorageEnabled() {
  const provider = process.env.MEDIA_STORAGE || (process.env.NODE_ENV === "production" ? "" : "local");
  if (provider !== "local" || process.env.NODE_ENV === "production") {
    throw new MediaStorageConfigurationError(
      "Upload production chưa được cấu hình. Hãy kết nối Cloudflare R2 hoặc S3 trước khi sử dụng.",
    );
  }
}

function resolveLocalPath(storageKey: string) {
  assertSafeStorageKey(storageKey);
  const root = localRoot();
  const target = path.join(root, storageKey);
  if (!target.startsWith(`${root}${path.sep}`)) {
    throw new MediaStorageConfigurationError("Đường dẫn media không hợp lệ.");
  }
  return target;
}

const localProvider: MediaStorageProvider = {
  name: "local",
  async write(storageKey, buffer) {
    const target = resolveLocalPath(storageKey);
    await mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
    await writeFile(target, buffer, { mode: 0o600, flag: "wx" });
  },
  async read(storageKey) {
    return readFile(resolveLocalPath(storageKey));
  },
  async delete(storageKey) {
    try {
      await unlink(resolveLocalPath(storageKey));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  },
};

export function getMediaStorageProvider(): MediaStorageProvider {
  assertLocalStorageEnabled();
  return localProvider;
}

export function ensureMediaStorageReady() {
  getMediaStorageProvider();
}

export async function writeMediaObject(storageKey: string, buffer: Buffer) {
  return getMediaStorageProvider().write(storageKey, buffer);
}

export async function readMediaObject(storageKey: string) {
  return getMediaStorageProvider().read(storageKey);
}

export async function deleteMediaObject(storageKey: string) {
  return getMediaStorageProvider().delete(storageKey);
}
