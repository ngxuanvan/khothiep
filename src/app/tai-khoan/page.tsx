import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Tài khoản",
  robots: { index: false, follow: false },
};

export default async function AccountPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/dang-nhap");

  async function logOut() {
    "use server";
    await signOut({ redirectTo: "/" });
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
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="/dashboard" className="inline-flex min-h-11 items-center rounded-full bg-brand-contrast px-5 text-sm font-semibold text-white">Quản lý thiệp</a>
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
