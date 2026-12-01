"use client";

import { useState } from "react";

export interface FaqItem {
  question: string;
  answer: string;
}

export function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="mx-auto max-w-3xl divide-y divide-black/[0.07] rounded-3xl border border-black/[0.07] bg-white px-5 shadow-[0_14px_40px_-24px_rgba(16,24,40,0.18)] sm:px-8">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={item.question} className="py-1">
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={`faq-answer-${idx}`}
              id={`faq-question-${idx}`}
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              className="group flex w-full items-center justify-between gap-4 py-4 text-left md:py-5"
            >
              <span
                className={`text-sm font-semibold leading-snug transition-colors sm:text-base ${
                  isOpen
                    ? "text-brand"
                    : "text-[#1c171a] group-hover:text-brand"
                }`}
              >
                {item.question}
              </span>
              <span
                aria-hidden="true"
                className={`inline-flex size-7 shrink-0 items-center justify-center rounded-full text-base font-medium transition-all duration-300 ${
                  isOpen
                    ? "rotate-45 bg-brand-contrast text-white"
                    : "bg-neutral-100 text-[#5f585c] group-hover:bg-[#fff1f2] group-hover:text-brand"
                }`}
              >
                +
              </span>
            </button>

            <div
              id={`faq-answer-${idx}`}
              role="region"
              aria-labelledby={`faq-question-${idx}`}
              className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
              }`}
            >
              <div className="overflow-hidden">
                <p className="pb-5 pr-8 text-sm leading-relaxed text-[#5f585c] sm:text-base">
                  {item.answer}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
