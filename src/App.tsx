import React, { useMemo, useState } from 'react';
import HeadsUpGame, { GameCard } from './HeadsUpGame';
import DeckList, { Deck } from './components/DeckList';
import './App.css';
import decksData from '../decks.json';

type DeckJson = {
  decks: {
    deck_name: string;
    num_cards?: number;
    cards: { text: string }[];
  }[];
};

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
  const decks = useMemo(() => (decksData as DeckJson).decks, []);
  const [selectedDeckIndex, setSelectedDeckIndex] = useState<number | null>(null);

  if (selectedDeckIndex !== null) {
    const deck = decks[selectedDeckIndex];
    // Shuffle the cards before creating GameCard objects
    const shuffledCards = shuffleArray(deck.cards);
    const cards: GameCard[] = shuffledCards.map((c, idx) => ({ id: idx + 1, word: c.text }));
    return (
      <HeadsUpGame
        title={deck.deck_name}
        cards={cards}
        onExit={() => setSelectedDeckIndex(null)}
      />
    );
  }

  return (
    <DeckList decks={decks as Deck[]} onSelect={setSelectedDeckIndex} />
  );
}

export default App;
