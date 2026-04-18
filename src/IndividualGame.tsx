import React, { useEffect, useState, useRef, useCallback } from "react";
import { useMotionPermission } from "./hooks/useMotionPermission";
import { useGameTimer } from "./hooks/useGameTimer";
import { useHeadsUpController } from "./hooks/useHeadsUpController";
import FlashcardBack from "./components/FlashcardBack";
import RoundReview, { type RoundReviewItem } from "./components/RoundReview";
import type { GameCard } from "./types/deck";

type IndividualGameProps = {
  cards: GameCard[];
  title?: string;
  onExit?: () => void;
};

function getOrientationAngle(): number {
  const scr: any = (window as any)?.screen?.orientation || (window as any)?.screen;
  const angle = scr?.angle ?? (typeof (window as any).orientation === "number" ? (window as any).orientation : 0);
  return ((angle % 360) + 360) % 360;
}
const DEBOUNCE_MS = 700;
const FOREHEAD_BETA_ABS = 20;
const FOREHEAD_GAMMA_MIN = 70;
const FOREHEAD_GAMMA_MAX = 110;
const FOREHEAD_STABILITY_MS = 1000;
const COUNTDOWN_SECONDS = 3;
const GAME_DURATION_MS = 180000;
const GAMMA_ACTION_ENTER_ABS = 78;
const REVEAL_MS = 1500;

type CluePhase = "clue" | "reveal";

