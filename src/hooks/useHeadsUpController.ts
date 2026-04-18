import { useState, useRef, useCallback } from "react";
import type { GameCard } from "../types/deck";

export type GameStatus = "playing" | "correct" | "pass";
export type IntroStep = "click" | "forehead" | "countdown" | "playing" | "done";

interface UseHeadsUpControllerProps {
  cards: GameCard[];
  onGameFinished: () => void;
}

interface UseHeadsUpControllerReturn {
  // Game state
  currentIndex: number;
  status: GameStatus;
  correctCount: number;
  passCount: number;
  totalCardsPlayed: number;
  introStep: IntroStep;

  // Game actions
  setIntroStep: (step: IntroStep) => void;
  setStatus: (status: GameStatus) => void;
  advanceToNextCard: () => void;
  resetGame: () => void;
  recordCorrect: () => void;
  recordPass: () => void;

  // Refs for motion handling
  lastTriggerRef: React.MutableRefObject<number>;
  pendingAdvanceRef: React.MutableRefObject<boolean>;
  neutralStartRef: React.MutableRefObject<number | null>;
  dirRef: React.MutableRefObject<"neutral" | "forward" | "backward">;
  statusRef: React.MutableRefObject<GameStatus>;
  cardsLengthRef: React.MutableRefObject<number>;
}

/**
 * Custom hook for managing Heads Up game state and actions
 */
export function useHeadsUpController({
  cards,
  onGameFinished,
}: UseHeadsUpControllerProps): UseHeadsUpControllerReturn {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [status, setStatus] = useState<GameStatus>("playing");
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [passCount, setPassCount] = useState<number>(0);
  const [totalCardsPlayed, setTotalCardsPlayed] = useState<number>(0);
  const [introStep, setIntroStepState] = useState<IntroStep>("click");

  const setIntroStep = useCallback((step: IntroStep) => {
    setIntroStepState(step);
  }, []);

  // Refs for motion handling
  const lastTriggerRef = useRef<number>(0);
  const pendingAdvanceRef = useRef<boolean>(false);
  const neutralStartRef = useRef<number | null>(null);
  const dirRef = useRef<"neutral" | "forward" | "backward">("neutral");
  const statusRef = useRef<GameStatus>(status);
  const cardsLengthRef = useRef<number>(cards.length);

  // Update statusRef when status changes
  statusRef.current = status;
  cardsLengthRef.current = cards.length;

  const advanceToNextCard = useCallback(() => {
    setCurrentIndex(prev => {
      const next = (prev + 1) % (cardsLengthRef.current || 1);
      setStatus("playing");
      if (next === 0) onGameFinished();
      return next;
    });
  }, [onGameFinished]);

  const resetGame = useCallback(() => {
    setIntroStep("click");
    setCurrentIndex(0);
    setStatus("playing");
    setCorrectCount(0);
    setPassCount(0);
    setTotalCardsPlayed(0);
    lastTriggerRef.current = 0;
    pendingAdvanceRef.current = false;
    neutralStartRef.current = null;
    dirRef.current = "neutral";
  }, [setIntroStep]);

  const recordCorrect = useCallback(() => {
    setStatus("correct");
    setCorrectCount(c => c + 1);
    setTotalCardsPlayed(t => t + 1);
  }, []);

  const recordPass = useCallback(() => {
    setStatus("pass");
    setPassCount(p => p + 1);
    setTotalCardsPlayed(t => t + 1);
  }, []);

  return {
    // Game state
    currentIndex,
    status,
    correctCount,
    passCount,
    totalCardsPlayed,
    introStep,

    // Game actions
    setIntroStep,
    setStatus,
    advanceToNextCard,
    resetGame,
    recordCorrect,
    recordPass,

    // Refs for motion handling
    lastTriggerRef,
    pendingAdvanceRef,
    neutralStartRef,
    dirRef,
    statusRef,
    cardsLengthRef,
  };
}
