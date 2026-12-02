import { cookies } from "next/headers";
import { z } from "zod";
import { auth } from "@/auth";
import { authSessionCookie } from "@/lib/auth-session";
import { getClientAddress } from "@/lib/client-address";
import {
  EmailOtpError,
  throwForVerificationError,
  verifyEmailOtp,
} from "@/lib/email-otp-service";
import { ApiRequestError, assertSameOrigin, readBoundedJson } from "@/lib/request-security";

const verifySchema = z.object({
  challengeId: z.string().uuid(),
  email: z.string().trim().email().max(254),
  code: z.string().regex(/^\d{6}$/),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const input = verifySchema.parse(await readBoundedJson(request));
    const session = await auth();
    const outcome = await verifyEmailOtp({
      ...input,
      ip: getClientAddress(request),
      sessionUserId: session?.user?.id,
    });

    if (outcome.kind === "ERROR") throwForVerificationError(outcome.code);

    if (outcome.kind === "SIGNED_IN") {
      const cookieStore = await cookies();
      cookieStore.set(authSessionCookie.name, outcome.sessionToken, {
        ...authSessionCookie.options,
        expires: outcome.expires,
      });
    }

    return Response.json({
      success: true,
      destination: outcome.kind === "LINKED" ? "/tai-khoan" : "/dashboard",
    });
  } catch (error) {
    if (error instanceof EmailOtpError || error instanceof ApiRequestError) {
      return Response.json(
        { error: error.message, code: error instanceof EmailOtpError ? error.code : "INVALID_REQUEST" },
        { status: error.status },
      );
    }
    if (error instanceof z.ZodError) {
      return Response.json({ error: "Email hoặc mã xác minh chưa hợp lệ.", code: "INVALID_REQUEST" }, { status: 400 });
    }
    return Response.json({ error: "Không thể xác minh mã lúc này." }, { status: 500 });
  }
}
