import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { listOwnedProjects } from "@/lib/project-repository";
import { effectiveProjectStatus } from "@/lib/public-invitation";

export const metadata: Metadata = {
  title: "Quản lý thiệp",
  robots: { index: false, follow: false },
};

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/dang-nhap");

  const projects = await listOwnedProjects(session.user.id);
  const initialProjects = projects.map((project) => ({
    id: project.id,
    clientDraftId: project.clientDraftId,
    title: project.title,
    templateSlug: project.templateSlug,
    status: effectiveProjectStatus(project.status, project.expiresAt),
    publicSlug: project.publicSlug,
    revision: project.revision,
    updatedAt: project.updatedAt.toISOString(),
  }));

  return (
    <>
      <SiteHeader />
      <DashboardClient initialProjects={initialProjects} />
      <SiteFooter />
    </>
  );
}
