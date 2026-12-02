import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { BrandLogo } from "@/components/site-header";
import { EmailOtpForm } from "@/components/auth/email-otp-form";

export const metadata: Metadata = {
  title: "Đăng nhập bằng Email",
  robots: { index: false, follow: false },
};

export default async function EmailSignInPage({
  searchParams,
}: {
  searchParams: Promise<{ intent?: string }>;
}) {
  const session = await auth();
  const { intent } = await searchParams;
  const isLink = intent === "link";

  if (isLink && !session?.user?.id) redirect("/dang-nhap");
  if (!isLink && session?.user?.id) redirect("/dashboard");

  return (
    <main id="noi-dung-chinh" className="grid min-h-screen place-items-center bg-[#f7f3f4] px-4 py-12">
      <section className="w-full max-w-md rounded-[32px] border border-black/[0.07] bg-white p-7 shadow-[0_28px_90px_-50px_rgba(28,23,26,0.45)] sm:p-9">
        <Link href="/" aria-label="KhoThiệp — Trang chủ" className="inline-flex"><BrandLogo /></Link>
        <p className="mt-8 text-xs font-bold uppercase tracking-[0.18em] text-brand">
          {isLink ? "Bảo mật tài khoản" : "Đăng nhập không mật khẩu"}
        </p>
        <h1 className="mt-2 font-heading text-3xl text-[#1c171a]">
          {isLink ? "Kích hoạt đăng nhập Email" : "Tiếp tục bằng Email"}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#6c6367]">
          {isLink
            ? "Chúng tôi sẽ gửi mã đến email đang gắn với tài khoản. Xác minh xong, Email và Google vẫn dùng chung một tài khoản."
            : "Nhập email để nhận mã 6 số. Mã có hiệu lực trong 5 phút và chỉ dùng được một lần."}
        </p>

        <EmailOtpForm intent={isLink ? "link" : "sign-in"} initialEmail={isLink ? session?.user?.email ?? "" : ""} />

        <Link href={isLink ? "/tai-khoan" : "/dang-nhap"} className="mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:text-brand-deep">
          ← {isLink ? "Về trang Tài khoản" : "Chọn cách đăng nhập khác"}
        </Link>
      </section>
    </main>
  );
}
