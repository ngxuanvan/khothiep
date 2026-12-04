import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { safeSlideshow } from "@/lib/slideshow-service";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
export const metadata = { title: "Slide ảnh của tôi", robots: { index: false, follow: false } };
export default async function SlideshowDashboard() { const session = await auth(); if (!session?.user?.id)
    redirect("/dang-nhap?callbackUrl=%2Fdashboard%2Fslide-anh-cuoi"); const rows = (await prisma.slideshowProject.findMany({ where: { ownerId: session.user.id }, include: { assets: true }, orderBy: { updatedAt: "desc" } })).map(safeSlideshow); return <><SiteHeader /><main id="noi-dung-chinh" className="min-h-[65vh] bg-[#f7f3f4] px-4 pb-20 pt-36"><div className="mx-auto max-w-5xl"><div className="flex flex-wrap items-center justify-between gap-4"><h1 className="font-heading text-4xl">Slide ảnh của tôi</h1><Link className="inline-flex min-h-12 items-center rounded-full bg-brand-contrast px-6 font-semibold text-white" href="/slide-anh-cuoi">Tạo slide ảnh mới</Link></div>{!rows.length && <p className="mt-10 rounded-3xl bg-white p-8 text-[#746970]">Bạn chưa có slide ảnh nào. Chọn một mẫu và thêm album để bắt đầu.</p>}<ul className="mt-8 grid gap-4 sm:grid-cols-2">{rows.map(row => <li className="rounded-3xl border border-black/10 bg-white p-6" key={row.id}><h2 className="break-words font-heading text-2xl">{row.title}</h2><p className="mt-2 text-sm text-[#746970]">{row.status === "PUBLISHED" ? "Đang công khai" : row.status === "EXPIRED" ? "Đã hết hạn" : "Bản nháp hoặc tạm ẩn"}</p><Link className="mt-4 inline-flex min-h-11 items-center rounded-full border border-black/15 px-5 text-sm font-semibold" href={`/tao-slide-anh-cuoi/${row.templateKey}?project=${row.id}`}>Mở thiết kế</Link></li>)}</ul></div></main><SiteFooter /></>; }
