/** Shape of each card in decks.json (from build script). */
export type DeckCardJson = {
  text: string;
  symptoms: string;
  etiology: string;
  diagnostics: string;
  treatment: string;
};

export type DeckJson = {
  deck_name: string;
  num_cards?: number;
  cards: DeckCardJson[];
};

export type DecksFile = {
  decks: DeckJson[];
};

/** Runtime card passed into game components (after shuffle + ids). */
export type GameCard = {
  id: number;
  word: string;
  symptoms: string;
  etiology: string;
  diagnostics: string;
  treatment: string;
};

export function deckRowToGameCard(c: DeckCardJson, idx: number): GameCard {
  return {
    id: idx + 1,
    word: c.text,
    symptoms: c.symptoms ?? "",
    etiology: c.etiology ?? "",
    diagnostics: c.diagnostics ?? "",
    treatment: c.treatment ?? "",
  };
}
