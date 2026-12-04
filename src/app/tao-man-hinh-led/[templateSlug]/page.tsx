import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getLedTemplate } from "@/lib/presentation-document";
import { safePresentation } from "@/lib/presentation-service";
import { PresentationEditor } from "@/components/presentation/presentation-editor";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
export const metadata: Metadata = { title: "Thiết kế màn hình LED", robots: { index: false, follow: false } };
export default async function LedEditorPage({ params, searchParams }: { params: Promise<{ templateSlug: string }>; searchParams: Promise<{ project?: string }> }) {
  const [{ templateSlug }, { project: id }, session] = await Promise.all([params, searchParams, auth()]);
  const template = getLedTemplate(templateSlug);
  if (!template) notFound();
  if (!session?.user?.id) redirect(`/dang-nhap?callbackUrl=${encodeURIComponent(`/tao-man-hinh-led/${templateSlug}${id ? `?project=${id}` : ''}`)}`);
  const [project, weddings] = await Promise.all([
    id ? prisma.presentationProject.findFirst({ where: { id, ownerId: session.user.id } }) : null,
    prisma.weddingProject.findMany({ where: { ownerId: session.user.id }, orderBy: { updatedAt: 'desc' }, select: { id: true, title: true } }),
  ]);
  if (id && (!project || project.templateKey !== templateSlug)) notFound();
  return <><SiteHeader /><PresentationEditor key={project?.id ?? template.key} ownerId={session.user.id} initialTemplate={template.key} initialProject={project ? safePresentation(project) : undefined} weddings={weddings} /><SiteFooter /></>;
}
