import React, { useMemo, useState } from "react";
import HeadsUpGame from "./HeadsUpGame";
import IndividualGame from "./IndividualGame";
import DeckList from "./components/DeckList";
import ModeSelect, { GameMode } from "./components/ModeSelect";
import { deckRowToGameCard, type DeckJson, type GameCard } from "./types/deck";
import decksData from "../decks.json";
import "./App.css";

// Fisher-Yates shuffle algorithm
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function App() {
  const decks = useMemo(() => (decksData as { decks: DeckJson[] }).decks, []);
  const [selectedDeckIndex, setSelectedDeckIndex] = useState<number | null>(null);
  const [mode, setMode] = useState<GameMode | null>(null);
  /** Bumped on "Play Again" so the deck reshuffles without leaving the game (same as re-entering the mode). */
  const [shuffleNonce, setShuffleNonce] = useState(0);

  const gameProps = useMemo(() => {
    if (selectedDeckIndex === null) return null;
    const deck = decks[selectedDeckIndex];
    const shuffled = shuffleArray(deck.cards);
    const cards: GameCard[] = shuffled.map((c, idx) => deckRowToGameCard(c, idx));
    return { deck, cards };
  }, [decks, selectedDeckIndex, shuffleNonce]);

  if (selectedDeckIndex !== null && mode !== null && gameProps) {
    const { deck, cards } = gameProps;
    const onExit = () => {
      setMode(null);
      setSelectedDeckIndex(null);
    };
    const reshuffleDeck = () => setShuffleNonce((n) => n + 1);

    if (mode === "collaborative") {
      return (
        <HeadsUpGame
          title={deck.deck_name}
          cards={cards}
          onExit={onExit}
          onPlayAgain={reshuffleDeck}
        />
      );
    }
    return (
      <IndividualGame
        title={deck.deck_name}
        cards={cards}
        onExit={onExit}
        onPlayAgain={reshuffleDeck}
      />
    );
  }

  if (selectedDeckIndex !== null) {
    const deck = decks[selectedDeckIndex];
    return (
      <ModeSelect
        deckName={deck.deck_name}
        onSelect={(m) => setMode(m)}
        onBack={() => setSelectedDeckIndex(null)}
      />
    );
  }

  return (
    <DeckList
      decks={decks}
      onSelect={(index) => {
        setSelectedDeckIndex(index);
        setMode(null);
      }}
    />
  );
}

export default App;
