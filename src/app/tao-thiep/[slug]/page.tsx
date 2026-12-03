import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { InvitationEditor } from "@/components/editor/invitation-editor";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import {
  getDemoInvitationData,
  getTemplateBySlug,
  weddingTemplates,
} from "@/lib/templates";
import { prismaProjectRepository } from "@/lib/project-repository";
import { invitationContentSchema } from "@/lib/wedding-project-schema";
import { listOwnedMediaAssets } from "@/lib/media-service";
import { toSafeMediaAsset, type SafeMediaAsset } from "@/lib/media-assets";

interface EditorPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ project?: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return weddingTemplates.map((template) => ({ slug: template.slug }));
}

export async function generateMetadata({ params }: EditorPageProps): Promise<Metadata> {
  const { slug } = await params;
  const template = getTemplateBySlug(slug);

  return {
    title: template ? `Tạo thiệp với ${template.name}` : "Không tìm thấy mẫu thiệp",
    description: template
      ? `Chỉnh sửa nội dung và xem trước trực tiếp mẫu thiệp ${template.name}.`
      : undefined,
    robots: { index: false, follow: false },
  };
}

export default async function EditorPage({ params, searchParams }: EditorPageProps) {
  const { slug } = await params;
  const { project: projectId } = await searchParams;
  const template = getTemplateBySlug(slug);
  const demoData = getDemoInvitationData(slug);

  if (!template || !demoData) notFound();

  let initialData = demoData;
  let serverProject:
    | { id: string; clientDraftId: string | null; revision: number; createdAt: string; updatedAt: string }
    | undefined;
  let initialMediaAssets: SafeMediaAsset[] = [];

  if (projectId) {
    const session = await auth();
    if (!session?.user?.id) {
      redirect(`/dang-nhap?callbackUrl=${encodeURIComponent(`/tao-thiep/${slug}?project=${projectId}`)}`);
    }
    const project = await prismaProjectRepository.findOwned(session.user.id, projectId);
    if (!project || project.templateSlug !== slug) notFound();
    const parsed = invitationContentSchema.safeParse(project.content);
    if (!parsed.success) notFound();
    initialData = {
      ...parsed.data,
      wishes: demoData.wishes,
      bank: demoData.bank,
    };
    serverProject = {
      id: project.id,
      clientDraftId: project.clientDraftId,
      revision: project.revision,
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
    };
    initialMediaAssets = (await listOwnedMediaAssets(session.user.id, project.id)).map(toSafeMediaAsset);
  }

  return (
    <>
      <SiteHeader />
      <InvitationEditor template={template} initialData={initialData} serverProject={serverProject} initialMediaAssets={initialMediaAssets} />
      <SiteFooter />
    </>
  );
}
