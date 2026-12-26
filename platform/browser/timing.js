// Shows on a TV how evenly the live games are drawn. It stays up after a game, so there is time to read it.
import { el } from './dom.js';

const box = el('div');
box.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9;padding:8px 14px;border-radius:10px;background:#000c;color:#fff;font:600 20px/1.4 system-ui,sans-serif;white-space:pre;pointer-events:none';
let before = 0, second = null, game = null;
const fresh = (t) => ({ from:t, frames:0, late:0, gap:0, draw:0 });
const line = (name, x, t) => `${name}: ${Math.round(x.frames * 1000 / (t - x.from))} frames a second, longest gap ${Math.round(x.gap)} ms, slowest drawing ${x.draw.toFixed(1)} ms`;

export function gameStarted() { before = 0; second = game = null; box.remove(); }
// A pause is not a gap.
export function skipFrame() { before = 0; }
export function countFrame(t, draw) {
  if (before) {
    if (!second) second = fresh(before);
    if (!game) game = { ...fresh(0), time:0 };
    const gap = t - before;
    for (const x of [second, game]) { x.frames += 1; x.gap = Math.max(x.gap, gap); x.draw = Math.max(x.draw, draw); }
    game.time += gap; if (gap > 25) game.late += 1;
    if (t - second.from >= 1000) {
      box.textContent = `${line('Now', second, t)}\n${line('Whole game', game, game.time)}, ${game.late} of ${game.frames} frames late`;
      if (!box.isConnected) document.body.append(box);
      second = null;
    }
  } else second = null;
  before = t;
}
