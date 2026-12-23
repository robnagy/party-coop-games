// Things that move across the table. They are drawn above the seats, because every change to the table draws the seats again.
import { $ } from '../../../platform/browser/dom.js';

export const calm = matchMedia('(prefers-reduced-motion:reduce)');
let timers = [];
export function later(ms, run) { timers.push(setTimeout(run, ms)); }
export function forgetTimers() { timers.forEach(clearTimeout); timers = []; }
export function clearFlights() { forgetTimers(); $('flying').replaceChildren(); }
// from and to are elements, or their earlier position. Something that stays is removed by clearFlights.
export function fly(thing, from, to, { time = 480, stay } = {}) {
  if (calm.matches) return;
  $('flying').append(thing);
  const at = (place) => { const r = place.getBoundingClientRect?.() || place; return `translate(${r.left + r.width / 2 - thing.offsetWidth / 2}px,${r.top + r.height / 2 - thing.offsetHeight / 2}px)`; };
  thing.animate([{ transform:at(from) }, { transform:at(to) }], { duration:time, easing:'cubic-bezier(.3,0,.2,1)', fill:stay ? 'forwards' : 'none' }).onfinish = () => { if (!stay) thing.remove(); };
}
