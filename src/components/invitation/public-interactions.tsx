"use client";

import { useRef, useState, type FormEvent } from "react";

function submissionToken(key: string) {
  try {
    const current = window.localStorage.getItem(key);
    if (current && /^[a-f0-9-]{36}$/i.test(current)) return current;
    const created = crypto.randomUUID();
    window.localStorage.setItem(key, created);
    return created;
  } catch {
    return crypto.randomUUID();
  }
}

async function postForm(url: string, body: object) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "Chưa thể gửi thông tin. Vui lòng thử lại.");
  return payload.message as string;
}

export function PublicRsvpForm({ slug }: { slug: string }) {
  const token = useRef<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [attendance, setAttendance] = useState("ATTENDING");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      const result = await postForm(`/api/public/invitations/${slug}/rsvp`, {
        clientToken: token.current ?? (token.current = submissionToken(`khothiep.rsvp.${slug}`)),
        guestName: form.get("guestName"),
        attendance,
        guestCount: attendance === "DECLINED" ? 0 : Number(form.get("guestCount")),
        message: form.get("message"),
      });
      setMessage(result);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Chưa thể gửi xác nhận.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="invite-demo-form invite-public-form" onSubmit={onSubmit}>
      <label>
        Tên khách mời
        <input name="guestName" autoComplete="name" maxLength={120} placeholder="Nhập tên của bạn" required />
      </label>
      <fieldset>
        <legend>Bạn có thể tham dự không?</legend>
        <label className="invite-radio"><input type="radio" name="attendance" value="ATTENDING" checked={attendance === "ATTENDING"} onChange={(event) => setAttendance(event.target.value)} />Mình sẽ tham dự</label>
        <label className="invite-radio"><input type="radio" name="attendance" value="DECLINED" checked={attendance === "DECLINED"} onChange={(event) => setAttendance(event.target.value)} />Mình xin phép vắng mặt</label>
      </fieldset>
      {attendance === "ATTENDING" && <label>Số người tham dự<input type="number" name="guestCount" inputMode="numeric" min={1} max={5} defaultValue={1} required /></label>}
      <label>Lời nhắn (không bắt buộc)<textarea name="message" rows={3} maxLength={500} placeholder="Nhắn đôi lời đến cô dâu và chú rể" /></label>
      <button type="submit" disabled={busy}>{busy ? "Đang gửi…" : "Gửi xác nhận"}</button>
      <p role="status" aria-live="polite" className="invite-demo-status">{message}</p>
    </form>
  );
}

export function PublicWishForm({ slug }: { slug: string }) {
  const token = useRef<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const result = await postForm(`/api/public/invitations/${slug}/wishes`, {
        clientToken: token.current ?? (token.current = submissionToken(`khothiep.wish.${slug}`)),
        guestName: form.get("guestName"),
        message: form.get("message"),
      });
      setMessage(result);
      formElement.reset();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Chưa thể gửi lời chúc.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="invite-demo-form invite-public-form" onSubmit={onSubmit}>
      <label>Tên của bạn<input name="guestName" autoComplete="name" maxLength={120} placeholder="Nhập tên của bạn" required /></label>
      <label>Lời chúc<textarea name="message" rows={4} maxLength={400} placeholder="Gửi đôi lời đến cô dâu và chú rể" required /></label>
      <button type="submit" disabled={busy}>{busy ? "Đang gửi…" : "Gửi lời chúc"}</button>
      <p role="status" aria-live="polite" className="invite-demo-status">{message}</p>
    </form>
  );
}
