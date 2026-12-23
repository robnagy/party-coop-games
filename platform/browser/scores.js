// For games that keep a score for every player.
export const rank = (s) => [...s.players].sort((a, b) => b.score - a.score);
export function winnersLine(s) {
  const ranked = rank(s), winners = ranked.filter((p) => !p.helper && p.score === ranked[0].score).map((p) => p.name);
  return winners.length > 3 ? "It's a tie!" : winners.join(' and ') + (winners.length > 1 ? ' win!' : ' wins!');
}
