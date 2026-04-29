import React, { useEffect, useState, useRef, useCallback } from "react";
import { useMotionPermission } from "./hooks/useMotionPermission";
import { useGameTimer } from "./hooks/useGameTimer";
import { useHeadsUpController } from "./hooks/useHeadsUpController";
import RoundReview, { type RoundReviewItem } from "./components/RoundReview";
import type { GameCard } from "./types/deck";

export type { GameCard };

type HeadsUpGameProps = {
  cards: GameCard[];
  title?: string;
  onExit?: () => void;
  /** Called when starting a new round from Game Over so the parent can reshuffle the deck. */
  onPlayAgain?: () => void;
};

// Local orientation helpers (previously from utils/orientation)
function getOrientationAngle(): number {
  const scr: any = (window as any)?.screen?.orientation || (window as any)?.screen;
  const angle = scr?.angle ?? (typeof (window as any).orientation === "number" ? (window as any).orientation : 0);
  return ((angle % 360) + 360) % 360;
}
// Viewport-based portrait detection. Reliable across iPhone/iPad/Android because it
// reflects what the user actually sees, regardless of how the OS reports
// `screen.orientation.angle` (iPad's "natural" orientation is landscape, which makes
// angle-based detection misclassify the layout).
function isPortraitViewport(): boolean {
  if (typeof window === "undefined") return false;
  return window.innerHeight > window.innerWidth;
}
function toRad(deg: number): number { return (deg * Math.PI) / 180; }
function toDeg(rad: number): number { return (rad * 180) / Math.PI; }
function angleDiffDeg(aDeg: number, bDeg: number): number {
  const a = toRad(aDeg);
  const b = toRad(bDeg);
  const d = Math.atan2(Math.sin(a - b), Math.cos(a - b));
  return toDeg(d);
}

// Local sensor constants (previously from constants/sensors)
const DEBOUNCE_MS = 700;
const NEUTRAL_HOLD_MS = 140;
const FOREHEAD_BETA_ABS = 20;
const FOREHEAD_GAMMA_MIN = 70;
const FOREHEAD_GAMMA_MAX = 110;
const FOREHEAD_STABILITY_MS = 1000;
const COUNTDOWN_SECONDS = 3;
const GAME_DURATION_MS = 60000;
// Simple absolute-γ thresholds with hysteresis
const GAMMA_ACTION_ENTER_ABS = 78; // trigger when |gamma| drops below this (toward 0°)
const GAMMA_NEUTRAL_EXIT_ABS = 84; // re-arm when |gamma| rises back near ±90°
const BASELINE_GAMMA_DEG = 90;

// (legacy) adaptive low-pass removed; gamma zones reduce need for heavy smoothing

// Velocity-assisted hysteresis implemented inline in handler

