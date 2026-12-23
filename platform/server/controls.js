// Buttons that players hold down on their phones. A game deals them out by setting p.jobs.
import { players } from './state.js';

export const newControls = () => ({ jobs: [], held: [], since: {}, usage: newUsage(), heldAt: 0, seq: 0, starAt: 0 });
// How long each button was held, and how many presses there were.
export const newUsage = () => ({ seconds: {}, presses: 0 });
export function setHeld(p, list) {
  const now = Date.now();
  for (const job of p.held) if (!list.includes(job)) p.usage.seconds[job] = (p.usage.seconds[job] || 0) + (now - p.since[job]) / 1000;
  for (const job of list) if (!p.held.includes(job)) { p.since[job] = now; p.usage.presses += 1; }
  p.held = list;
}
// Stores what a phone says it is holding. True if that is a change.
export function takeHold(p, { seq, held }) {
  p.seq = seq;
  p.heldAt = Date.now();
  const before = p.held.join();
  setHeld(p, p.jobs.filter((j) => held.includes(j)));
  return p.held.join() !== before;
}
export function clearControls() { for (const p of players.values()) { setHeld(p, []); p.jobs = []; } }
function release(which) {
  const released = [...players.values()].filter((p) => p.held.length && which(p));
  for (const p of released) setHeld(p, []);
  return released;
}
export const releaseAll = () => release(() => true);
// Phones repeat what they are holding, so a lost connection lets go of the button.
export const releaseStale = () => release((p) => Date.now() - p.heldAt > 900);
