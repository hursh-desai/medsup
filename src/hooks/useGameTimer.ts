import { useState, useEffect, useCallback } from "react";

export type IntroStep = "click" | "forehead" | "countdown" | "playing" | "done";

interface UseGameTimerProps {
  introStep: IntroStep;
  onCountdownFinished: () => void;
  onGameFinished: () => void;
  countdownSeconds?: number;
  gameDurationMs?: number;
}

interface UseGameTimerReturn {
  countdownValue: number | null;
  gameStartTime: number | null;
  nowTick: number;
  getTimeRemainingLabel: () => string | null;
  startCountdown: () => void;
  startGame: () => void;
}

/**
 * Custom hook for managing game timing (countdown, game timer, and tick updates)
 */
export function useGameTimer({
  introStep,
  onCountdownFinished,
  onGameFinished,
  countdownSeconds = 3,
  gameDurationMs = 60000,
}: UseGameTimerProps): UseGameTimerReturn {
  const [countdownValue, setCountdownValue] = useState<number | null>(null);
  const [gameStartTime, setGameStartTime] = useState<number | null>(null);
  const [nowTick, setNowTick] = useState<number>(Date.now());

  // Countdown timer effect
  useEffect(() => {
    if (countdownValue !== null && countdownValue > 0) {
      const timer = setTimeout(() => {
        setCountdownValue(countdownValue - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else if (countdownValue === 0) {
      // Countdown finished, start the game
      onCountdownFinished();
      setCountdownValue(null);
    }
  }, [countdownValue, onCountdownFinished]);

  // Game timer effect
  useEffect(() => {
    if (gameStartTime !== null) {
      const timer = setTimeout(() => {
        // Game over - time's up
        onGameFinished();
      }, gameDurationMs);
      return () => clearTimeout(timer);
    }
  }, [gameStartTime, onGameFinished, gameDurationMs]);

  // Tick to refresh remaining time display
  useEffect(() => {
    if (introStep === "playing" && gameStartTime !== null) {
      const id = setInterval(() => setNowTick(Date.now()), 250);
      return () => clearInterval(id);
    }
  }, [introStep, gameStartTime]);

  const getTimeRemainingLabel = useCallback((): string | null => {
    if (introStep !== "playing" || gameStartTime === null) return null;
    const remainingMs = Math.max(0, gameDurationMs - (nowTick - gameStartTime));
    const totalSeconds = Math.ceil(remainingMs / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }, [introStep, gameStartTime, nowTick, gameDurationMs]);

  const startCountdown = useCallback(() => {
    setCountdownValue(countdownSeconds);
  }, [countdownSeconds]);

  const startGame = useCallback(() => {
    setGameStartTime(Date.now());
  }, []);

  return {
    countdownValue,
    gameStartTime,
    nowTick,
    getTimeRemainingLabel,
    startCountdown,
    startGame,
  };
}
