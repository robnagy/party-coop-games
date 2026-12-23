import { LOBBY, indexPhases } from '../phases.js';

export const players = new Map(); // secret id -> player
export const hostStreams = new Set(); // the main screen that runs the game right now
export const flow = { phase: LOBBY, since: 0, deadline: 0 };
export const games = [];

let phases = indexPhases([]);
export function registerGames(list) {
  games.push(...list);
  phases = indexPhases(games);
}
export const phaseInfo = () => phases.get(flow.phase);
export const currentGame = () => phaseInfo().game;
