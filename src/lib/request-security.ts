import { productionOrigin } from "./deployment-policy.ts";
const MAX_JSON_BYTES = 512 * 1024;

export class ApiRequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
  }
}

export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) throw new ApiRequestError(403, "Yêu cầu không hợp lệ.");

  try {
    const protocol = new URL(request.url).protocol;
    const expectedOrigin = process.env.NODE_ENV === "production" ? productionOrigin() : `${protocol}//${host}`;
    if (process.env.NODE_ENV === "production" && host !== new URL(expectedOrigin).host) throw new ApiRequestError(403, "Host không hợp lệ.");
    if (new URL(origin).origin !== expectedOrigin) {
      throw new ApiRequestError(403, "Yêu cầu khác nguồn đã bị từ chối.");
    }
  } catch (error) {
    if (error instanceof ApiRequestError) throw error;
    throw new ApiRequestError(403, "Yêu cầu không hợp lệ.");
  }
}

export async function readBoundedJson(request: Request) {
  const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    throw new ApiRequestError(415, "Yêu cầu phải sử dụng định dạng JSON.");
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BYTES) {
    throw new ApiRequestError(413, "Dữ liệu gửi lên quá lớn.");
  }

  const reader = request.body?.getReader();
  if (!reader) throw new ApiRequestError(400, "Dữ liệu JSON không hợp lệ.");

  const decoder = new TextDecoder();
  let body = "";
  let receivedBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    receivedBytes += value.byteLength;
    if (receivedBytes > MAX_JSON_BYTES) {
      await reader.cancel();
      throw new ApiRequestError(413, "Dữ liệu gửi lên quá lớn.");
    }
    body += decoder.decode(value, { stream: true });
  }
  body += decoder.decode();

  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new ApiRequestError(400, "Dữ liệu JSON không hợp lệ.");
  }
}
