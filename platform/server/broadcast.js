// What each screen is allowed to see. A game's own part of a view sits under the game's id.
import { players, hostStreams, flow, currentGame } from './state.js';
import { gameNow, isPaused } from './clock.js';
import { isHere } from './players.js';
import { urls } from './network.js';

const baseView = () => ({ phase: flow.phase, paused: isPaused(), msLeft: flow.deadline ? Math.max(0, flow.deadline - gameNow()) : 0 });
export function hostView() {
  const game = currentGame();
  return {
    ...baseView(), urls,
    players: [...players.values()].map((p) => ({ key: p.key, name: p.name, helper: p.helper, here: isHere(p), ...game?.hostPlayer?.(p) })),
    ...(game && { [game.id]: game.hostView() }),
  };
}
export function phoneView(p) {
  const game = currentGame();
  return { ...baseView(), name: p.name, helper: p.helper, jobs: p.jobs, ...(game && { [game.id]: game.phoneView(p) }) };
}

export const send = (res, data) => res.write(`data: ${JSON.stringify(data)}\n\n`);
export const sendToHost = (data) => { for (const res of hostStreams) send(res, data); };
export const sendToPhone = (p, data) => { for (const res of p.streams) send(res, data); };
export function broadcast() {
  sendToHost(hostView());
  for (const p of players.values()) sendToPhone(p, phoneView(p));
}
