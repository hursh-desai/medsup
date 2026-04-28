import React, { useEffect, useState, type KeyboardEvent } from "react";
import FlashcardBack from "./FlashcardBack";
import type { GameCard } from "../types/deck";
import { guessMatchesCardAnswer } from "../utils/answerMatch";

export type IndividualGameTextModeProps = {
  card: GameCard;
  onCorrect: () => void;
  onPass: () => void;
  onAdvance: () => void;
  onAnswerShown: () => void;
};

export default function IndividualGameTextMode({
  card,
  onCorrect,
  onPass,
  onAdvance,
  onAnswerShown,
}: IndividualGameTextModeProps) {
  const [guess, setGuess] = useState("");
  const [wrongHint, setWrongHint] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [lastWasCorrect, setLastWasCorrect] = useState<boolean | null>(null);

  useEffect(() => {
    setGuess("");
    setWrongHint(false);
    setRevealed(false);
    setLastWasCorrect(null);
  }, [card.id]);

  const handleSubmit = () => {
    if (revealed) return;
    const g = guess.trim();
    if (!g) return;
    if (guessMatchesCardAnswer(g, card.word)) {
      setWrongHint(false);
      setRevealed(true);
      setLastWasCorrect(true);
      onCorrect();
      onAnswerShown();
    } else {
      setWrongHint(true);
    }
  };

  const handleSkip = () => {
    if (revealed) return;
    setWrongHint(false);
    setRevealed(true);
    setLastWasCorrect(false);
    onPass();
    onAnswerShown();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !revealed) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 w-full">
      <p className="text-xs uppercase tracking-wide opacity-80 mb-2 text-center">
        Type the disease
      </p>
      <FlashcardBack card={card} className="flex-1 text-sm sm:text-base" />

      {!revealed ? (
        <div className="mt-4 space-y-3 shrink-0">
          <label htmlFor={`guess-${card.id}`} className="sr-only">
            Your answer
          </label>
          <input
            id={`guess-${card.id}`}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Your answer…"
            value={guess}
            onChange={(e) => {
              setGuess(e.target.value);
              setWrongHint(false);
            }}
            onKeyDown={handleKeyDown}
            className="w-full rounded-xl bg-gray-950/80 border border-gray-600 px-4 py-3 text-base text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {wrongHint ? (
            <p className="text-amber-300 text-sm text-center" role="status">
              Not quite — try again or skip.
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2 justify-center">
            <button
              type="button"
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 rounded-lg font-medium text-sm sm:text-base"
              onClick={handleSubmit}
            >
              Check answer
            </button>
            <button
              type="button"
              className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg font-medium text-sm sm:text-base"
              onClick={handleSkip}
            >
              Skip
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 space-y-4 shrink-0 text-center">
          <div className="text-xs uppercase tracking-wide opacity-80">Answer</div>
          <div className="w-full max-w-full min-w-0 overflow-x-auto text-center">
            <span className="text-2xl sm:text-3xl font-bold leading-tight whitespace-nowrap inline-block">
              {card.word}
            </span>
          </div>
          {lastWasCorrect === true ? (
            <div className="text-3xl" aria-hidden>
              ✅
            </div>
          ) : null}
          {lastWasCorrect === false ? (
            <div className="text-3xl" aria-hidden>
              ❌
            </div>
          ) : null}
          <button
            type="button"
            className="w-full max-w-xs mx-auto block px-4 py-3 bg-blue-600 hover:bg-blue-500 rounded-lg font-medium text-base"
            onClick={onAdvance}
          >
            Next card
          </button>
        </div>
      )}
    </div>
  );
}
