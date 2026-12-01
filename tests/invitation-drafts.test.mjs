import assert from "node:assert/strict";
import test from "node:test";
import {
  DRAFT_STORAGE_KEY,
  DraftStorageIntegrityError,
  createDraft,
  isValidCalendarDate,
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
  assert.equal(storage.getItem(DRAFT_STORAGE_KEY).includes("Minh Khôi"), true);
  assert.equal(storage.getItem(DRAFT_STORAGE_KEY).includes("Gia đình bác Minh"), false);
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

test("validation chặn ngày không tồn tại trong lịch", () => {
  assert.equal(isValidCalendarDate("2028-02-29"), true);
  assert.equal(isValidCalendarDate("2027-02-29"), false);
  assert.equal(isValidCalendarDate("2027-04-31"), false);

  const data = requireDemo("tinh-yeu-toi-gian");
  data.events[0].date = "2027-02-29";
  const issues = validateInvitationData(data, true);
  assert.ok(issues.some((issue) => issue.path === "events.0.date"));
});

test("giữ nguyên bản ghi lỗi khi lưu một bản nháp hợp lệ khác", () => {
  const invalidDraft = { id: "draft-khong-hop-le", data: { groom: "Dữ liệu cần cứu" } };
  const storage = createMemoryStorage(JSON.stringify({
    schemaVersion: 1,
    drafts: [invalidDraft],
  }));

  upsertDraft(storage, createDraft("tinh-yeu-toi-gian", requireDemo("tinh-yeu-toi-gian")));

  const raw = JSON.parse(storage.getItem(DRAFT_STORAGE_KEY));
  assert.ok(raw.drafts.some((draft) => draft.id === invalidDraft.id));
  assert.equal(loadDrafts(storage).corrupted, true);
});

test("không ghi đè toàn bộ storage khi JSON gốc không thể khôi phục", () => {
  const original = "{json-hong";
  const storage = createMemoryStorage(original);
  const draft = createDraft("tinh-yeu-toi-gian", requireDemo("tinh-yeu-toi-gian"));

  assert.throws(() => upsertDraft(storage, draft), DraftStorageIntegrityError);
  assert.equal(storage.getItem(DRAFT_STORAGE_KEY), original);
});

test("báo lỗi khi localStorage hết dung lượng hoặc không khả dụng", () => {
  const storage = {
    getItem() {
      return null;
    },
    setItem() {
      throw new Error("QuotaExceededError");
    },
  };

  assert.throws(() => {
    upsertDraft(
      storage,
      createDraft("tinh-yeu-toi-gian", requireDemo("tinh-yeu-toi-gian")),
    );
  }, /QuotaExceededError/);
});

test("giữ nguyên tiếng Việt và ký tự đặc biệt qua vòng lưu khôi phục", () => {
  const storage = createMemoryStorage();
  const data = requireDemo("tinh-yeu-toi-gian");
  data.groom = "Đặng Ánh 'Nguyệt' & Phúc 😊";
  const draft = createDraft("tinh-yeu-toi-gian", data);

  upsertDraft(storage, draft);

  assert.equal(loadDrafts(storage).drafts[0].data.groom, data.groom);
});
