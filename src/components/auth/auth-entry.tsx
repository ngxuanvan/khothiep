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
            ? "Đăng ký miễn phí bằng Email hoặc Google, sau đó chọn các bản nháp bạn muốn đồng bộ vào tài khoản."
            : "Mở lại thiệp đã lưu, tiếp tục chỉnh sửa và quản lý bản nháp trên tài khoản của bạn."}
        </p>

        <Link
          href="/dang-nhap/email"
          className="mt-8 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-deep"
        >
          Tiếp tục bằng Email
        </Link>

        <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-[0.14em] text-[#91888d]" aria-hidden="true">
          <span className="h-px flex-1 bg-black/10" />
          hoặc
          <span className="h-px flex-1 bg-black/10" />
        </div>

        {authProviderState.googleConfigured ? (
          <form action={continueWithGoogle}>
            <button type="submit" className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#1c171a] px-5 text-sm font-semibold text-white transition-colors hover:bg-black disabled:cursor-wait disabled:opacity-70">
              {isSignUp ? "Đăng ký với Google" : "Tiếp tục với Google"}
            </button>
          </form>
        ) : (
          <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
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
          KhoThiệp không dùng mật khẩu. Mã Email chỉ có hiệu lực trong 5 phút và dùng được một lần.
        </p>
        <Link href="/" className="mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:text-brand-deep">← Về trang chủ</Link>
      </section>
    </main>
  );
}
