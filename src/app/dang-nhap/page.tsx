import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, authProviderState, signIn } from "@/auth";
import { BrandLogo } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Đăng nhập",
  robots: { index: false, follow: false },
};

export default async function SignInPage() {
  const session = await auth();
  if (session?.user?.id) redirect("/dashboard");

  async function signInWithGoogle() {
    "use server";
    await signIn("google", { redirectTo: "/dashboard" });
  }

  return (
    <main id="noi-dung-chinh" className="grid min-h-screen place-items-center bg-[#f7f3f4] px-4 py-12">
      <section className="w-full max-w-md rounded-[32px] border border-black/[0.07] bg-white p-7 shadow-[0_28px_90px_-50px_rgba(28,23,26,0.45)] sm:p-9">
        <Link href="/" aria-label="KhoThiệp — Trang chủ" className="inline-flex">
          <BrandLogo />
        </Link>
        <p className="mt-8 text-xs font-bold uppercase tracking-[0.18em] text-brand">Tài khoản KhoThiệp</p>
        <h1 className="mt-2 font-heading text-3xl text-[#1c171a]">Đăng nhập để giữ thiệp an toàn</h1>
        <p className="mt-3 text-sm leading-relaxed text-[#6c6367]">
          Đồng bộ bản nháp từ trình duyệt vào tài khoản và tiếp tục chỉnh sửa trên thiết bị của bạn.
        </p>

        {authProviderState.googleConfigured ? (
          <form action={signInWithGoogle} className="mt-8">
            <button type="submit" className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#1c171a] px-5 text-sm font-semibold text-white transition-colors hover:bg-black">
              Tiếp tục với Google
            </button>
          </form>
        ) : (
          <div role="status" className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
            Đăng nhập Google chưa được cấu hình trên máy này. Hãy thêm thông tin OAuth vào file môi trường local rồi khởi động lại website.
          </div>
        )}

        <p className="mt-6 text-xs leading-relaxed text-[#80777b]">
          KhoThiệp không dùng mật khẩu demo và không yêu cầu bạn gửi khóa bí mật qua chat.
        </p>
        <Link href="/" className="mt-6 inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:text-brand-deep">← Về trang chủ</Link>
      </section>
    </main>
  );
}
