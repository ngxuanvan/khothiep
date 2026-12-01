import Link from "next/link";
import type { WeddingTemplate } from "@/lib/templates";

interface UseTemplateButtonProps {
  template: Pick<WeddingTemplate, "name" | "slug" | "tier">;
  className?: string;
  label?: string;
}

export function UseTemplateButton({
  template,
  className = "",
  label = "Sử dụng mẫu",
}: UseTemplateButtonProps) {
  return (
    <Link
      href={`/tao-thiep/${template.slug}`}
      aria-label={`${label} ${template.name}`}
      className={`inline-flex min-h-11 items-center justify-center rounded-full bg-brand-contrast px-5 text-sm font-semibold text-white transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-brand-contrast-hover active:translate-y-0 active:scale-[0.98] ${className}`}
    >
      {label}
    </Link>
  );
}
