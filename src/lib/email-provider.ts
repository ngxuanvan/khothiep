interface OtpEmail {
  to: string;
  code: string;
  expiresInMinutes: number;
}

export class EmailDeliveryError extends Error {
  constructor(message = "Không thể gửi email xác minh lúc này.") {
    super(message);
    this.name = "EmailDeliveryError";
  }
}

export function isEmailDeliveryConfigured() {
  return Boolean(
    process.env.EMAIL_PROVIDER === "resend" &&
      process.env.RESEND_API_KEY &&
      process.env.EMAIL_FROM,
  );
}

export async function sendOtpEmail({ to, code, expiresInMinutes }: OtpEmail) {
  if (!isEmailDeliveryConfigured()) throw new EmailDeliveryError();

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [to],
      subject: "Mã xác minh KhoThiệp",
      text: `Mã xác minh KhoThiệp của bạn là ${code}. Mã có hiệu lực trong ${expiresInMinutes} phút. Nếu bạn không yêu cầu mã này, hãy bỏ qua email.`,
      html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#241f22"><h1 style="font-size:22px">Mã xác minh KhoThiệp</h1><p>Dùng mã sau để tiếp tục:</p><p style="font-size:32px;font-weight:700;letter-spacing:8px">${code}</p><p>Mã có hiệu lực trong ${expiresInMinutes} phút và chỉ dùng được một lần.</p><p>Nếu bạn không yêu cầu mã này, hãy bỏ qua email.</p></div>`,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) throw new EmailDeliveryError();
}