export default function HeadsUpGame({ cards, title, onExit, onPlayAgain }: HeadsUpGameProps) {
  const { enableMotion, isGranted, isDenied, isInsecure } = useMotionPermission();
  const [isSupported, setIsSupported] = useState<boolean>(true);
  const [showRoundReview, setShowRoundReview] = useState(false);
  const [roundReviewItems, setRoundReviewItems] = useState<RoundReviewItem[]>([]);
  const [isPortrait, setIsPortrait] = useState<boolean>(() => isPortraitViewport());

  const cardsRef = useRef(cards);
  cardsRef.current = cards;
  const currentIndexRef = useRef(0);
  const introStepRef = useRef<
    "click" | "forehead" | "countdown" | "playing" | "done"
  >("click");
  const roundHistoryRef = useRef<RoundReviewItem[]>([]);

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
    pendingAdvanceRef,
    neutralStartRef,
    dirRef,
    statusRef,
  } = useHeadsUpController({
    cards,
    onGameFinished: () => {
      setIntroStep("done");
    },
  });

  currentIndexRef.current = currentIndex;
  // introStepRef assigned after introStep exists — fixed below

  // Stable callback functions to prevent useEffect re-runs
  const handleCountdownFinished = useCallback(() => {
    setIntroStep("playing");
  }, [setIntroStep]);

  const finishFromTimer = useCallback(() => {
    const cur = cardsRef.current[currentIndexRef.current];
    const hist = roundHistoryRef.current;
    if (introStepRef.current === "playing" && cur) {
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

  // Start the game timer when gameplay begins
  useEffect(() => {
    if (introStep === "playing") {
      startGame();
    }
  }, [introStep, startGame]);

  // Removed beta baseline; gamma-only gesture detection
  const foreheadSinceRef = useRef<number | null>(null);
  const filtTiltRef = useRef<number>(0);
  const prevTiltRef = useRef(0);
  const prevTimeRef = useRef<number | null>(null);

  // Live diagnostics refs (updated on each sensor event)
  const latestAngleRef = useRef<number>(0);
  const latestBetaRef = useRef<number>(0);
  const latestGammaRef = useRef<number>(0);
  const latestRawTiltRef = useRef<number>(0);
  const latestVelocityRef = useRef<number>(0);

  // Diagnostics overlay removed for production


  // Check if device orientation is supported
  useEffect(() => {
    if (!window.DeviceOrientationEvent) {
      setIsSupported(false);
    }
  }, []);

  // Track viewport portrait/landscape so card rotation stays correct across rotations
  // and across devices (iPhone, iPad, Android) without relying on screen.orientation.angle.
  useEffect(() => {
    const update = () => setIsPortrait(isPortraitViewport());
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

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



  // No separate start screen; first card handles intro via click

  // Main accelerometer event handler
  useEffect(() => {
    if (!isSupported || !isGranted) return;

    const handleMotion = (event: DeviceOrientationEvent) => {
      const now = Date.now();

        const angle = getOrientationAngle();
        const beta = event.beta ?? 0;
        const gamma = event.gamma ?? 0;

        // Update live diagnostics (raw values)
        latestAngleRef.current = angle;
        latestBetaRef.current = beta;
        latestGammaRef.current = gamma;

        // Forehead detection during calibration phase: |beta| small and |gamma| ~ 90
        if (introStep === "forehead") {
          const onForeheadPose =
            Math.abs(beta) <= FOREHEAD_BETA_ABS &&
            Math.abs(gamma) >= FOREHEAD_GAMMA_MIN &&
            Math.abs(gamma) <= FOREHEAD_GAMMA_MAX;

          if (onForeheadPose) {
            if (foreheadSinceRef.current == null) foreheadSinceRef.current = now;
            if (now - (foreheadSinceRef.current ?? 0) >= FOREHEAD_STABILITY_MS) {
              // Baseline no longer needed for gamma-only; proceed to countdown
              setIntroStep("countdown");
              startCountdown();
              foreheadSinceRef.current = null;
            }
          } else {
            foreheadSinceRef.current = null;
          }
          return; // Don't process tilt gestures during calibration
        }

        // Decide axis for nod tilt: gamma-only with baseline of ±90 depending on side
        const sideways = Math.abs(gamma) >= 60 && Math.abs(gamma) <= 120;
        const s = (Math.sign(gamma) || 1);
        const rawTilt = angleDiffDeg(gamma, s * BASELINE_GAMMA_DEG);
        // Normalize so "chin down" is positive regardless of left/right placement
        let tilt = -rawTilt * s;
        latestRawTiltRef.current = tilt;

        // If we already triggered, wait until we’re back on the forehead (±90°) to advance
        if (pendingAdvanceRef.current && (statusRef.current === "pass" || statusRef.current === "correct")) {
          const inNeutralZone = Math.abs(gamma) >= GAMMA_NEUTRAL_EXIT_ABS; // near ±90°
          if (inNeutralZone) {
            if (neutralStartRef.current === null) neutralStartRef.current = now;
            if (now - (neutralStartRef.current ?? 0) >= NEUTRAL_HOLD_MS) {
              pendingAdvanceRef.current = false;
              neutralStartRef.current = null;
              lastTriggerRef.current = now;
              advanceToNextCard();
            }
          } else {
            neutralStartRef.current = null;
          }
          return;
        }

        // Only process gestures during actual gameplay
        if (introStep !== "playing") return;

        // Sideways guard: ignore gestures unless the phone is roughly sideways across the forehead
        if (!sideways) return;

        // Debounce gesture triggers
        if (now - lastTriggerRef.current < DEBOUNCE_MS) return;

        // ----- SIMPLE ACTION ZONE -----
        // Your rule: if |gamma| < threshold => action; sign(gamma) picks which one.
        const absG = Math.abs(gamma);
        const inAction = absG < GAMMA_ACTION_ENTER_ABS;

        if (introStep !== "playing") return;
        if (!sideways) return; // still keep the sideways-on-forehead requirement
        if (now - lastTriggerRef.current < DEBOUNCE_MS) return;

        if (inAction) {
          // Choose action by sign of gamma. Swap mapping if you want the opposite.
          const isPositive = gamma >= 0;
          const action = isPositive ? "correct" : "pass";

          if (statusRef.current === "playing") {
            if (action === "correct") {
              recordRoundCorrect();
              dirRef.current = "forward";
              (navigator as any).vibrate?.(50);
            } else {
              recordRoundPass();
              dirRef.current = "backward";
              (navigator as any).vibrate?.(30);
            }
            pendingAdvanceRef.current = true; // now wait for return-to-forehead to advance card
            lastTriggerRef.current = now;
            neutralStartRef.current = null;
            return;
          }
        } else {
          // Not in action band → neutral
          dirRef.current = "neutral";
        }

        // Keep diagnostics updated for velocity but not used for zone logic
        const nowMs = now;
        const prevTilt = prevTiltRef.current;
        const prevTime = prevTimeRef.current ?? nowMs;
        const dt = Math.max(1, nowMs - prevTime) / 1000;
        const dTiltDt = (tilt - prevTilt) / dt;
        latestVelocityRef.current = dTiltDt;
        prevTiltRef.current = tilt;
        prevTimeRef.current = nowMs;
    };

    window.addEventListener("deviceorientation", handleMotion);

    return () => {
      window.removeEventListener("deviceorientation", handleMotion);
    };
  }, [isGranted, isSupported, introStep, dirRef, statusRef, advanceToNextCard, lastTriggerRef, neutralStartRef, pendingAdvanceRef, recordRoundCorrect, recordRoundPass, setIntroStep, startCountdown]);


  // No countdown; start plays immediately with calibrated baseline for landscape

  const card = cards[currentIndex];

  // Fallback UI for unsupported devices
  if (!isSupported) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-black text-white p-6">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">Device Not Supported</h2>
          <p className="text-lg opacity-75 mb-6">
            This game requires accelerometer support, which isn't available on your device.
          </p>
          <div className="text-sm opacity-50">
            Try using a mobile device with Safari or Chrome.
          </div>
        </div>
      </div>
    );
  }




  // No countdown phase anymore

  if (cards.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-black text-white p-6">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">No cards available</h2>
          <p className="opacity-75">This deck has no cards.</p>
          {onExit && (
            <button
              className="mt-6 px-4 py-2 bg-blue-600 rounded-lg"
              onClick={onExit}
            >
              Back to decks
            </button>
          )}
        </div>
      </div>
    );
  }

  if (showRoundReview) {
    return (
      <RoundReview
        items={roundReviewItems}
        onBack={() => setShowRoundReview(false)}
      />
    );
  }

  return (
    <>
      {/* Game content (always visible). Card is auto-rotated to stay horizontal. */}
      <div className="flex flex-col min-h-screen bg-black text-white p-6 overflow-hidden">
      <div className="w-full max-w-xl mx-auto flex items-center justify-between">
        <div className="text-left">
          {title && <h1 className="text-2xl font-bold">{title}</h1>}
          <p className="text-sm opacity-75">Card {currentIndex + 1} of {cards.length}</p>
        </div>
        <div className="flex items-center gap-3">
          {onExit && (
            <button
              className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-sm"
              onClick={onExit}
            >
              Back
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center gap-2 min-h-0">
      {introStep === "playing" && (() => {
        const label = getTimeRemainingLabel();
        const timerRotateDeg = isPortrait ? 90 : 0; // match card so label stays horizontal
        return label ? (
          <div
            className="text-sm sm:text-base font-mono tabular-nums text-zinc-400 shrink-0"
            style={{ transform: `rotate(${timerRotateDeg}deg)` }}
            aria-label="Time remaining"
          >
            {label}
          </div>
        ) : null;
      })()}
      {(() => {
        const rotateDeg = isPortrait ? 90 : 0; // keep card horizontal
        return (
      <div
        className="relative w-[clamp(320px,93vmin,760px)] max-w-full min-h-0 shrink"
        style={{ aspectRatio: isPortrait ? "1 / 1" : "16 / 5.5" }}
      >
        <div
        onClick={async () => {
          if (introStep === "click") {
            // Request motion permissions first if not already granted
            if (!isGranted) {
              const granted = await enableMotion();
              if (granted) {
                setIntroStep("forehead");
              }
            } else {
              setIntroStep("forehead");
            }
            // If permission was denied, do nothing (stay on click screen)
          }
        }}
        className={`absolute inset-0 flex items-center justify-center rounded-2xl font-bold shadow-2xl ring-1 ring-zinc-800 bg-black transition-all duration-300 transform text-base scale-100 min-h-0 min-w-0 overflow-hidden ${
          introStep === "click" || introStep === "forehead" || introStep === "countdown"
            ? "text-5xl"
            : ""
        } ${introStep === "click" ? "cursor-pointer" : ""}`}
        style={{ transform: `rotate(${rotateDeg}deg)` }}
      >
        <div className="text-center w-full h-full min-h-0 min-w-0 max-w-full flex flex-col items-center justify-center gap-1 px-4 py-3 box-border overflow-y-auto break-words">
          {introStep === "click"
            ? isInsecure
              ? "Open using https:// (not http:// on Wi‑Fi)"
              : isDenied
              ? "Permission denied — try again"
              : "Click to begin"
            : introStep === "forehead"
            ? "Place on forehead"
            : introStep === "countdown"
            ? countdownValue
            : introStep === "done"
            ? (
                <div className="px-2">
                  <div className="text-2xl mb-2">Game Over!</div>
                  <div className="text-lg mb-4">
                    <div>✅ Correct: {correctCount}</div>
                    <div>❌ Pass: {passCount}</div>
                    <div>Total: {totalCardsPlayed}</div>
                  </div>
                  <div className="flex flex-col gap-2 items-center">
                    <button
                      type="button"
                      className="w-full max-w-xs px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-white font-medium"
                      onClick={() => {
                        onPlayAgain?.();
                        resetGame();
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
                      className="w-full max-w-xs px-4 py-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-lg text-white font-medium text-base"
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
                        className="w-full max-w-xs px-4 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-white text-base"
                        onClick={onExit}
                      >
                        Back to decks
                      </button>
                    )}
                  </div>
                </div>
              )
            : (
                <div className="w-full max-w-full min-w-0 overflow-x-auto text-center">
                  <span className="text-5xl leading-tight whitespace-nowrap inline-block">
                    {card.word}
                  </span>
                </div>
              )}
          {introStep === "playing" && status === "correct" && (
            <div className="text-2xl mt-2" aria-hidden>
              ✅
            </div>
          )}
          {introStep === "playing" && status === "pass" && (
            <div className="text-2xl mt-2" aria-hidden>
              ❌
            </div>
          )}
        </div>
      </div>
      </div>
        );
      })()}
      </div>
      </div>
    </>
  );
}
