export type OtpPurpose = "SIGN_IN" | "LINK_EMAIL";
export type OtpTarget =
  | "NEW_USER"
  | "EXISTING_LINKED"
  | "EXISTING_REQUIRES_LINK"
  | "LINK_SESSION";

interface UserSnapshot {
  id: string;
  email: string | null;
  emailOtpEnabledAt: Date | null;
}

export class OtpPolicyError extends Error {
  readonly code: "UNAUTHORIZED" | "EMAIL_MISMATCH";

  constructor(code: OtpPolicyError["code"]) {
    super(code);
    this.name = "OtpPolicyError";
    this.code = code;
  }
}

export function resolveOtpTarget(input: {
  purpose: OtpPurpose;
  email: string;
  foundUser: UserSnapshot | null;
  sessionUser: UserSnapshot | null;
}): { target: OtpTarget; userId: string | null } {
  if (input.purpose === "LINK_EMAIL") {
    if (!input.sessionUser) throw new OtpPolicyError("UNAUTHORIZED");
    if (input.sessionUser.email?.toLowerCase() !== input.email) {
      throw new OtpPolicyError("EMAIL_MISMATCH");
    }
    return { target: "LINK_SESSION", userId: input.sessionUser.id };
  }

  if (!input.foundUser) return { target: "NEW_USER", userId: null };
  if (input.foundUser.emailOtpEnabledAt) {
    return { target: "EXISTING_LINKED", userId: input.foundUser.id };
  }
  return { target: "EXISTING_REQUIRES_LINK", userId: input.foundUser.id };
}

export type OtpChallengeState = "VALID" | "INVALID" | "EXPIRED" | "USED" | "LOCKED";

export function assessOtpChallenge(input: {
  now: Date;
  expiresAt: Date;
  consumedAt: Date | null;
  attempts: number;
  maxAttempts: number;
  emailMatches: boolean;
  codeMatches: boolean;
}): OtpChallengeState {
  if (input.consumedAt) return "USED";
  if (input.expiresAt.getTime() <= input.now.getTime()) return "EXPIRED";
  if (input.attempts >= input.maxAttempts) return "LOCKED";
  if (!input.emailMatches || !input.codeMatches) return "INVALID";
  return "VALID";
}

export function isRateLimitExceeded(countAfterIncrement: number, limit: number) {
  return countAfterIncrement > limit;
}
