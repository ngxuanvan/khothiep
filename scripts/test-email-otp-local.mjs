import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";

if (process.env.NODE_ENV === "production") {
  throw new Error("Script kiểm thử OTP local không được chạy trong production.");
}

const appOrigin = "http://127.0.0.1:3000";
const mailpitOrigin = process.env.MAILPIT_URL || "http://127.0.0.1:8025";
const prisma = new PrismaClient();

function cookieValues(headers) {
  if (typeof headers.getSetCookie === "function") return headers.getSetCookie();
  const combined = headers.get("set-cookie");
  return combined ? [combined] : [];
}

function mergeCookies(jar, headers) {
  for (const value of cookieValues(headers)) {
    const [pair] = value.split(";", 1);
    const separator = pair.indexOf("=");
    if (separator < 1) continue;
    const name = pair.slice(0, separator);
    const cookieValue = pair.slice(separator + 1);
    if (cookieValue) jar.set(name, cookieValue);
    else jar.delete(name);
  }
}

function cookieHeader(jar) {
  return [...jar.entries()].map(([name, value]) => `${name}=${value}`).join("; ");
}

async function appRequest(path, options = {}, jar = new Map()) {
  const headers = new Headers(options.headers);
  headers.set("Origin", appOrigin);
  if (jar.size) headers.set("Cookie", cookieHeader(jar));
  const response = await fetch(`${appOrigin}${path}`, {
    ...options,
    headers,
    redirect: "manual",
  });
  mergeCookies(jar, response.headers);
  return response;
}

async function postJson(path, body, jar) {
  const response = await appRequest(
    path,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    jar,
  );
  const payload = await response.json();
  assert.equal(response.ok, true, payload.error || `HTTP ${response.status}`);
  return payload;
}

async function readLatestOtp(expectedEmail) {
  const response = await fetch(`${mailpitOrigin}/api/v1/message/latest`);
  assert.equal(response.ok, true, "Không đọc được email mới nhất từ Mailpit.");
  const message = await response.json();
  assert.equal(
    JSON.stringify(message.To).toLowerCase().includes(expectedEmail.toLowerCase()),
    true,
    "Email mới nhất trong Mailpit không đúng người nhận mong đợi.",
  );
  const match = String(message.Text || "").match(/\b\d{6}\b/);
  assert.ok(match, "Email Mailpit không chứa mã OTP 6 số.");
  return match[0];
}

async function requestAndVerify(email, purpose, jar) {
  const requested = await postJson(
    "/api/auth/email-otp/request",
    { email, purpose },
    jar,
  );
  assert.match(requested.challengeId, /^[0-9a-f-]{36}$/i);
  assert.equal("code" in requested, false, "API không được trả OTP về client.");

  const code = await readLatestOtp(email);
  const verified = await postJson(
    "/api/auth/email-otp/verify",
    { email, code, challengeId: requested.challengeId },
    jar,
  );
  return { requested, verified, code };
}

async function assertReplayRejected(email, challengeId, code, jar) {
  const response = await appRequest(
    "/api/auth/email-otp/verify",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code, challengeId }),
    },
    jar,
  );
  const payload = await response.json();
  assert.equal(response.status, 400);
  assert.equal(payload.code, "USED");
}

async function signOut(jar) {
  const csrfResponse = await appRequest("/api/auth/csrf", {}, jar);
  assert.equal(csrfResponse.ok, true);
  const { csrfToken } = await csrfResponse.json();
  const response = await appRequest(
    "/api/auth/signout",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ csrfToken, callbackUrl: appOrigin }).toString(),
    },
    jar,
  );
  assert.ok(response.status === 200 || response.status === 302);
}

