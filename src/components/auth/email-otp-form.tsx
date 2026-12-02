"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface EmailOtpFormProps {
  intent: "sign-in" | "link";
  initialEmail?: string;
}

interface ApiResult {
  error?: string;
  challengeId?: string;
  expiresInSeconds?: number;
  resendAfterSeconds?: number;
  destination?: string;
}

export function EmailOtpForm({ intent, initialEmail = "" }: EmailOtpFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [challengeId, setChallengeId] = useState<string>();
  const [expiresAt, setExpiresAt] = useState<number>();
  const [resendAt, setResendAt] = useState<number>();
  const [now, setNow] = useState(() => Date.now());
  const [message, setMessage] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!challengeId) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [challengeId]);

  const expired = Boolean(expiresAt && now >= expiresAt);
  const resendSeconds = resendAt ? Math.max(0, Math.ceil((resendAt - now) / 1000)) : 0;

  async function sendCode() {
    setPending(true);
    setError(undefined);
    setMessage(undefined);
    try {
      const response = await fetch("/api/auth/email-otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          purpose: intent === "link" ? "LINK_EMAIL" : "SIGN_IN",
        }),
      });
      const result = (await response.json()) as ApiResult;
      if (!response.ok || !result.challengeId) {
        setError(result.error || "Chưa thể gửi mã xác minh. Vui lòng thử lại.");
        return;
      }
      const sentAt = Date.now();
      setChallengeId(result.challengeId);
      setExpiresAt(sentAt + (result.expiresInSeconds ?? 300) * 1000);
      setResendAt(sentAt + (result.resendAfterSeconds ?? 60) * 1000);
      setCode("");
      setNow(sentAt);
      setMessage("Mã 6 số đã được gửi. Hãy kiểm tra cả thư rác nếu chưa thấy email.");
    } catch {
      setError("Không thể kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setPending(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!challengeId || expired) {
      await sendCode();
      return;
    }

    setPending(true);
    setError(undefined);
    try {
      const response = await fetch("/api/auth/email-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, challengeId }),
      });
      const result = (await response.json()) as ApiResult;
      if (!response.ok) {
        setError(result.error || "Mã xác minh chưa đúng.");
        return;
      }
      router.push(result.destination || (intent === "link" ? "/tai-khoan" : "/dashboard"));
      router.refresh();
    } catch {
      setError("Không thể kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
      <div>
        <label htmlFor="email" className="text-sm font-semibold text-[#302a2d]">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          disabled={Boolean(challengeId) || pending || intent === "link"}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="ban@example.com"
          className="mt-2 min-h-12 w-full rounded-2xl border border-black/10 bg-white px-4 text-base outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10 disabled:bg-[#f4f1f2]"
        />
      </div>

      {challengeId && !expired ? (
        <div>
          <label htmlFor="code" className="text-sm font-semibold text-[#302a2d]">Mã xác minh 6 số</label>
          <input
            id="code"
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            autoFocus
            disabled={pending}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            className="mt-2 min-h-14 w-full rounded-2xl border border-black/10 px-4 text-center text-2xl font-bold tracking-[0.35em] outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10"
          />
          <p className="mt-2 text-xs text-[#7a7276]">Mã hết hạn sau {Math.max(0, Math.ceil(((expiresAt ?? now) - now) / 1000))} giây.</p>
        </div>
      ) : null}

      {expired ? (
        <p role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          Mã đã hết hạn. Vui lòng gửi mã mới.
        </p>
      ) : null}
      {message ? <p role="status" aria-live="polite" className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900">{message}</p> : null}
      {error ? <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-800">{error}</p> : null}

      <button
        type="submit"
        disabled={pending || !email || (Boolean(challengeId) && !expired && code.length !== 6)}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-deep disabled:cursor-not-allowed disabled:opacity-55"
      >
        {pending ? "Đang xử lý…" : challengeId && !expired ? "Xác minh và tiếp tục" : "Gửi mã xác minh"}
      </button>

      {challengeId && !expired ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <button
            type="button"
            disabled={pending || resendSeconds > 0}
            onClick={sendCode}
            className="min-h-11 font-semibold text-brand disabled:text-[#9b9296]"
          >
            {resendSeconds > 0 ? `Gửi lại sau ${resendSeconds}s` : "Gửi lại mã"}
          </button>
          {intent !== "link" ? (
            <button
              type="button"
              className="min-h-11 text-[#6c6367] underline-offset-4 hover:underline"
              onClick={() => {
                setChallengeId(undefined);
                setCode("");
                setError(undefined);
                setMessage(undefined);
              }}
            >
              Đổi email
            </button>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}
