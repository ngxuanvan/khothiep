import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "node:http";
import { Readable } from "node:stream";
import { S3Client } from "@aws-sdk/client-s3";
import { createR2Provider, readR2Configuration, createR2Client } from "../src/lib/media-storage-r2.ts";
import { assertSafeStorageKey, MAX_STORED_MEDIA_BYTES, deleteUnreferencedObject, MediaStorageOperationError } from "../src/lib/media-storage-core.ts";
import { inspectOrphanMedia, maintainExpiredMetadata } from "../src/lib/infrastructure-lifecycle.ts";
import { getMediaStorageProvider, writeMediaObject } from "../src/lib/media-storage.ts";

const config = { accountId: "0".repeat(32), bucket: "isolated-test", accessKeyId: "synthetic-access", secretAccessKey: "synthetic-signing-only-not-a-real-key" };
const key = "test-owner/test-project/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.webp";

test("storage configuration rejects traversal and incomplete R2 without using ambient credentials", async () => {
  for (const unsafe of ["../x.webp", "/root/x.webp", "a/b/../../x.webp", "a/b/%2e%2e.webp", "a/b/a.svg", "a\\b\\a.webp"]) assert.throws(() => assertSafeStorageKey(unsafe));
  assert.doesNotThrow(() => assertSafeStorageKey(key));
  assert.throws(() => readR2Configuration({}));
  assert.throws(() => readR2Configuration({ R2_ACCOUNT_ID: "https://attacker.invalid" }));
  const client = createR2Client(config);
  assert.equal((await client.config.endpoint()).hostname, config.accountId + ".r2.cloudflarestorage.com");
  client.destroy();
});

