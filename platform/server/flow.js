import { LOBBY } from '../phases.js';
import { flow, games, phaseInfo, currentGame } from './state.js';
import { cancel, freeze, gameNow, isPaused, later, thaw } from './clock.js';
import { broadcast } from './broadcast.js';
import { clearControls, releaseAll } from './controls.js';

// There is one phase timer. Each of these replaces the one before it.
let timer = null;
export function stopTimer() { cancel(timer); timer = null; flow.deadline = 0; }
// A timer that players see counting down.
export function countdown(ms, then) { stopTimer(); flow.deadline = gameNow() + ms; timer = later(then, ms); }
// A timer that players don't see.
export function after(ms, then) { cancel(timer); timer = later(then, ms); }

export function setPhase(phase, seconds, then) {
  stopTimer();
  flow.phase = phase;
  flow.since = Date.now();
  if (!phaseInfo().pausable) thaw();
  if (seconds) countdown(seconds * 1000, then);
  broadcast();
}
export function toLobby() {
  currentGame()?.stop?.();
  clearControls();
  setPhase(LOBBY);
}
export function start(which) {
  if (flow.phase !== LOBBY && !phaseInfo().over) return;
  games.find((g) => g.menu.some((m) => m.which === which))?.start(which);
}
// Short lock, so nobody restarts by accident while still tapping.
export function again() { if (phaseInfo().over && Date.now() - flow.since > 2800) currentGame().again?.(); }

export function pauseGame() {
  if (isPaused() || !phaseInfo().pausable) return;
  freeze();
  currentGame().onPause?.(releaseAll());
  broadcast();
}
export function resumeGame() { if (isPaused()) { thaw(); broadcast(); } }