async function testNewEmailAccount() {
  const email = `otp-local-${randomUUID()}@example.test`;
  const jar = new Map();
  const rateIdsBefore = new Set(
    (await prisma.authRateLimit.findMany({ select: { id: true } })).map((row) => row.id),
  );
  let challengeId;

  try {
    const result = await requestAndVerify(email, "SIGN_IN", jar);
    challengeId = result.requested.challengeId;
    assert.equal(result.verified.destination, "/dashboard");
    await assertReplayRejected(email, challengeId, result.code, jar);

    const sessionResponse = await appRequest("/api/auth/session", {}, jar);
    const session = await sessionResponse.json();
    assert.ok(session.user?.email === email, "Session Email OTP không đúng tài khoản test.");

    const user = await prisma.user.findUnique({ where: { email } });
    assert.ok(user?.emailOtpEnabledAt);

    await signOut(jar);
    const signedOutResponse = await appRequest("/api/auth/session", {}, jar);
    const signedOutSession = await signedOutResponse.json();
    assert.equal(signedOutSession, null);

    process.stdout.write("PASS: tạo tài khoản Email OTP, tạo database session và đăng xuất.\n");
  } finally {
    if (challengeId) {
      await prisma.emailOtpChallenge.deleteMany({ where: { id: challengeId } });
    }
    await prisma.user.deleteMany({ where: { email } });
    const newRateRows = await prisma.authRateLimit.findMany({ select: { id: true } });
    const testRateIds = newRateRows.filter((row) => !rateIdsBefore.has(row.id)).map((row) => row.id);
    if (testRateIds.length) {
      await prisma.authRateLimit.deleteMany({ where: { id: { in: testRateIds } } });
    }
  }
}

async function testLinkExistingGoogleAccount() {
  const googleAccount = await prisma.account.findFirst({
    where: { provider: "google" },
    include: {
      user: {
        include: {
          sessions: { where: { expires: { gt: new Date() } }, take: 1 },
          _count: { select: { weddingProjects: true } },
        },
      },
    },
  });
  assert.ok(googleAccount?.user.email, "Không tìm thấy Google user có email.");
  assert.ok(googleAccount.user.sessions[0], "Google user chưa có database session còn hiệu lực.");

  const userId = googleAccount.user.id;
  const accountCountBefore = await prisma.account.count({ where: { userId } });
  const projectCountBefore = googleAccount.user._count.weddingProjects;
  const jar = new Map([
    ["authjs.session-token", googleAccount.user.sessions[0].sessionToken],
  ]);

  const result = await requestAndVerify(googleAccount.user.email, "LINK_EMAIL", jar);
  assert.equal(result.verified.destination, "/tai-khoan");

  const updated = await prisma.user.findUnique({
    where: { id: userId },
    include: { _count: { select: { accounts: true, weddingProjects: true } } },
  });
  assert.ok(updated?.emailOtpEnabledAt);
  assert.equal(updated._count.accounts, accountCountBefore);
  assert.equal(updated._count.weddingProjects, projectCountBefore);

  process.stdout.write("PASS: liên kết Email OTP vào đúng Google User, giữ nguyên Account và WeddingProject.\n");
}

async function testEmailSignInForLinkedGoogleAccount() {
  const googleAccount = await prisma.account.findFirst({
    where: { provider: "google", user: { emailOtpEnabledAt: { not: null } } },
    include: { user: { include: { _count: { select: { weddingProjects: true } } } } },
  });
  assert.ok(googleAccount?.user.email, "Google user chưa liên kết Email OTP.");

  const jar = new Map();
  const projectCountBefore = googleAccount.user._count.weddingProjects;
  const result = await requestAndVerify(googleAccount.user.email, "SIGN_IN", jar);
  assert.equal(result.verified.destination, "/dashboard");

  const sessionResponse = await appRequest("/api/auth/session", {}, jar);
  const session = await sessionResponse.json();
  assert.ok(session.user?.id === googleAccount.user.id, "Email OTP không đăng nhập vào đúng Google User.");
  const projectCountAfter = await prisma.weddingProject.count({
    where: { ownerId: googleAccount.user.id },
  });
  assert.equal(projectCountAfter, projectCountBefore);

  await signOut(jar);
  process.stdout.write("PASS: Google User đăng nhập bằng Email OTP với cùng User ID và dữ liệu thiệp.\n");
}

try {
  if (process.argv.includes("--link-google")) await testLinkExistingGoogleAccount();
  else if (process.argv.includes("--login-linked-google")) await testEmailSignInForLinkedGoogleAccount();
  else await testNewEmailAccount();
} finally {
  await prisma.$disconnect();
}
