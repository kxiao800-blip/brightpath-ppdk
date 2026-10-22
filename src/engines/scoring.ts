/**
 * Star rules (PRD F5 / §9.1): 1 star = participation, 2 = at least half of
 * the questions answered independently, 3 = at least 80%. Shared by every
 * engine so the score interpretation is identical everywhere.
 */
export function starsFor(correctCount: number, totalItems: number): 1 | 2 | 3 {
  if (totalItems <= 0) return 1;
  const ratio = correctCount / totalItems;
  if (ratio >= 0.8) return 3;
  if (ratio >= 0.5) return 2;
  return 1;
}
