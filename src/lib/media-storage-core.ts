export class MediaStorageConfigurationError extends Error {
  constructor(message = "Kho lưu trữ media chưa được cấu hình đúng.") {
    super(message);
    this.name = "MediaStorageConfigurationError";
  }
}

export class MediaStorageOperationError extends Error {
  readonly code: "UNAVAILABLE" | "NOT_FOUND" | "REFERENCED";
  constructor(code: "UNAVAILABLE" | "NOT_FOUND" | "REFERENCED") {
    super(code === "NOT_FOUND" ? "Media không còn khả dụng." : code === "REFERENCED"
      ? "Media vẫn đang được sử dụng; chưa thể xóa." : "Kho lưu trữ media tạm thời không khả dụng.");
    this.name = "MediaStorageOperationError";
    this.code = code;
  }
}

export interface StoredObject {
  key: string;
  bytes: number;
  modifiedAt: Date;
}

export interface MediaStorageProvider {
  readonly name: "local" | "r2";
  write(storageKey: string, buffer: Buffer): Promise<void>;
  read(storageKey: string): Promise<Buffer>;
  delete(storageKey: string): Promise<void>;
  list?(cursor?: string): Promise<{ objects: StoredObject[]; cursor?: string }>;
}

export const MAX_STORED_MEDIA_BYTES = 20 * 1024 * 1024;

export function assertSafeStorageKey(key: string) {
  if (!/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+\/[a-f0-9-]+\.(webp|mp3|wav|ogg)$/.test(key)) {
    throw new MediaStorageConfigurationError("Storage key không hợp lệ.");
  }
}

export function storedContentType(key: string) {
  assertSafeStorageKey(key);
  const types: Record<string, string> = { webp: "image/webp", mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg" };
  return types[key.split(".").at(-1)!];
}

export async function deleteUnreferencedObject(
  provider: MediaStorageProvider,
  key: string,
  isReferenced: (key: string) => Promise<boolean>,
) {
  assertSafeStorageKey(key);
  // Lookup errors deliberately propagate: a DB outage must never authorize deletion.
  if (await isReferenced(key)) throw new MediaStorageOperationError("REFERENCED");
  await provider.delete(key);
}
