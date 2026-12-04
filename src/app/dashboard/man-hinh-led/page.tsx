import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getLedTemplate } from "@/lib/presentation-document";
import { safePresentation } from "@/lib/presentation-service";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
export const metadata: Metadata = { title: "Màn hình LED của tôi", robots: { index: false, follow: false } };
export default async function LedDashboardPage() {
  const session = await auth(); if (!session?.user?.id) redirect('/dang-nhap');
  const rows = await prisma.presentationProject.findMany({ where: { ownerId: session.user.id }, orderBy: { updatedAt: 'desc' } });
  return <><SiteHeader /><main id="noi-dung-chinh" className="min-h-[75vh] bg-[#f7f3f4] px-4 pb-16 pt-36 sm:px-6"><div className="mx-auto max-w-5xl"><Link href="/dashboard" className="text-sm text-[#746970]">← Quản lý thiệp cưới</Link><div className="mt-5 flex flex-wrap items-center justify-between gap-4"><h1 className="font-heading text-4xl">Màn hình LED của tôi</h1><Link href="/man-hinh-led" className="inline-flex min-h-12 items-center rounded-full bg-brand-contrast px-6 text-sm font-semibold text-white">+ Tạo thiết kế LED</Link></div><p className="mt-4 text-sm leading-6 text-[#746970]">Mỗi thiết kế có link riêng. Thông tin lấy từ thiệp được lưu thành bản sao độc lập.</p><div className="mt-8 grid gap-4">{rows.length === 0 && <div className="rounded-3xl border border-dashed border-black/15 bg-white p-8"><h2 className="font-heading text-2xl">Sân khấu đang chờ hai bạn</h2><p className="mt-3 text-sm text-[#746970]">Chọn một mẫu LED, điền tên và ngày cưới để bắt đầu. Bạn không cần có thiệp cưới trước.</p></div>}{rows.map(row => { const p = safePresentation(row); return <article key={p.id} className="flex min-w-0 flex-wrap items-center justify-between gap-5 rounded-3xl border border-black/10 bg-white p-6"><div className="min-w-0"><h2 className="break-words font-heading text-xl">{p.title}</h2><p className="mt-2 text-sm text-[#746970]">{getLedTemplate(p.templateKey)?.name} · {p.aspectRatio} · {p.status === 'PUBLISHED' ? 'Đang công khai' : p.status === 'EXPIRED' ? 'Đã hết hạn' : p.status === 'UNPUBLISHED' ? 'Đã tạm ẩn' : 'Bản nháp'}</p></div><div className="flex flex-wrap gap-2"><Link href={`/tao-man-hinh-led/${p.templateKey}?project=${p.id}`} className="inline-flex min-h-11 items-center rounded-full bg-[#241e21] px-5 text-sm font-semibold text-white">Chỉnh sửa LED</Link>{p.status === 'PUBLISHED' && <Link href={`/trinh-chieu/led/${p.publicSlug}`} target="_blank" className="inline-flex min-h-11 items-center rounded-full border border-black/15 px-5 text-sm font-semibold">Trình chiếu</Link>}</div></article>; })}</div></div></main><SiteFooter /></>;
}
