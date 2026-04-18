/** Normalize for comparison: trim, lowercase, collapse whitespace */
export function normalizeAnswerText(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * True if the user's guess matches the card's official answer using
 * case-insensitive regex with flexible whitespace between words.
 */
export function guessMatchesCardAnswer(guess: string, cardAnswer: string): boolean {
  const g = normalizeAnswerText(guess);
  const a = normalizeAnswerText(cardAnswer);
  if (!g || !a) return false;
  if (g === a) return true;
  const pattern = escapeRegExp(a).replace(/ /g, "\\s+");
  return new RegExp(`^${pattern}$`, "i").test(g);
}
