import { assertPublicRateLimit } from "./public-rate-limit";

export async function assertRateLimit(key: string, limit = 30, windowMs = 60_000) {
  // Shared by all application instances; a cold start cannot reset the limit.
  await assertPublicRateLimit({ action: "account-api", key, limit, windowMs });
}
