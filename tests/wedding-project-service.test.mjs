import assert from "node:assert/strict";
import test from "node:test";
import { getDemoInvitationData } from "../src/lib/templates.ts";
import {
  importDraftsSchema,
  invitationContentSchema,
  updateProjectSchema,
} from "../src/lib/wedding-project-schema.ts";
import {
  ProjectServiceError,
  importLocalDrafts,
  requireSessionUserId,
  updateOwnedProject,
} from "../src/lib/wedding-project-service.ts";

function demoContent() {
  const value = getDemoInvitationData("tinh-yeu-toi-gian");
  assert.ok(value);
  const withoutBank = structuredClone(value);
  delete withoutBank.bank;
  return invitationContentSchema.parse({ ...withoutBank, wishes: [] });
}

function project(overrides = {}) {
  return {
    id: "project-a",
    ownerId: "user-a",
    clientDraftId: "draft-a",
    title: "Thiệp Minh & An",
    templateSlug: "tinh-yeu-toi-gian",
    templateVersion: 1,
    status: "DRAFT",
    publicSlug: null,
    seoIndexEnabled: false,
    wishesEnabled: true,
    rsvpEnabled: true,
    content: demoContent(),
    contentVersion: 1,
    revision: 2,
    createdAt: new Date("2026-12-01T00:00:00.000Z"),
    updatedAt: new Date("2026-12-01T00:00:00.000Z"),
    publishedAt: null,
    expiresAt: null,
    ...overrides,
  };
}

function repository(seed = [project()]) {
  const records = [...seed];
  return {
    records,
    async findOwned(ownerId, projectId) {
      return records.find((item) => item.ownerId === ownerId && item.id === projectId) ?? null;
    },
    async findByClientDraftId(ownerId, clientDraftId) {
      return records.find((item) => item.ownerId === ownerId && item.clientDraftId === clientDraftId) ?? null;
    },
    async create(ownerId, input) {
      const created = project({
        id: `project-${records.length + 1}`,
        ownerId,
        clientDraftId: input.clientDraftId,
        title: input.title,
        templateSlug: input.templateSlug,
        content: input.content,
        revision: 1,
      });
      records.push(created);
      return created;
    },
    async updateIfRevision(ownerId, projectId, baseRevision, input) {
      const index = records.findIndex(
        (item) => item.ownerId === ownerId && item.id === projectId && item.revision === baseRevision,
      );
      if (index < 0) return null;
      records[index] = { ...records[index], ...input, revision: records[index].revision + 1 };
      return records[index];
    },
    async deleteIfRevision() {
      return false;
    },
  };
}

test("từ chối phiên không tồn tại hoặc thiếu user id", () => {
  assert.throws(() => requireSessionUserId(null), (error) => error instanceof ProjectServiceError && error.code === "UNAUTHORIZED");
  assert.throws(() => requireSessionUserId({ user: {} }), (error) => error instanceof ProjectServiceError && error.code === "UNAUTHORIZED");
});

test("chấp nhận phiên hợp lệ và chỉ lấy user id phía server", () => {
  assert.equal(requireSessionUserId({ user: { id: "user-a", role: "USER" } }), "user-a");
});

test("người dùng B không thể đọc hoặc cập nhật project của người dùng A", async () => {
  const repo = repository();
  const input = updateProjectSchema.parse({ baseRevision: 2, title: "Tên mới" });
  await assert.rejects(
    updateOwnedProject("user-b", "project-a", input, repo),
    (error) => error instanceof ProjectServiceError && error.code === "NOT_FOUND",
  );
  assert.equal(repo.records[0].title, "Thiệp Minh & An");
});

test("import lặp lại cùng clientDraftId không tạo project thứ hai", async () => {
  const repo = repository([]);
  const draft = importDraftsSchema.parse({
    drafts: [{
      clientDraftId: "draft-unique",
      title: "Thiệp local",
      templateSlug: "tinh-yeu-toi-gian",
      content: demoContent(),
    }],
  }).drafts[0];

  const first = await importLocalDrafts("user-a", [draft], repo);
  const second = await importLocalDrafts("user-a", [draft], repo);
  assert.equal(first[0].status, "CREATED");
  assert.equal(second[0].status, "EXISTS");
  assert.equal(repo.records.length, 1);
});

test("revision cũ trả về xung đột và phiên bản server hiện tại", async () => {
  const repo = repository();
  const input = updateProjectSchema.parse({ baseRevision: 1, title: "Ghi đè sai revision" });
  await assert.rejects(
    updateOwnedProject("user-a", "project-a", input, repo),
    (error) => error instanceof ProjectServiceError && error.code === "CONFLICT" && error.project?.revision === 2,
  );
});

test("thiệp đã xuất bản không được lưu nội dung thiếu hoặc ngày giờ sai", async () => {
  const repo = repository([project({ status: "PUBLISHED" })]);
  await assert.rejects(updateOwnedProject("user-a", "project-a", { baseRevision: 2, content: { ...demoContent(), groom: "" } }, repo), (error) => error.code === "INVALID_CONTENT");
  assert.equal(repo.records[0].revision, 2);
  assert.notEqual(repo.records[0].content.groom, "");
});

test("schema từ chối field lạ, HTML và mảng vượt giới hạn", () => {
  const content = demoContent();
  assert.equal(invitationContentSchema.safeParse({ ...content, bank: { accountNumber: "123" } }).success, false);
  assert.equal(invitationContentSchema.safeParse({ ...content, groom: "<script>" }).success, false);
  assert.equal(invitationContentSchema.safeParse({ ...content, events: Array(13).fill(content.events[0]) }).success, false);
});
