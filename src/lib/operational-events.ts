type Event = "media_write_failed" | "media_read_failed" | "media_delete_failed" | "email_delivery_failed" | "server_request_failed" | "authentication_failed";
const events = new Set(["media_write_failed", "media_read_failed", "media_delete_failed", "email_delivery_failed", "server_request_failed", "authentication_failed"]);

// No arbitrary metadata/error objects: SDK errors and request URLs can contain
// credentials, recipient addresses, signed URLs, private keys or user content.
export function reportOperationalFailure(event: Event) {
  if (!events.has(event)) return;
  console.warn(JSON.stringify({ event, outcome: "failed" }));
}
