// Shared by the server and the browser: finds which game a phase belongs to, and what the platform may do during it.
export const LOBBY = 'lobby';
export function indexPhases(games) {
  const phases = new Map([[LOBBY, { game: null }]]);
  for (const game of games) for (const [name, flags] of Object.entries(game.phases)) {
    if (phases.has(name)) throw new Error(`Two games use the phase "${name}".`);
    phases.set(name, { ...flags, game });
  }
  return phases;
}
