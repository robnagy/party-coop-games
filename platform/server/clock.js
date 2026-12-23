// Game time stands still during a pause, and every game timer waits with it.
const timers = new Set();
let pausedAt = 0, pausedFor = 0;
export const isPaused = () => !!pausedAt;
export const gameNow = () => (pausedAt || Date.now()) - pausedFor;
export function later(fn, ms) {
  const t = { left: ms, since: 0, id: null };
  t.go = () => { t.since = Date.now(); t.id = setTimeout(() => { timers.delete(t); fn(); }, t.left); };
  timers.add(t);
  if (!pausedAt) t.go();
  return t;
}
export function cancel(t) { if (t) { clearTimeout(t.id); timers.delete(t); } }
export function freeze() {
  pausedAt = Date.now();
  for (const t of timers) { clearTimeout(t.id); t.left = Math.max(0, t.left - (pausedAt - t.since)); }
}
export function thaw() {
  if (!pausedAt) return;
  pausedFor += Date.now() - pausedAt;
  pausedAt = 0;
  for (const t of timers) t.go();
}