export default function IndividualGame({ cards, title, onExit }: IndividualGameProps) {
  const { enableMotion, isGranted, isDenied, isInsecure } = useMotionPermission();
  const [isSupported, setIsSupported] = useState(true);
  const [cluePhase, setCluePhase] = useState<CluePhase>("clue");
  const [showRoundReview, setShowRoundReview] = useState(false);
  const [roundReviewItems, setRoundReviewItems] = useState<RoundReviewItem[]>([]);

  const cardsRef = useRef(cards);
  cardsRef.current = cards;
  const currentIndexRef = useRef(0);
  const introStepRef = useRef<"click" | "forehead" | "countdown" | "playing" | "done">("click");
  const cluePhaseRef = useRef<CluePhase>("clue");
  const roundHistoryRef = useRef<RoundReviewItem[]>([]);
  const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    currentIndex,
    status,
    correctCount,
    passCount,
    totalCardsPlayed,
    introStep,
    setIntroStep,
    advanceToNextCard,
    resetGame,
    recordCorrect,
    recordPass,
    lastTriggerRef,
    dirRef,
    statusRef,
  } = useHeadsUpController({
    cards,
    onGameFinished: () => setIntroStep("done"),
  });

  currentIndexRef.current = currentIndex;
  cluePhaseRef.current = cluePhase;

  const handleCountdownFinished = useCallback(() => {
    setIntroStep("playing");
    setCluePhase("clue");
  }, [setIntroStep]);

  const finishFromTimer = useCallback(() => {
    const cur = cardsRef.current[currentIndexRef.current];
    const hist = roundHistoryRef.current;
    if (introStepRef.current === "playing" && cur && cluePhaseRef.current === "clue") {
      const last = hist[hist.length - 1];
      if (!last || last.card.id !== cur.id) {
        hist.push({ card: cur, outcome: "unseen" });
      }
    }
    setIntroStep("done");
  }, [setIntroStep]);

  introStepRef.current = introStep;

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

  const clearRevealTimer = () => {
    if (revealTimerRef.current != null) {
      clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
  };

  const scheduleAdvanceFromReveal = useCallback(() => {
    clearRevealTimer();
    revealTimerRef.current = setTimeout(() => {
      revealTimerRef.current = null;
      setCluePhase("clue");
      advanceToNextCard();
    }, REVEAL_MS);
  }, [advanceToNextCard]);

  const foreheadSinceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isSupported || !isGranted) return;

    const handleMotion = (event: DeviceOrientationEvent) => {
      const now = Date.now();
      const beta = event.beta ?? 0;
      const gamma = event.gamma ?? 0;

      if (introStep === "forehead") {
        const onForeheadPose =
          Math.abs(beta) <= FOREHEAD_BETA_ABS &&
          Math.abs(gamma) >= FOREHEAD_GAMMA_MIN &&
          Math.abs(gamma) <= FOREHEAD_GAMMA_MAX;
        if (onForeheadPose) {
          if (foreheadSinceRef.current == null) foreheadSinceRef.current = now;
          if (now - (foreheadSinceRef.current ?? 0) >= FOREHEAD_STABILITY_MS) {
            setIntroStep("countdown");
            startCountdown();
            foreheadSinceRef.current = null;
          }
        } else {
          foreheadSinceRef.current = null;
        }
        return;
      }

      if (cluePhaseRef.current === "reveal") return;

      const sideways = Math.abs(gamma) >= 60 && Math.abs(gamma) <= 120;

      if (introStep !== "playing") return;
      if (!sideways) return;
      if (now - lastTriggerRef.current < DEBOUNCE_MS) return;

      const absG = Math.abs(gamma);
      const inAction = absG < GAMMA_ACTION_ENTER_ABS;

      if (inAction && statusRef.current === "playing") {
        const isPositive = gamma >= 0;
        const action = isPositive ? "correct" : "pass";
        if (action === "correct") {
          recordRoundCorrect();
          dirRef.current = "forward";
          (navigator as any).vibrate?.(50);
        } else {
          recordRoundPass();
          dirRef.current = "backward";
          (navigator as any).vibrate?.(30);
        }
        setCluePhase("reveal");
        lastTriggerRef.current = now;
        scheduleAdvanceFromReveal();
        return;
      }

      dirRef.current = "neutral";
    };

    window.addEventListener("deviceorientation", handleMotion);
    return () => {
      window.removeEventListener("deviceorientation", handleMotion);
    };
  }, [
    isGranted,
    isSupported,
    introStep,
    dirRef,
    lastTriggerRef,
    recordRoundCorrect,
    recordRoundPass,
    scheduleAdvanceFromReveal,
    setIntroStep,
    startCountdown,
    statusRef,
  ]);

  useEffect(() => {
    if (!window.DeviceOrientationEvent) setIsSupported(false);
  }, []);

  useEffect(() => {
    const o = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = o;
    };
  }, []);

  useEffect(() => {
    return () => clearRevealTimer();
  }, []);

  const card = cards[currentIndex];

  if (!isSupported) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gray-900 text-white p-6">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">Device Not Supported</h2>
          <p className="text-lg opacity-75 mb-6">
            This game requires accelerometer support, which isn&apos;t available on your device.
          </p>
        </div>
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-gray-900 text-white p-6">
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
      <div className="flex flex-col min-h-screen bg-gray-900 text-white p-6 overflow-hidden">
        <div className="w-full max-w-xl mx-auto flex items-center justify-between">
          <div>
            {title && <h1 className="text-2xl font-bold">{title}</h1>}
            <p className="text-sm opacity-75">
              Individual · Card {currentIndex + 1} of {cards.length}
            </p>
          </div>
          {onExit && (
            <button
              type="button"
              className="px-3 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-sm"
              onClick={onExit}
            >
              Back
            </button>
          )}
        </div>

        <div className="flex-1 flex flex-col items-center justify-center gap-4">
          {(() => {
            const angle = getOrientationAngle();
            const isPortrait = angle === 0 || angle === 180;
            const rotateDeg = isPortrait ? 90 : 0;
            return (
              <div
                className="relative w-[clamp(320px,92vmin,640px)] max-w-full min-h-[min(70vh,520px)]"
              >
                <div
                  onClick={async () => {
                    if (introStep === "click") {
                      if (!isGranted) {
                        const granted = await enableMotion();
                        if (granted) setIntroStep("forehead");
                      } else {
                        setIntroStep("forehead");
                      }
                    }
                  }}
                  className={`absolute inset-0 flex flex-col items-stretch justify-center rounded-2xl shadow-2xl transition-all duration-300 p-4 sm:p-6 ${
                    introStep === "click" || introStep === "forehead" || introStep === "countdown"
                      ? "bg-blue-600 cursor-pointer text-center text-3xl sm:text-4xl font-bold"
                      : introStep === "done"
                      ? "bg-gray-600 text-center"
                      : "bg-blue-600"
                  }`}
                  style={{ transform: `rotate(${rotateDeg}deg)` }}
                >
                  {introStep === "click" ? (
                    <span>
                      {isInsecure
                        ? "Open using https:// (not http:// on Wi‑Fi)"
                        : isDenied
                        ? "Permission denied — try again"
                        : "Click to begin"}
                    </span>
                  ) : introStep === "forehead" ? (
                    <span>Place on forehead</span>
                  ) : introStep === "countdown" ? (
                    <span className="text-5xl font-bold">{countdownValue}</span>
                  ) : introStep === "done" ? (
                    <div className="px-2 py-4">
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
                            clearRevealTimer();
                            resetGame();
                            setCluePhase("clue");
                            roundHistoryRef.current = [];
                            setShowRoundReview(false);
                            setRoundReviewItems([]);
                            foreheadSinceRef.current = null;
                          }}
                        >
                          Play Again
                        </button>
                        <button
                          type="button"
                          className="w-full max-w-xs px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg font-medium text-base"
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
                            className="w-full max-w-xs px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-base"
                            onClick={onExit}
                          >
                            Back to decks
                          </button>
                        )}
                      </div>
                    </div>
                  ) : cluePhase === "clue" ? (
                    <div className="flex flex-col flex-1 min-h-0">
                      <p className="text-xs uppercase tracking-wide opacity-80 mb-2 text-center">
                        Say the disease
                      </p>
                      <FlashcardBack card={card} className="flex-1 text-sm sm:text-base" />
                      <p className="text-center text-xs opacity-70 mt-3">
                        Chin down = got it · Chin up = pass
                      </p>
                    </div>
                  ) : (
                    <div className="text-center px-2">
                      <div className="text-xs uppercase tracking-wide opacity-80 mb-2">Answer</div>
                      <div className="text-3xl sm:text-4xl font-bold leading-tight">{card.word}</div>
                      {status === "correct" && (
                        <div className="text-3xl mt-3" aria-hidden>
                          ✅
                        </div>
                      )}
                      {status === "pass" && (
                        <div className="text-3xl mt-3" aria-hidden>
                          ❌
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
          {introStep === "playing" &&
            (() => {
              const label = getTimeRemainingLabel();
              const angle = getOrientationAngle();
              const isPortrait = angle === 0 || angle === 180;
              const timerRotateDeg = isPortrait ? 90 : 0;
              return label ? (
                <div
                  className="text-4xl text-white font-mono"
                  style={{ transform: `rotate(${timerRotateDeg}deg)` }}
                >
                  {label}
                </div>
              ) : null;
            })()}
        </div>
      </div>
    </>
  );
}
