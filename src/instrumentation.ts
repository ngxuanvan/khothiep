import type { Instrumentation } from "next";
import { reportOperationalFailure } from "./lib/operational-events";

export const onRequestError: Instrumentation.onRequestError = () => {
  // Never serialize the error, URL, cookies, query, headers or render payload.
  reportOperationalFailure("server_request_failed");
};
