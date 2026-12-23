// The full-screen canvas for live games. It is always H units high, and W follows the screen's shape.
import { $ } from './dom.js';
import { TV } from './session.js';

export const cv = $('stage'), g = cv.getContext('2d');
export const H = 900;
export let W = 1600;
let resized = false;
export function takeResized() { const was = resized; resized = false; return was; }
export function fit() {
  const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
  const dpr = Math.min(TV ? 1 : 2, devicePixelRatio || 1), cw = Math.round(w * dpr), ch = Math.round(h * dpr);
  if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; resized = true; }
  W = H * w / h;
}
new ResizeObserver(fit).observe(cv);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function words(text, x, y, size, color, align) { g.font = '800 ' + size + 'px "Avenir Next","Segoe UI",system-ui,sans-serif'; g.textAlign = align || 'left'; g.fillStyle = color; g.fillText(text, x, y); }
