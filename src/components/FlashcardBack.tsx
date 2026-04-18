import React from "react";
import type { GameCard } from "../types/deck";

type FlashcardBackProps = {
  card: Pick<GameCard, "symptoms" | "etiology" | "diagnostics" | "treatment">;
  className?: string;
};

export default function FlashcardBack({ card, className = "" }: FlashcardBackProps) {
  const sections: { label: string; body: string }[] = [
    { label: "Signs / symptoms", body: card.symptoms },
    { label: "Etiology", body: card.etiology },
    { label: "Diagnostics / imaging", body: card.diagnostics },
    { label: "Treatment", body: card.treatment },
  ];

  return (
    <div className={`text-left space-y-3 overflow-y-auto max-h-[min(60vh,480px)] ${className}`}>
      {sections.map(({ label, body }) =>
        body ? (
          <div key={label}>
            <div className="text-xs font-semibold uppercase tracking-wide opacity-70 mb-0.5">
              {label}
            </div>
            <div className="text-base sm:text-lg leading-snug font-medium">{body}</div>
          </div>
        ) : null
      )}
    </div>
  );
}
