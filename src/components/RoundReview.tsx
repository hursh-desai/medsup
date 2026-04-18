import React from "react";
import FlashcardBack from "./FlashcardBack";
import type { GameCard } from "../types/deck";

export type RoundOutcome = "correct" | "pass" | "unseen";

export type RoundReviewItem = {
  card: GameCard;
  outcome: RoundOutcome;
};

type RoundReviewProps = {
  items: RoundReviewItem[];
  onBack: () => void;
};

const outcomeLabel: Record<RoundOutcome, string> = {
  correct: "Got it",
  pass: "Pass",
  unseen: "Round ended on this card",
};

export default function RoundReview({ items, onBack }: RoundReviewProps) {
  return (
    <div className="min-h-screen bg-gray-900 text-white p-4 pb-8">
      <div className="max-w-xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold">Flashcard backs</h2>
          <button
            type="button"
            className="px-3 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-sm"
            onClick={onBack}
          >
            Back
          </button>
        </div>
        <p className="text-sm opacity-75 mb-6">
          High-yield signs/symptoms, etiology, diagnostics, and treatment from this round.
        </p>
        <ul className="space-y-6">
          {items.map((entry, i) => (
            <li
              key={`${entry.card.id}-${i}`}
              className="rounded-xl border border-gray-700 bg-gray-800/50 p-4"
            >
              <div className="font-semibold text-lg mb-1">{entry.card.word}</div>
              <div className="text-xs opacity-70 mb-3">{outcomeLabel[entry.outcome]}</div>
              <FlashcardBack card={entry.card} className="text-sm" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
