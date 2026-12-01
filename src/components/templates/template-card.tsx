import Image from "next/image";
import Link from "next/link";
import { UseTemplateButton } from "@/components/templates/use-template-button";
import {
  categoryLabels,
  tierDetails,
  type WeddingTemplate,
} from "@/lib/templates";

const tierStyles: Record<WeddingTemplate["tier"], string> = {
  FREE: "bg-white text-brand",
  BASIC: "bg-[#1c171a] text-white",
  PREMIUM: "bg-[#8f1428] text-[#f8dd9b]",
};

interface TemplateCardProps {
  template: WeddingTemplate;
  priority?: boolean;
}

export function TemplateCard({ template, priority = false }: TemplateCardProps) {
  return (
    <article data-rise className="group flex h-full flex-col overflow-hidden rounded-[28px] bg-white ring-1 ring-black/[0.06] transition-transform duration-300 hover:-translate-y-1">
      <Link
        href={`/mau-thiep/${template.slug}`}
        className="relative block aspect-[4/5] overflow-hidden bg-[#f5f1f2]"
        aria-label={`Xem chi tiết mẫu ${template.name}`}
      >
        <Image
          src={template.thumbnail}
          alt={template.thumbnailAlt}
          fill
          loading={priority ? "eager" : "lazy"}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover transition-transform duration-700 group-hover:scale-[1.035]"
        />
        <span
          className={`absolute left-4 top-4 rounded-full px-3 py-1.5 text-xs font-bold tracking-wide ${tierStyles[template.tier]}`}
        >
          {template.tier}
        </span>
      </Link>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-brand-deep">{categoryLabels[template.category]}</p>
            <h2 className="mt-1 font-heading text-2xl text-[#1c171a]">
              <Link href={`/mau-thiep/${template.slug}`} className="hover:text-brand">
                {template.name}
              </Link>
            </h2>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[13px] text-[#6b6367]">Từ</p>
            <p className="text-sm font-bold text-[#1c171a]">{tierDetails[template.tier].price}</p>
          </div>
        </div>

        <p className="mt-3 flex-1 text-base leading-relaxed text-[#403a3d]">
          {template.description}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Link
            href={`/xem-truoc/${template.slug}`}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#f5f1f2] px-4 text-sm font-semibold text-[#1c171a] transition-colors hover:bg-[#ebe4e6] hover:text-brand"
          >
            Xem trước
          </Link>
          <UseTemplateButton template={template} className="w-full px-3" />
        </div>
      </div>
    </article>
  );
}
