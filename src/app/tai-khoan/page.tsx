import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, authProviderState, signIn, signOut } from "@/auth";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Tài khoản",
  robots: { index: false, follow: false },
};

export default async function AccountPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/dang-nhap");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      emailOtpEnabledAt: true,
      accounts: { select: { provider: true } },
    },
  });
  if (!user) redirect("/dang-nhap");
  const googleLinked = user.accounts.some((account) => account.provider === "google");

  async function logOut() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  async function linkGoogle() {
    "use server";
    await signIn("google", { redirectTo: "/tai-khoan" });
  }

  return (
    <>
      <SiteHeader />
      <main id="noi-dung-chinh" className="min-h-[72vh] bg-[#f7f3f4] px-4 pb-16 pt-32 sm:pt-36">
        <section className="mx-auto max-w-2xl rounded-[32px] border border-black/[0.07] bg-white p-7 sm:p-10">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Tài khoản</p>
          <h1 className="mt-2 font-heading text-3xl text-[#1c171a]">Thông tin của bạn</h1>
          <dl className="mt-7 grid gap-5 rounded-3xl bg-[#f8f5f6] p-5 text-sm sm:grid-cols-2">
            <div><dt className="text-[#7a7276]">Tên hiển thị</dt><dd className="mt-1 font-semibold text-[#1c171a]">{session.user.name || "Chưa cập nhật"}</dd></div>
            <div><dt className="text-[#7a7276]">Email</dt><dd className="mt-1 break-all font-semibold text-[#1c171a]">{session.user.email || "Chưa có"}</dd></div>
          </dl>
          <section className="mt-7" aria-labelledby="phuong-thuc-dang-nhap">
            <h2 id="phuong-thuc-dang-nhap" className="font-heading text-2xl text-[#1c171a]">Phương thức đăng nhập</h2>
            <div className="mt-4 grid gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.08] p-4">
                <div><p className="font-semibold text-[#1c171a]">Email OTP</p><p className="mt-1 text-sm text-[#746c70]">Mã 6 số, không cần mật khẩu</p></div>
                {user.emailOtpEnabledAt ? (
                  <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">Đã liên kết</span>
                ) : session.user.email ? (
                  <Link href="/dang-nhap/email?intent=link" className="inline-flex min-h-11 items-center rounded-full border border-brand px-4 text-sm font-semibold text-brand hover:bg-brand/5">Kích hoạt Email</Link>
                ) : (
                  <span className="text-sm text-[#746c70]">Cần thêm email</span>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.08] p-4">
                <div><p className="font-semibold text-[#1c171a]">Google</p><p className="mt-1 text-sm text-[#746c70]">Đăng nhập qua tài khoản Google</p></div>
                {googleLinked ? (
                  <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">Đã liên kết</span>
                ) : authProviderState.googleConfigured ? (
                  <form action={linkGoogle}><button type="submit" className="inline-flex min-h-11 items-center rounded-full border border-brand px-4 text-sm font-semibold text-brand hover:bg-brand/5">Liên kết Google</button></form>
                ) : (
                  <span className="text-sm text-amber-800">Chưa cấu hình</span>
                )}
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#7a7276]">KhoThiệp không tự gộp hai tài khoản chỉ vì trùng email. Việc liên kết cần session đang đăng nhập và xác minh phương thức mới.</p>
          </section>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/dashboard" className="inline-flex min-h-11 items-center rounded-full bg-brand-contrast px-5 text-sm font-semibold text-white">Quản lý thiệp</Link>
            <form action={logOut}>
              <button type="submit" className="inline-flex min-h-11 items-center rounded-full border border-black/10 px-5 text-sm font-semibold text-[#1c171a] hover:bg-[#f5f1f2]">Đăng xuất</button>
            </form>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
