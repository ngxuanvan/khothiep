import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, authProviderState, signIn } from "@/auth";
import { BrandLogo } from "@/components/site-header";

interface AuthEntryProps {
  mode: "sign-in" | "sign-up";
}

export async function AuthEntry({ mode }: AuthEntryProps) {
  const session = await auth();
  if (session?.user?.id) redirect("/dashboard");

  const isSignUp = mode === "sign-up";

  async function continueWithGoogle() {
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
        <h1 className="mt-2 font-heading text-3xl text-[#1c171a]">
          {isSignUp ? "Tạo tài khoản để giữ thiệp an toàn" : "Đăng nhập để tiếp tục làm thiệp"}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#6c6367]">
          {isSignUp
            ? "Đăng ký miễn phí bằng Google, sau đó chọn các bản nháp bạn muốn đồng bộ vào tài khoản."
            : "Mở lại thiệp đã lưu, tiếp tục chỉnh sửa và quản lý bản nháp trên tài khoản của bạn."}
        </p>

        {authProviderState.googleConfigured ? (
          <form action={continueWithGoogle} className="mt-8">
            <button type="submit" className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#1c171a] px-5 text-sm font-semibold text-white transition-colors hover:bg-black">
              {isSignUp ? "Đăng ký với Google" : "Tiếp tục với Google"}
            </button>
          </form>
        ) : (
          <div role="status" className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
            Đăng nhập Google chưa được cấu hình trên máy này. Hãy thêm thông tin OAuth vào file môi trường local rồi khởi động lại website.
          </div>
        )}

        <p className="mt-6 text-center text-sm text-[#6c6367]">
          {isSignUp ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
          <Link href={isSignUp ? "/dang-nhap" : "/dang-ky"} className="font-semibold text-brand hover:text-brand-deep">
            {isSignUp ? "Đăng nhập" : "Đăng ký miễn phí"}
          </Link>
        </p>
        <p className="mt-5 text-xs leading-relaxed text-[#80777b]">
          KhoThiệp không dùng mật khẩu demo và không yêu cầu bạn gửi khóa bí mật qua chat.
        </p>
        <Link href="/" className="mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:text-brand-deep">← Về trang chủ</Link>
      </section>
    </main>
  );
}
