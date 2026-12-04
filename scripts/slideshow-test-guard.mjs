import assert from "node:assert/strict";

// Guard every DB-aware browser script, including read-only verification clients.
// Never print the connection string or fixture session tokens on failure.
export function assertLocalSlideshowTest() {
  let database;
  try {
    database = new URL(process.env.DATABASE_URL);
  } catch {
    throw new Error("Cần cấu hình database test local trước khi chạy browser suite.");
  }
  assert.ok(
    process.env.NODE_ENV !== "production" &&
      ["127.0.0.1", "localhost"].includes(database.hostname) &&
      database.pathname === "/khothiep_dev",
    "Browser suite chỉ được chạy với khothiep_dev local.",
  );
}
