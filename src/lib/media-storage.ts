import { mkdir, readFile, unlink, writeFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { createR2Provider, readR2Configuration } from "./media-storage-r2.ts";
import { assertSafeStorageKey, deleteUnreferencedObject, MediaStorageConfigurationError, MediaStorageOperationError, type MediaStorageProvider } from "./media-storage-core.ts";
import { reportOperationalFailure } from "./operational-events.ts";
export { MediaStorageConfigurationError, MediaStorageOperationError } from "./media-storage-core.ts";
export type { MediaStorageProvider } from "./media-storage-core.ts";

function localRoot() {
  const configured = process.env.MEDIA_LOCAL_ROOT || ".data/media";
  if (configured !== ".data/media") {
    throw new MediaStorageConfigurationError("Media local chỉ được lưu trong .data/media của project.");
  }
  return path.join(process.cwd(), ".data", "media");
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
  async list(cursor) {
    if (cursor) assertSafeStorageKey(cursor);
    const objects = [];
    const directories = async (directory: string) => {
      try { return (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0); }
      catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
    };
    const root = localRoot();
    for (const owner of await directories(root)) {
      if (!owner.isDirectory()) continue;
      for (const project of await directories(path.join(root, owner.name))) {
        if (!project.isDirectory()) continue;
        for (const file of await directories(path.join(root, owner.name, project.name))) {
          if (!file.isFile()) continue; // Never follow symlinks in an inventory.
          const key = `${owner.name}/${project.name}/${file.name}`;
          try { assertSafeStorageKey(key); } catch { continue; }
          if (cursor && key <= cursor) continue;
          if (objects.length === 100) return { objects, cursor: objects.at(-1)!.key };
          const info = await stat(resolveLocalPath(key));
          objects.push({ key, bytes: info.size, modifiedAt: info.mtime });
        }
      }
    }
    return { objects };
  },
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

let r2Cache: { configuration: string; provider: MediaStorageProvider } | undefined;

export function getMediaStorageProvider(): MediaStorageProvider {
  if (process.env.MEDIA_STORAGE === "r2") {
    const config = readR2Configuration();
    const configuration = JSON.stringify(config);
    if (r2Cache?.configuration !== configuration) r2Cache = { configuration, provider: createR2Provider(config) };
    return r2Cache.provider;
  }
  assertLocalStorageEnabled();
  return localProvider;
}

export function ensureMediaStorageReady() {
  getMediaStorageProvider();
}

export async function writeMediaObject(storageKey: string, buffer: Buffer) {
  try { return await getMediaStorageProvider().write(storageKey, buffer); }
  catch (error) { reportOperationalFailure("media_write_failed"); throw sanitizedStorageError(error); }
}

export async function readMediaObject(storageKey: string) {
  try { return await getMediaStorageProvider().read(storageKey); }
  catch (error) { reportOperationalFailure("media_read_failed"); throw sanitizedStorageError(error); }
}

export async function deleteMediaObject(storageKey: string) {
  try {
    const { prisma } = await import("./prisma.ts");
    return await deleteUnreferencedObject(getMediaStorageProvider(), storageKey, async key => {
      const counts = await Promise.all([prisma.mediaAsset.count({ where: { storageKey: key } }), prisma.slideshowAsset.count({ where: { storageKey: key } })]);
      return counts.some(count => count > 0);
    });
  } catch (error) { reportOperationalFailure("media_delete_failed"); throw sanitizedStorageError(error); }
}

function sanitizedStorageError(error: unknown) {
  if (error instanceof MediaStorageConfigurationError || error instanceof MediaStorageOperationError) return error;
  if (typeof error === "object" && error && "code" in error && error.code === "ENOENT") return new MediaStorageOperationError("NOT_FOUND");
  return new MediaStorageOperationError("UNAVAILABLE");
}
