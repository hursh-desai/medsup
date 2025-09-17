import React from 'react';

export type Deck = {
  deck_name: string;
  num_cards?: number;
  cards: { text: string }[];
};

type DeckListProps = {
  decks: Deck[];
  onSelect: (index: number) => void;
};

export default function DeckList({ decks, onSelect }: DeckListProps) {
  return (
    <div className="min-h-screen bg-gray-900 text-white p-6">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-bold mb-4">Choose a Deck</h1>
        <p className="opacity-75 mb-6">Tap a deck to start playing.</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {decks.map((d, i) => (
            <button
              key={d.deck_name}
              onClick={() => onSelect(i)}
              className="text-left p-4 rounded-xl bg-gray-800 hover:bg-gray-700 transition-colors"
            >
              <div className="font-semibold text-lg">{d.deck_name}</div>
              <div className="text-sm opacity-75">{(d.num_cards ?? d.cards.length)} cards</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}


