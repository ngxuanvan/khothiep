"use client";

import { useMemo, useState } from "react";
import { TemplateCard } from "@/components/templates/template-card";
import {
  TEMPLATE_CATEGORIES,
  TEMPLATE_TIERS,
  categoryLabels,
  tierDetails,
  weddingTemplates,
  type TemplateCategory,
  type TemplateTier,
} from "@/lib/templates";

type CategoryFilter = "ALL" | TemplateCategory;
type TierFilter = "ALL" | TemplateTier;
type SortOption = "FEATURED" | "NEWEST" | "NAME";

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export function TemplateLibrary() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("ALL");
  const [tier, setTier] = useState<TierFilter>("ALL");
  const [sort, setSort] = useState<SortOption>("FEATURED");

  const filteredTemplates = useMemo(() => {
    const normalizedQuery = normalizeSearch(query);

    return weddingTemplates
      .filter((template) => {
        const searchableText = normalizeSearch(
          `${template.name} ${template.description} ${categoryLabels[template.category]}`,
        );
        const matchesQuery = !normalizedQuery || searchableText.includes(normalizedQuery);
        const matchesCategory = category === "ALL" || template.category === category;
        const matchesTier = tier === "ALL" || template.tier === tier;
        return matchesQuery && matchesCategory && matchesTier;
      })
      .sort((a, b) => {
        if (sort === "NEWEST") {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        if (sort === "NAME") return a.name.localeCompare(b.name, "vi");
        return Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name, "vi");
      });
  }, [category, query, sort, tier]);

  const resetFilters = () => {
    setQuery("");
    setCategory("ALL");
    setTier("ALL");
    setSort("FEATURED");
  };

  return (
    <div>
      <div data-rise className="rounded-[28px] bg-white p-4 ring-1 ring-black/[0.06] sm:p-6">
        <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#1c171a]">Tìm theo tên</span>
            <span className="relative block">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#7a7276]"
              >
                <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
                <path d="m16 16 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Ví dụ: Hoa Hồng"
                className="h-12 w-full rounded-2xl bg-[#f7f3f4] pl-11 pr-4 text-base text-[#1c171a] outline-none ring-1 ring-transparent transition focus:bg-white focus:ring-brand"
              />
            </span>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#1c171a]">Phong cách</span>
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value as CategoryFilter)}
              className="h-12 w-full rounded-2xl bg-[#f7f3f4] px-4 text-sm font-medium text-[#1c171a] outline-none ring-1 ring-transparent transition focus:bg-white focus:ring-brand"
            >
              <option value="ALL">Tất cả phong cách</option>
              {TEMPLATE_CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {categoryLabels[item]}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#1c171a]">Gói sử dụng</span>
            <select
              value={tier}
              onChange={(event) => setTier(event.target.value as TierFilter)}
              className="h-12 w-full rounded-2xl bg-[#f7f3f4] px-4 text-sm font-medium text-[#1c171a] outline-none ring-1 ring-transparent transition focus:bg-white focus:ring-brand"
            >
              <option value="ALL">Tất cả các gói</option>
              {TEMPLATE_TIERS.map((item) => (
                <option key={item} value={item}>
                  {tierDetails[item].label} · {tierDetails[item].price}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#1c171a]">Sắp xếp</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortOption)}
              className="h-12 w-full rounded-2xl bg-[#f7f3f4] px-4 text-sm font-medium text-[#1c171a] outline-none ring-1 ring-transparent transition focus:bg-white focus:ring-brand"
            >
              <option value="FEATURED">Mẫu nổi bật</option>
              <option value="NEWEST">Mới nhất</option>
              <option value="NAME">Tên A–Z</option>
            </select>
          </label>
        </div>
      </div>

      <div className="mb-6 mt-8 flex items-center justify-between gap-4">
        <p className="text-sm text-[#5f585c]" aria-live="polite">
          Tìm thấy <strong className="text-[#1c171a]">{filteredTemplates.length}</strong> mẫu thiệp
        </p>
        {(query || category !== "ALL" || tier !== "ALL") && (
          <button
            type="button"
            onClick={resetFilters}
            className="min-h-11 rounded-full px-4 text-sm font-semibold text-brand transition-colors hover:bg-[#fff1f2]"
          >
            Xóa bộ lọc
          </button>
        )}
      </div>

      {filteredTemplates.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filteredTemplates.map((template, index) => (
            <TemplateCard key={template.id} template={template} priority={index < 3} />
          ))}
        </div>
      ) : (
        <div className="rounded-[28px] bg-[#f7f3f4] px-6 py-16 text-center sm:py-20">
          <h2 className="font-heading text-2xl text-[#1c171a]">Chưa có mẫu phù hợp</h2>
          <p className="mx-auto mt-3 max-w-lg text-base leading-relaxed text-[#5f585c]">
            Thử đổi từ khóa hoặc chọn lại phong cách và gói để xem các mẫu đang có.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-brand-contrast px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-contrast-hover"
          >
            Xem toàn bộ mẫu
          </button>
        </div>
      )}
    </div>
  );
}
