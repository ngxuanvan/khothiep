import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getSlideshowTemplate } from "@/lib/slideshow-document";
import { safeSlideshow } from "@/lib/slideshow-service";
import { SlideshowEditor } from "@/components/slideshow/slideshow-editor";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
export const metadata = { title: "Thiết kế slide ảnh cưới", robots: { index: false, follow: false } };
export default async function EditorPage({ params, searchParams }: {
    params: Promise<{
        templateSlug: string;
    }>;
    searchParams: Promise<{
        project?: string;
    }>;
}) { const [{ templateSlug }, { project: id }, session] = await Promise.all([params, searchParams, auth()]); const template = getSlideshowTemplate(templateSlug); if (!template)
    notFound(); if (!session?.user?.id)
    redirect(`/dang-nhap?callbackUrl=${encodeURIComponent(`/tao-slide-anh-cuoi/${template.key}${id ? `?project=${id}` : ""}`)}`); const row = id ? await prisma.slideshowProject.findFirst({ where: { id, ownerId: session.user.id }, include: { assets: { orderBy: { createdAt: "asc" } } } }) : null; if (id && !row)
    notFound(); if (row && row.templateKey !== template.key)
    redirect(`/tao-slide-anh-cuoi/${row.templateKey}?project=${row.id}`); return <><SiteHeader /><SlideshowEditor key={row?.id ?? template.key} initialTemplate={template.key} initialRecord={row ? safeSlideshow(row) : undefined}/><SiteFooter /></>; }