test("R2 adapter integrates with an isolated S3 HTTP fake: signing, private upload, read/list, ownership guard and delete", async t => {
  const objects = new Map(), methods = [];
  const server = createServer(async (req, res) => {
    assert.match(req.headers.authorization ?? "", /^AWS4-HMAC-SHA256 /);
    assert.match(req.headers.authorization, /\/auto\/s3\/aws4_request/);
    assert.equal(req.headers["x-amz-acl"], undefined);
    methods.push(req.method);
    const url = new URL(req.url, "http://127.0.0.1"), objectKey = decodeURIComponent(url.pathname).slice(("/" + config.bucket + "/").length);
    if (url.searchParams.get("list-type") === "2") {
      const contents = [...objects].map(([k, v]) => `<Contents><Key>${k}</Key><Size>${v.body.length}</Size><LastModified>2026-01-01T00:00:00Z</LastModified></Contents>`).join("");
      res.writeHead(200, { "content-type": "application/xml" }).end(`<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><IsTruncated>false</IsTruncated>${contents}</ListBucketResult>`); return;
    }
    if (req.method === "PUT") {
      assert.equal(req.headers["if-none-match"], "*");
      assert.match(req.headers["cache-control"], /no-store/);
      if (objects.has(objectKey)) { res.writeHead(412, { "content-type": "application/xml" }).end("<Error><Code>PreconditionFailed</Code></Error>"); return; }
      const chunks = []; for await (const chunk of req) chunks.push(chunk);
      objects.set(objectKey, { body: Buffer.concat(chunks), type: req.headers["content-type"] });
      res.writeHead(200).end(); return;
    }
    if (req.method === "DELETE") { objects.delete(objectKey); res.writeHead(204).end(); return; }
    const object = objects.get(objectKey);
    if (!object) { res.writeHead(404, { "content-type": "application/xml" }).end("<Error><Code>NoSuchKey</Code></Error>"); return; }
    res.writeHead(200, { "content-type": object.type, "content-length": object.body.length }).end(object.body);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const client = new S3Client({ region: "auto", endpoint: `http://127.0.0.1:${server.address().port}`, forcePathStyle: true,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey }, maxAttempts: 1,
    requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED" });
  t.after(async () => { client.destroy(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); });
  const provider = createR2Provider(config, client), bytes = Buffer.from("synthetic normalized image");
  await provider.write(key, bytes);
  assert.deepEqual(await provider.read(key), bytes);
  await assert.rejects(provider.write(key, Buffer.from("must not overwrite")));
  assert.deepEqual(await provider.read(key), bytes);
  assert.equal((await provider.list()).objects[0].key, key);
  const references = new Set([key]);
  await assert.rejects(deleteUnreferencedObject(provider, key, async k => references.has(k)), e => e instanceof MediaStorageOperationError && e.code === "REFERENCED");
  await assert.rejects(deleteUnreferencedObject(provider, key, async () => { throw Error("DB unavailable"); }));
  assert.equal(methods.filter(m => m === "DELETE").length, 0);
  references.delete(key);
  await deleteUnreferencedObject(provider, key, async k => references.has(k));
  assert.equal(objects.size, 0);
  await assert.rejects(provider.read(key), e => e.code === "NOT_FOUND");
});

test("R2 bounds streamed bytes, destroys failed streams and rejects mismatching MIME metadata", async () => {
  let destroyed = false;
  const fake = { send: async () => ({ ContentLength: 1, ContentType: "image/webp", Body: Object.assign(Readable.from([Buffer.alloc(MAX_STORED_MEDIA_BYTES + 1)]), { _destroy(_error, callback) { destroyed = true; callback(); } }) }) };
  await assert.rejects(createR2Provider(config, fake).read(key));
  assert.equal(destroyed, true);
  const body = Readable.from([Buffer.from("x")]);
  await assert.rejects(createR2Provider(config, { send: async () => ({ Body: body, ContentLength: 1, ContentType: "text/html" }) }).read(key));
  assert.equal(body.destroyed, true);
});

test("orphan inventory is bounded and report-only, protecting referenced, young and unmanaged objects", async () => {
  const now = new Date("2026-12-04T00:00:00Z"), old = new Date("2026-10-01T00:00:00Z");
  let deletes = 0;
  const provider = { name: "r2", delete: async () => { deletes++; }, list: async () => ({ objects: [
    { key, bytes: 1, modifiedAt: old }, { key: "a/b/aa.webp", bytes: 1, modifiedAt: old },
    { key: "a/b/bb.webp", bytes: 1, modifiedAt: now }, { key: "unmanaged/notes.txt", bytes: 1, modifiedAt: old },
  ] }) };
  assert.deepEqual(await inspectOrphanMedia(provider, async k => k === key, { now }), { examined: 4, referenced: 1, young: 1, unmanaged: 1, candidates: 1, truncated: false, applied: false });
  assert.equal(deletes, 0);
  assert.equal((await inspectOrphanMedia(provider, async () => false, { now, maximumObjects: 1 })).truncated, true);
  await assert.rejects(inspectOrphanMedia(provider, async () => { throw Error("DB outage"); }, { now }));
  assert.equal(deletes, 0);
});

test("metadata lifecycle defaults to dry run and only applies the approved expired-metadata cutoff", async () => {
  let writes = 0, seen;
  const repository = { counts: async cutoff => { seen = cutoff; return { otp: 2, authRate: 3, publicRate: 4 }; }, prune: async cutoff => { writes++; seen = cutoff; return { otp: 1, authRate: 2, publicRate: 3 }; } };
  const now = new Date("2026-12-04T00:00:00Z");
  assert.equal((await maintainExpiredMetadata(repository, { now })).applied, false);
  assert.equal(writes, 0); assert.equal(seen.toISOString(), "2026-12-03T00:00:00.000Z");
  await assert.rejects(maintainExpiredMetadata(repository, { now, apply: true })); assert.equal(writes, 0);
  assert.equal((await maintainExpiredMetadata(repository, { now, apply: true, retentionApproved: true })).applied, true); assert.equal(writes, 1);
});

test("storage errors and operational logs never serialize raw SDK errors, private keys or PII", async () => {
  const original = { provider: process.env.MEDIA_STORAGE, node: process.env.NODE_ENV, warn: console.warn };
  const lines = []; process.env.MEDIA_STORAGE = "local"; process.env.NODE_ENV = "development";
  const provider = getMediaStorageProvider(), write = provider.write;
  try {
    console.warn = line => lines.push(line);
    provider.write = async () => { throw Error("secret=synthetic-credential email=private@example.test"); };
    await assert.rejects(writeMediaObject(key, Buffer.from("x")), error => !/secret|email|credential/.test(error.message));
    assert.deepEqual(lines.map(JSON.parse), [{ event: "media_write_failed", outcome: "failed" }]);
  } finally {
    provider.write = write; console.warn = original.warn;
    if (original.provider === undefined) delete process.env.MEDIA_STORAGE; else process.env.MEDIA_STORAGE = original.provider;
    if (original.node === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = original.node;
  }
});
