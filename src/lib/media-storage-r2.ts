import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { assertSafeStorageKey, storedContentType, MAX_STORED_MEDIA_BYTES, MediaStorageConfigurationError, MediaStorageOperationError, type MediaStorageProvider } from "./media-storage-core.ts";

export interface R2Configuration {
  accountId: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export function readR2Configuration(env: NodeJS.ProcessEnv = process.env): R2Configuration {
  const { R2_ACCOUNT_ID: accountId, R2_BUCKET: bucket, R2_ACCESS_KEY_ID: accessKeyId, R2_SECRET_ACCESS_KEY: secretAccessKey } = env;
  if (!accountId || !/^[a-f0-9]{32}$/.test(accountId) || !bucket ||
      !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket) || !accessKeyId?.trim() || !secretAccessKey?.trim()) {
    throw new MediaStorageConfigurationError("Cloudflare R2 chưa được cấu hình đầy đủ.");
  }
  return { accountId, bucket, accessKeyId, secretAccessKey };
}

export function createR2Client(config: R2Configuration) {
  return new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
    maxAttempts: 2,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    requestHandler: { connectionTimeout: 3000, requestTimeout: 15000 },
  });
}

export function createR2Provider(config: R2Configuration, client = createR2Client(config)): MediaStorageProvider {
  return {
    name: "r2",
    async write(key, buffer) {
      assertSafeStorageKey(key);
      if (!buffer.length || buffer.length > MAX_STORED_MEDIA_BYTES) throw new MediaStorageOperationError("UNAVAILABLE");
      await client.send(new PutObjectCommand({ Bucket: config.bucket, Key: key, Body: buffer,
        ContentType: storedContentType(key), ContentLength: buffer.length,
        CacheControl: "private, no-store, max-age=0", IfNoneMatch: "*" }), { abortSignal: AbortSignal.timeout(20000) });
      // No ACL/public URL is ever created. SigV4 credentials stay on the server.
    },
    async read(key) {
      assertSafeStorageKey(key);
      let result;
      try { result = await client.send(new GetObjectCommand({ Bucket: config.bucket, Key: key }), { abortSignal: AbortSignal.timeout(20000) }); }
      catch (error) {
        if (typeof error === "object" && error && "name" in error && (error.name === "NoSuchKey" || error.name === "NotFound")) throw new MediaStorageOperationError("NOT_FOUND");
        throw error;
      }
      const body = result.Body;
      if (!body || result.ContentLength === undefined || result.ContentLength < 0 || result.ContentLength > MAX_STORED_MEDIA_BYTES ||
          result.ContentType !== storedContentType(key)) {
        if (body && "destroy" in body && typeof body.destroy === "function") body.destroy();
        throw new MediaStorageOperationError("UNAVAILABLE");
      }
      const chunks: Buffer[] = [];
      let bytes = 0;
      try {
        for await (const chunk of body as AsyncIterable<Uint8Array>) {
          bytes += chunk.byteLength;
          if (bytes > MAX_STORED_MEDIA_BYTES) throw new MediaStorageOperationError("UNAVAILABLE");
          chunks.push(Buffer.from(chunk));
        }
        if (bytes !== result.ContentLength) throw new MediaStorageOperationError("UNAVAILABLE");
        return Buffer.concat(chunks, bytes);
      } finally {
        if ("destroy" in body && typeof body.destroy === "function") body.destroy();
      }
    },
    async delete(key) {
      assertSafeStorageKey(key);
      await client.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: key }), { abortSignal: AbortSignal.timeout(20000) });
    },
    async list(cursor) {
      const page = await client.send(new ListObjectsV2Command({ Bucket: config.bucket, MaxKeys: 100, ContinuationToken: cursor }), { abortSignal: AbortSignal.timeout(20000) });
      if (page.IsTruncated && !page.NextContinuationToken) throw new MediaStorageOperationError("UNAVAILABLE");
      return { objects: (page.Contents ?? []).flatMap(object => object.Key && object.LastModified && object.Size !== undefined
        ? [{ key: object.Key, bytes: object.Size, modifiedAt: object.LastModified }] : []), cursor: page.IsTruncated ? page.NextContinuationToken : undefined };
    },
  };
}
