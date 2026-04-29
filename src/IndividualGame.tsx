import React, { useEffect, useState, useRef, useCallback } from "react";
import { useGameTimer } from "./hooks/useGameTimer";
import { useHeadsUpController } from "./hooks/useHeadsUpController";
import IndividualGameTextMode from "./components/IndividualGameTextMode";
import RoundReview, { type RoundReviewItem } from "./components/RoundReview";
import type { GameCard } from "./types/deck";

type IndividualGameProps = {
  cards: GameCard[];
  title?: string;
  onExit?: () => void;
  onPlayAgain?: () => void;
};

const COUNTDOWN_SECONDS = 3;
const GAME_DURATION_MS = 180000;

export default function IndividualGame({ cards, title, onExit, onPlayAgain }: IndividualGameProps) {
  const [showRoundReview, setShowRoundReview] = useState(false);
  const [roundReviewItems, setRoundReviewItems] = useState<RoundReviewItem[]>([]);
  const [waitingForNext, setWaitingForNext] = useState(false);

  const cardsRef = useRef(cards);
  cardsRef.current = cards;
  const currentIndexRef = useRef(0);
  const introStepRef = useRef<"click" | "forehead" | "countdown" | "playing" | "done">("click");
  const waitingForNextRef = useRef(false);
  const roundHistoryRef = useRef<RoundReviewItem[]>([]);

  const {
    currentIndex,
    correctCount,
    passCount,
    totalCardsPlayed,
    introStep,
    setIntroStep,
    advanceToNextCard,
    resetGame,
    recordCorrect,
    recordPass,
  } = useHeadsUpController({
    cards,
    onGameFinished: () => setIntroStep("done"),
  });

  currentIndexRef.current = currentIndex;
  introStepRef.current = introStep;
  waitingForNextRef.current = waitingForNext;

  const handleCountdownFinished = useCallback(() => {
    setIntroStep("playing");
  }, [setIntroStep]);

  const finishFromTimer = useCallback(() => {
    const cur = cardsRef.current[currentIndexRef.current];
    const hist = roundHistoryRef.current;
    if (
      introStepRef.current === "playing" &&
      cur &&
      !waitingForNextRef.current
    ) {
      const last = hist[hist.length - 1];
      if (!last || last.card.id !== cur.id) {
        hist.push({ card: cur, outcome: "unseen" });
      }
    }
    setIntroStep("done");
  }, [setIntroStep]);

  const {
    countdownValue,
    getTimeRemainingLabel,
    startCountdown,
    startGame,
  } = useGameTimer({
    introStep,
    onCountdownFinished: handleCountdownFinished,
    onGameFinished: finishFromTimer,
    countdownSeconds: COUNTDOWN_SECONDS,
    gameDurationMs: GAME_DURATION_MS,
  });

  useEffect(() => {
    if (introStep === "playing") {
      startGame();
    }
  }, [introStep, startGame]);

  const recordRoundCorrect = useCallback(() => {
    const c = cardsRef.current[currentIndexRef.current];
    if (c) roundHistoryRef.current.push({ card: c, outcome: "correct" });
    recordCorrect();
  }, [recordCorrect]);

  const recordRoundPass = useCallback(() => {
    const c = cardsRef.current[currentIndexRef.current];
    if (c) roundHistoryRef.current.push({ card: c, outcome: "pass" });
    recordPass();
  }, [recordPass]);

  const handleStart = useCallback(() => {
    setIntroStep("countdown");
    startCountdown();
  }, [setIntroStep, startCountdown]);

  const handleAdvance = useCallback(() => {
    setWaitingForNext(false);
    advanceToNextCard();
  }, [advanceToNextCard]);

  const initialBodyOverflowRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    initialBodyOverflowRef.current = document.body.style.overflow;
    return () => {
      document.body.style.overflow = initialBodyOverflowRef.current ?? "";
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = showRoundReview ? "" : "hidden";
  }, [showRoundReview]);

  const card = cards[currentIndex];

  if (cards.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-black text-white p-6">
        <p className="opacity-75">No cards in this deck.</p>
        {onExit && (
          <button type="button" className="mt-6 px-4 py-2 bg-blue-600 rounded-lg" onClick={onExit}>
            Back
          </button>
        )}
      </div>
    );
  }

  if (showRoundReview) {
    return (
      <RoundReview items={roundReviewItems} onBack={() => setShowRoundReview(false)} />
    );
  }

  return (
    <>
      <div className="flex flex-col min-h-screen bg-black text-white p-6 overflow-hidden">
        <div className="w-full max-w-xl mx-auto flex items-center justify-between shrink-0">
          <div>
            {title && <h1 className="text-2xl font-bold">{title}</h1>}
            <p className="text-sm opacity-75">
              Individual · Card {currentIndex + 1} of {cards.length}
            </p>
          </div>
          {onExit && (
            <button
              type="button"
              className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-sm"
              onClick={onExit}
            >
              Back
            </button>
          )}
        </div>

        <div className="flex-1 flex flex-col items-center justify-center gap-4 min-h-0 py-4">
          <div className="w-full max-w-xl mx-auto flex flex-col flex-1 min-h-0">
            <div
              className={`flex flex-col flex-1 min-h-0 rounded-2xl shadow-2xl ring-1 ring-zinc-800 bg-black p-4 sm:p-6 ${
                introStep === "click" || introStep === "countdown" || introStep === "done"
                  ? "justify-center"
                  : ""
              }`}
            >
              {introStep === "click" ? (
                <div className="text-center space-y-4">
                  <p className="text-xl sm:text-2xl font-bold">Ready</p>
                  <p className="text-sm opacity-90 max-w-sm mx-auto">
                    You&apos;ll see clues on the card back, type the disease, then use{" "}
                    <strong>Next card</strong> after the answer appears.
                  </p>
                  <button
                    type="button"
                    className="px-6 py-3 bg-white/15 hover:bg-white/25 rounded-xl font-semibold text-lg"
                    onClick={handleStart}
                  >
                    Start
                  </button>
                </div>
              ) : introStep === "countdown" ? (
                <div className="flex items-center justify-center min-h-[200px]">
                  <span className="text-6xl sm:text-7xl font-bold">
                    {countdownValue ?? "—"}
                  </span>
                </div>
              ) : introStep === "done" ? (
                <div className="px-2 py-4 text-center">
                  <div className="text-2xl font-bold mb-2">Time&apos;s up or deck finished</div>
                  <div className="text-lg mb-4 space-y-1">
                    <div>✅ Got it: {correctCount}</div>
                    <div>❌ Pass: {passCount}</div>
                    <div>Cards: {totalCardsPlayed}</div>
                  </div>
                  <div className="flex flex-col gap-2 items-center">
                    <button
                      type="button"
                      className="w-full max-w-xs px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium"
                      onClick={() => {
                        onPlayAgain?.();
                        resetGame();
                        setWaitingForNext(false);
                        roundHistoryRef.current = [];
                        setShowRoundReview(false);
                        setRoundReviewItems([]);
                      }}
                    >
                      Play Again
                    </button>
                    <button
                      type="button"
                      className="w-full max-w-xs px-4 py-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-lg font-medium text-base"
                      onClick={() => {
                        setRoundReviewItems([...roundHistoryRef.current]);
                        setShowRoundReview(true);
                      }}
                    >
                      Review flashcard backs
                    </button>
                    {onExit && (
                      <button
                        type="button"
                        className="w-full max-w-xs px-4 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-base"
                        onClick={onExit}
                      >
                        Back to decks
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <IndividualGameTextMode
                  key={card.id}
                  card={card}
                  onCorrect={recordRoundCorrect}
                  onPass={recordRoundPass}
                  onAdvance={handleAdvance}
                  onAnswerShown={() => setWaitingForNext(true)}
                />
              )}
            </div>
          </div>

          {introStep === "playing" &&
            (() => {
              const label = getTimeRemainingLabel();
              return label ? (
                <div className="text-3xl sm:text-4xl text-white font-mono shrink-0">{label}</div>
              ) : null;
            })()}
        </div>
      </div>
    </>
  );
}
