import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { PublishingManager } from "@/components/dashboard/publishing-manager";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { prisma } from "@/lib/prisma";
import { effectiveProjectStatus } from "@/lib/public-invitation";

export const metadata: Metadata = { title: "Xuất bản & khách mời", robots: { index: false, follow: false } };

type PageProps = { params: Promise<{ id: string }> };

export default async function PublishingDashboardPage({ params }: PageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/dang-nhap");
  const { id } = await params;
  const project = await prisma.weddingProject.findFirst({ where: { id, ownerId: session.user.id } });
  if (!project) notFound();

  const [rsvps, wishes] = await Promise.all([
    prisma.rsvpResponse.findMany({ where: { projectId: id }, orderBy: { updatedAt: "desc" }, select: { id: true, guestName: true, attendance: true, guestCount: true, message: true, createdAt: true, updatedAt: true } }),
    prisma.weddingWish.findMany({ where: { projectId: id }, orderBy: { updatedAt: "desc" }, select: { id: true, guestName: true, status: true, message: true, createdAt: true, updatedAt: true } }),
  ]);
  const status = effectiveProjectStatus(project.status, project.expiresAt);

  return (
    <>
      <SiteHeader />
      <PublishingManager
        initialProject={{
          id: project.id,
          title: project.title,
          templateSlug: project.templateSlug,
          status,
          publicSlug: project.publicSlug,
          revision: project.revision,
          publishedAt: project.publishedAt?.toISOString() ?? null,
          expiresAt: project.expiresAt?.toISOString() ?? null,
          seoIndexEnabled: project.seoIndexEnabled,
          wishesEnabled: project.wishesEnabled,
          rsvpEnabled: project.rsvpEnabled,
        }}
        initialRsvps={rsvps.map((item) => ({ ...item, createdAt: item.createdAt.toISOString(), updatedAt: item.updatedAt.toISOString() }))}
        initialWishes={wishes.map((item) => ({ ...item, createdAt: item.createdAt.toISOString(), updatedAt: item.updatedAt.toISOString() }))}
      />
      <SiteFooter />
    </>
  );
}
