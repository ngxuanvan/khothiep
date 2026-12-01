import assert from "node:assert/strict";
import test from "node:test";
import {
  DRAFT_STORAGE_KEY,
  createDraft,
  loadDrafts,
  parseDraftEnvelope,
  upsertDraft,
  validateInvitationData,
} from "../src/lib/invitation-drafts.ts";
import { getDemoInvitationData } from "../src/lib/templates.ts";

function createMemoryStorage(initialValue) {
  const values = new Map();
  if (initialValue !== undefined) values.set(DRAFT_STORAGE_KEY, initialValue);
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

function requireDemo(slug) {
  const data = getDemoInvitationData(slug);
  assert.ok(data, `Thiếu dữ liệu minh họa cho ${slug}`);
  return data;
}

test("lưu và khôi phục nhiều bản nháp độc lập", () => {
  const storage = createMemoryStorage();
  const first = createDraft("tinh-yeu-toi-gian", requireDemo("tinh-yeu-toi-gian"), "2026-12-01T01:00:00.000Z");
  const second = createDraft("hoa-hong-ngot-ngao", requireDemo("hoa-hong-ngot-ngao"), "2026-12-01T02:00:00.000Z");

  upsertDraft(storage, first);
  upsertDraft(storage, second);

  const result = loadDrafts(storage);
  assert.equal(result.corrupted, false);
  assert.equal(result.drafts.length, 2);
  assert.deepEqual(new Set(result.drafts.map((draft) => draft.id)), new Set([first.id, second.id]));
});

test("không lưu thông tin ngân hàng vào localStorage", () => {
  const storage = createMemoryStorage();
  const draft = createDraft("do-son-truyen-thong", requireDemo("do-son-truyen-thong"));
  assert.ok(draft.data.bank);

  upsertDraft(storage, draft);

  const [restored] = loadDrafts(storage).drafts;
  assert.equal(restored.data.bank, undefined);
  assert.equal(storage.getItem(DRAFT_STORAGE_KEY).includes("accountNumber"), false);
});

test("JSON hỏng hoặc sai phiên bản không làm luồng đọc bản nháp bị lỗi", () => {
  assert.deepEqual(parseDraftEnvelope("{broken"), { drafts: [], corrupted: true });
  assert.deepEqual(parseDraftEnvelope('{"schemaVersion":999,"drafts":[]}'), {
    drafts: [],
    corrupted: true,
  });
});

test("validation chặn HTML và yêu cầu dữ liệu hoàn chỉnh khi rà soát", () => {
  const data = requireDemo("tinh-yeu-toi-gian");
  data.groom = "<script>";
  data.events[0].time = "99:99";

  const issues = validateInvitationData(data, true);
  assert.ok(issues.some((issue) => issue.path === "groom"));
  assert.ok(issues.some((issue) => issue.path === "events.0.time"));
});
