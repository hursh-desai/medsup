import React, { useEffect, useState, useRef, useCallback } from "react";

export type GameCard = {
  id: number;
  word: string;
};

type HeadsUpGameProps = {
  cards: GameCard[];
  title?: string;
  onExit?: () => void;
};

const DEBOUNCE_MS = 1500; // Prevents double triggering during single tilt
const NEUTRAL_THRESHOLD = 10; // Degrees considered "centered" around baseline
const NEUTRAL_HOLD_MS = 250; // Time to remain centered before advancing
const FOREHEAD_THRESHOLD = 15; // Degrees for forehead detection (close to vertical)
const FOREHEAD_STABILITY_MS = 2000; // Time to hold forehead position before countdown
const COUNTDOWN_SECONDS = 3; // 3-second countdown before game starts
const GAME_DURATION_MS = 60000; // 60-second game timer

// Improved tilt detection constants
const DEADZONE = 5;        // degrees ignored around 0
const TILT_ON = 12;        // declare forward/back beyond this
const TILT_OFF = 8;        // hysteresis to release
const SMOOTHING_ALPHA = 0.12; // low-pass filter smoothing factor

// Screen orientation angle helper (0, 90, 180, 270)
function getOrientationAngle(): number {
  const scr: any = (window as any)?.screen?.orientation || (window as any)?.screen;
  const angle = scr?.angle ?? (typeof (window as any).orientation === "number" ? (window as any).orientation : 0);
  // Normalize negative values into [0, 360)
  return ((angle % 360) + 360) % 360;
}

// Compute baseline pitch for Heads Up pose (phone sideways on forehead)
// In landscape orientation: baseline is ~90° (gamma ≈ ±90°)
// In portrait orientation: baseline is ~0° (beta ≈ 90°)
function getBaselinePitch(angle: number): number {
  // Landscape orientations (90° or 270°): phone sideways on forehead
  if (angle === 90 || angle === 270) {
    return 90; // gamma ≈ ±90° when sideways on forehead
  }
  // Portrait orientations (0° or 180°): phone upright in front of face
  return 0; // beta ≈ 90° when upright
}

/**
 * Normalize deviceorientation into a "forward/back" tilt that means the same thing to players:
 *  - Positive  => phone tilts FORWARD (top edge toward face)
 *  - Negative  => phone tilts BACKWARD (top edge away from face)
 *
 * Mapping depends on screen rotation:
 *   portrait-primary (0°):        use  beta
 *   landscape-primary (90°):      use -gamma
 *   portrait-secondary (180°):    use -beta
 *   landscape-secondary (270°):   use  gamma
 */
function computePitch(beta: number, gamma: number, angle: number): number {
  switch (angle) {
    case 0:   return beta;        // portrait-primary: beta = forward/back
    case 90:  return -gamma;      // landscape-primary: gamma maps to forward/back
    case 180: return -beta;       // portrait-secondary
    case 270: return gamma;       // landscape-secondary
    default:  return beta;        // fallback
  }
}

// Low-pass filter for smoothing tilt values
function lowpass(prev: number, next: number, alpha: number = SMOOTHING_ALPHA): number {
  return prev + alpha * (next - prev);
}

// Determine tilt direction with hysteresis
function getTiltDirection(tilt: number, prevDirection: string): string {
  const mag = Math.abs(tilt);
  const on = mag >= TILT_ON;
  const off = mag <= TILT_OFF;
  if (on) return tilt < 0 ? "forward" : "backward"; // negative = toward face
  if (off) return "neutral";
  return prevDirection; // keep previous state (hysteresis)
}

