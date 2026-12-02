import { z } from "zod";
import { auth } from "@/auth";
import { getClientAddress } from "@/lib/client-address";
import { EmailOtpError, requestEmailOtp } from "@/lib/email-otp-service";
import { ApiRequestError, assertSameOrigin, readBoundedJson } from "@/lib/request-security";

const requestSchema = z.object({
  email: z.string().trim().email().max(254),
  purpose: z.enum(["SIGN_IN", "LINK_EMAIL"]).default("SIGN_IN"),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const input = requestSchema.parse(await readBoundedJson(request));
    const session = await auth();
    const result = await requestEmailOtp({
      ...input,
      ip: getClientAddress(request),
      sessionUserId: session?.user?.id,
    });
    return Response.json({
      message: "Nếu địa chỉ có thể nhận thư, mã xác minh đã được gửi.",
      ...result,
    });
  } catch (error) {
    if (error instanceof EmailOtpError || error instanceof ApiRequestError) {
      return Response.json(
        { error: error.message, code: error instanceof EmailOtpError ? error.code : "INVALID_REQUEST" },
        { status: error.status },
      );
    }
    if (error instanceof z.ZodError) {
      return Response.json({ error: "Email chưa đúng định dạng.", code: "INVALID_REQUEST" }, { status: 400 });
    }
    return Response.json({ error: "Không thể gửi mã xác minh lúc này." }, { status: 500 });
  }
}
