import React from "react";
import type { GameCard } from "../types/deck";

type FlashcardBackProps = {
  card: Pick<GameCard, "symptoms" | "etiology" | "diagnostics" | "treatment">;
  className?: string;
  /** When true (default), cap height and scroll inside the clues panel (individual play). When false, expand with the page (round review). */
  compactScroll?: boolean;
};

export default function FlashcardBack({
  card,
  className = "",
  compactScroll = true,
}: FlashcardBackProps) {
  const sections: {
    label: string;
    body: string;
    labelClass: string;
    bodyClass: string;
  }[] = [
    {
      label: "Signs / symptoms",
      body: card.symptoms,
      labelClass: "text-red-400/80",
      bodyClass: "text-red-400",
    },
    {
      label: "Etiology",
      body: card.etiology,
      labelClass: "text-blue-400/80",
      bodyClass: "text-blue-400",
    },
    {
      label: "Diagnostics / imaging",
      body: card.diagnostics,
      labelClass: "text-purple-400/80",
      bodyClass: "text-purple-400",
    },
    {
      label: "Treatment",
      body: card.treatment,
      labelClass: "text-green-400/80",
      bodyClass: "text-green-400",
    },
  ];

  const scrollClasses = compactScroll
    ? "overflow-y-auto max-h-[min(60vh,480px)]"
    : "";

  return (
    <div className={`text-left space-y-3 ${scrollClasses} ${className}`}>
      {sections.map(({ label, body, labelClass, bodyClass }) =>
        body ? (
          <div key={label}>
            <div
              className={`text-xs font-semibold uppercase tracking-wide mb-0.5 ${labelClass}`}
            >
              {label}
            </div>
            <div
              className={`text-base sm:text-lg leading-snug font-medium ${bodyClass}`}
            >
              {body}
            </div>
          </div>
        ) : null
      )}
    </div>
  );
}