export default function HeadsUpGame({ cards, title, onExit }: HeadsUpGameProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [status, setStatus] = useState<"playing" | "correct" | "pass">("playing");
  const [permissionStatus, setPermissionStatus] = useState<"unknown" | "granted" | "denied">("unknown");
  const [isSupported, setIsSupported] = useState<boolean>(true);
  const [introStep, setIntroStep] = useState<"click" | "forehead" | "countdown" | "playing" | "done">("click");
  const [countdownValue, setCountdownValue] = useState<number | null>(null);
  const [gameStartTime, setGameStartTime] = useState<number | null>(null);
  const [foreheadStableStart, setForeheadStableStart] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [passCount, setPassCount] = useState<number>(0);
  const [totalCardsPlayed, setTotalCardsPlayed] = useState<number>(0);


  const [baselinePitch, setBaselinePitch] = useState<number>(() => getBaselinePitch(getOrientationAngle()));
  const [nowTick, setNowTick] = useState<number>(Date.now());
  const [filteredTilt, setFilteredTilt] = useState<number>(0);
  const [currentTiltDirection, setCurrentTiltDirection] = useState<string>("neutral");

  const lastTriggerRef = useRef<number>(0);
  const pendingAdvanceRef = useRef<boolean>(false);
  const neutralStartRef = useRef<number | null>(null);

  const nextCard = useCallback(() => {
    if (cards.length === 0) return;
    const nextIndex = (currentIndex + 1) % cards.length;
    setCurrentIndex(nextIndex);
    setStatus("playing");

    // Check if we've completed the deck
    if (nextIndex === 0) {
      setIntroStep("done");
    }
  }, [cards.length, currentIndex]);

  // Check if device orientation is supported
  useEffect(() => {
    if (!window.DeviceOrientationEvent) {
      setIsSupported(false);
    }
  }, []);

  // Countdown timer effect
  useEffect(() => {
    if (countdownValue !== null && countdownValue > 0) {
      const timer = setTimeout(() => {
        setCountdownValue(countdownValue - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else if (countdownValue === 0) {
      // Countdown finished, start the game
      setIntroStep("playing");
      setGameStartTime(Date.now());
      setCountdownValue(null);
    }
  }, [countdownValue]);

  // Game timer effect
  useEffect(() => {
    if (gameStartTime !== null) {
      const timer = setTimeout(() => {
        // Game over - time's up
        setIntroStep("done");
      }, GAME_DURATION_MS);
      return () => clearTimeout(timer);
    }
  }, [gameStartTime]);

  // Tick to refresh remaining time display
  useEffect(() => {
    if (introStep === "playing" && gameStartTime !== null) {
      const id = setInterval(() => setNowTick(Date.now()), 250);
      return () => clearInterval(id);
    }
  }, [introStep, gameStartTime]);

  const getTimeRemainingLabel = (): string | null => {
    if (introStep !== "playing" || gameStartTime === null) return null;
    const remainingMs = Math.max(0, GAME_DURATION_MS - (nowTick - gameStartTime));
    const totalSeconds = Math.ceil(remainingMs / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  // Request permission - must be called from a user gesture on iOS
  const enableMotion = async (): Promise<boolean> => {
    try {
      // iOS specific permission flow
      if (typeof (DeviceMotionEvent as any)?.requestPermission === "function") {
        const response = await (DeviceMotionEvent as any).requestPermission();
        if (response === "granted") {
          setPermissionStatus("granted");
          return true;
        } else {
          setPermissionStatus("denied");
          return false;
        }
      }

      // iOS 13+ sometimes requires DeviceOrientationEvent permission instead
      if (typeof (DeviceOrientationEvent as any)?.requestPermission === "function") {
        const response = await (DeviceOrientationEvent as any).requestPermission();
        if (response === "granted") {
          setPermissionStatus("granted");
          return true;
        } else {
          setPermissionStatus("denied");
          return false;
        }
      }

      // Other browsers (Android/Chrome) do not need explicit permission
      setPermissionStatus("granted");
      return true;
    } catch (err) {
      setPermissionStatus("denied");
      return false;
    }
  };

  // No separate start screen; first card handles intro via click

  // Main accelerometer event handler
  useEffect(() => {
    if (!isSupported || permissionStatus !== "granted") return;

    const handleMotion = (event: DeviceOrientationEvent) => {
      const now = Date.now();

      // Use pitch relative to a fixed baseline (0°)
        const angle = getOrientationAngle();
        const beta = event.beta ?? 0;
        const gamma = event.gamma ?? 0;
        const pitch = computePitch(beta, gamma, angle);
        const relativePitch = pitch - baselinePitch; // Normalize to baseline (0°)

        // Forehead detection during calibration phase
        if (introStep === "forehead") {
          // Check if phone is in forehead position (close to vertical, tilted slightly backward)
          const isForeheadPosition = Math.abs(relativePitch) > FOREHEAD_THRESHOLD;

          if (isForeheadPosition) {
            if (foreheadStableStart === null) {
              setForeheadStableStart(now);
            } else if (now - foreheadStableStart >= FOREHEAD_STABILITY_MS) {
              // Stable forehead position detected, start countdown
              setIntroStep("countdown");
              setCountdownValue(COUNTDOWN_SECONDS);
              setForeheadStableStart(null);
            }
          } else {
            // Moved away from forehead position, reset stability timer
            setForeheadStableStart(null);
          }
          return; // Don't process tilt gestures during calibration
        }

        // If we are waiting to advance, require a return to neutral
        if (pendingAdvanceRef.current && (status === "pass" || status === "correct")) {
          if (Math.abs(relativePitch) <= NEUTRAL_THRESHOLD) {
            if (neutralStartRef.current === null) neutralStartRef.current = now;
            if (now - (neutralStartRef.current ?? 0) >= NEUTRAL_HOLD_MS) {
              pendingAdvanceRef.current = false;
              neutralStartRef.current = null;
              lastTriggerRef.current = now;
              nextCard();
            }
          } else {
            // Left neutral zone; reset hold timer
            neutralStartRef.current = null;
          }
          return;
        }

        // Only process gestures during actual gameplay
        if (introStep !== "playing") return;

        // Debounce gesture triggers
        if (now - lastTriggerRef.current < DEBOUNCE_MS) return;

        // Improved tilt detection with deadzone, smoothing, and hysteresis
        let rawTilt = relativePitch;

        // Apply deadzone around 0
        if (Math.abs(rawTilt) < DEADZONE) {
          rawTilt = 0;
        }

        // Apply smoothing filter
        const smoothedTilt = lowpass(filteredTilt, rawTilt);
        setFilteredTilt(smoothedTilt);

        // Determine direction with hysteresis
        const newDirection = getTiltDirection(smoothedTilt, currentTiltDirection);

        // "hold" means keep previous state (hysteresis zone)
        const effectiveDirection = newDirection === "hold" ? currentTiltDirection : newDirection;

        // Only trigger when direction changes and we're not in neutral
        if (effectiveDirection !== currentTiltDirection && effectiveDirection !== "neutral") {
          setCurrentTiltDirection(effectiveDirection);

          // Trigger actions based on direction
          if (effectiveDirection === "backward" && status === "playing") {
            // Backward = away from face = toward forehead = CORRECT
            setStatus("correct");
            setCorrectCount(prev => prev + 1);
            setTotalCardsPlayed(prev => prev + 1);
            (navigator as any).vibrate?.(60);
            lastTriggerRef.current = now;
            pendingAdvanceRef.current = true;
            neutralStartRef.current = null;
          } else if (effectiveDirection === "forward" && status === "playing") {
            // Forward = toward face = toward chin = PASS
            setStatus("pass");
            setPassCount(prev => prev + 1);
            setTotalCardsPlayed(prev => prev + 1);
            (navigator as any).vibrate?.(30);
            lastTriggerRef.current = now;
            pendingAdvanceRef.current = true;
            neutralStartRef.current = null;
          }
        } else if (effectiveDirection !== currentTiltDirection) {
          // Update direction state even when going to neutral
          setCurrentTiltDirection(effectiveDirection);
        }
    };

    window.addEventListener("deviceorientation", handleMotion);

    // Handle orientation changes to keep mapping correct
    const handleOrientationChange = () => {
      // Orientation change events ensure getOrientationAngle() returns correct values
      // Update baseline pitch for the new orientation
      setBaselinePitch(getBaselinePitch(getOrientationAngle()));
    };
    window.addEventListener("orientationchange", handleOrientationChange, { passive: true });
    const screenOrientation = (window as any)?.screen?.orientation;
    screenOrientation?.addEventListener?.("change", handleOrientationChange);

    return () => {
      window.removeEventListener("deviceorientation", handleMotion);
      window.removeEventListener("orientationchange", handleOrientationChange);
      screenOrientation?.removeEventListener?.("change", handleOrientationChange);
    };
  }, [permissionStatus, isSupported, baselinePitch, status, nextCard, introStep, foreheadStableStart, filteredTilt, currentTiltDirection]);


  // No countdown; start plays immediately with calibrated baseline for landscape

  const card = cards[currentIndex];

  // Fallback UI for unsupported devices
  if (!isSupported) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gray-900 text-white p-6">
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
      <div className="flex flex-col items-center justify-center min-h-screen bg-gray-900 text-white p-6">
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

  return (
    <>
      {/* Game content (always visible). Card is auto-rotated to stay horizontal. */}
      <div className="flex flex-col min-h-screen bg-gray-900 text-white p-6">
      <div className="w-full max-w-xl mx-auto flex items-center justify-between">
        <div className="text-left">
          {title && <h1 className="text-2xl font-bold">{title}</h1>}
          <p className="text-sm opacity-75">Card {currentIndex + 1} of {cards.length}</p>
        </div>
        <div className="flex items-center gap-3">
          {introStep === "playing" && (
            <div className="px-2 py-1 rounded bg-gray-800 font-mono text-sm" aria-label="time remaining">
              {getTimeRemainingLabel()}
            </div>
          )}
          {onExit && (
            <button
              className="px-3 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-sm"
              onClick={onExit}
            >
              Back
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center">
      {(() => {
        const angle = getOrientationAngle();
        const rotateDeg = (angle === 0 || angle === 180) ? 90 : 0; // keep card horizontal
        return (
      <div
        onClick={async () => {
          if (introStep === "click") {
            // Request motion permissions first if not already granted
            if (permissionStatus === "unknown") {
              const granted = await enableMotion();
              if (granted) {
                setIntroStep("forehead");
              }
            } else if (permissionStatus === "granted") {
              setIntroStep("forehead");
            }
            // If permission was denied, do nothing (stay on click screen)
          }
        }}
        className={`w-80 h-48 flex items-center justify-center rounded-2xl text-4xl font-bold shadow-2xl transition-all duration-300 transform ${
          introStep === "click" || introStep === "forehead" || introStep === "countdown"
            ? "bg-blue-600 scale-100"
            : introStep === "done"
            ? "bg-gray-600 scale-100"
            : status === "playing"
            ? "bg-blue-600 scale-100"
            : status === "correct"
            ? "bg-green-600 scale-110"
            : "bg-red-600 scale-110"
        } ${introStep === "click" ? "cursor-pointer" : ""}`}
        style={{ transform: `rotate(${rotateDeg}deg)` }}
      >
        <div className="text-center">
          {introStep === "click"
            ? (permissionStatus === "denied" ? "Permission denied - try again" : "Click to begin")
            : introStep === "forehead"
            ? "Place on forehead"
            : introStep === "countdown"
            ? countdownValue
            : introStep === "done"
            ? (
                <div>
                  <div className="text-2xl mb-2">Game Over!</div>
                  <div className="text-lg mb-4">
                    <div>✅ Correct: {correctCount}</div>
                    <div>❌ Pass: {passCount}</div>
                    <div>Total: {totalCardsPlayed}</div>
                  </div>
                  <button
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-white font-medium"
                    onClick={() => {
                      // Reset game state
                      setIntroStep("click");
                      setCurrentIndex(0);
                      setStatus("playing");
                      setCorrectCount(0);
                      setPassCount(0);
                      setTotalCardsPlayed(0);
                      setGameStartTime(null);
                      setCountdownValue(null);
                      setForeheadStableStart(null);
                      setBaselinePitch(getBaselinePitch(getOrientationAngle()));
                    }}
                  >
                    Play Again
                  </button>
                </div>
              )
            : card.word}
          {introStep === "playing" && status === "correct" && <div className="text-2xl mt-2">✅</div>}
          {introStep === "playing" && status === "pass" && <div className="text-2xl mt-2">❌</div>}
        </div>
      </div>
        );
      })()}
      </div>
      </div>
    </>
  );
}
