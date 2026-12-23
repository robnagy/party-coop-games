// Buttons that a player holds down. The phone keeps repeating what it holds, and counts every press.
import { el } from './dom.js';
import { post } from './link.js';
import { buzz } from './effects.js';

const held = new Set(), presses = {};
let seq = 0;
function sendHeld() { seq = Math.max(seq + 1, Date.now()); post('hold', { seq, held:[...held], presses }); }
setInterval(() => { if (held.size) sendHeld(); }, 200);
export function letGo() { if (!held.size) return; held.clear(); document.querySelectorAll('.job').forEach((b) => b.classList.remove('on')); sendHeld(); }
export function forgetHeld() { held.clear(); }
addEventListener('blur', letGo);
export function holdButton(job, [label, color]) {
  const b = el('button', label, { className:'job' }); b.style.background = color;
  const down = () => { if (held.has(job)) return; held.add(job); presses[job] = (presses[job] || 0) + 1; b.classList.add('on'); buzz(15); sendHeld(); };
  const up = () => { if (!b.isConnected || !held.delete(job)) return; b.classList.remove('on'); sendHeld(); };
  b.onpointerdown = (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} down(); };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = up;
  b.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); down(); } };
  b.onkeyup = up;
  return b;
}
// A button that reacts to every single press.
export function pressable(b, press) {
  b.onpointerdown = (e) => { e.preventDefault(); press(e.clientX, e.clientY); };
  b.onkeydown = (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(innerWidth / 2, innerHeight / 2); } };
  return b;
}
