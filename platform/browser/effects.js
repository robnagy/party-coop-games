// Effects: each person's choice stays on their own phone.
import { $ } from './dom.js';

const canBuzz = 'vibrate' in navigator;
let fx = { flash:!matchMedia('(prefers-reduced-motion:reduce)').matches, buzz:true };
try { fx = Object.assign(fx, JSON.parse(localStorage.getItem('party-fx') || '{}')); } catch {}
export function buzz(pattern) { if (fx.buzz && canBuzz) navigator.vibrate(pattern); }
export function flash(color) {
  if (!fx.flash) return;
  $('flash').style.background = color;
  $('flash').animate([{ opacity:.7 }, { opacity:0 }], { duration:600, easing:'ease-out' });
}
$('fxflash').checked = fx.flash; $('fxbuzz').checked = fx.buzz;
$('fxbuzzrow').hidden = !canBuzz; $('nobuzz').hidden = canBuzz;
$('fxflash').onchange = $('fxbuzz').onchange = () => {
  fx = { flash:$('fxflash').checked, buzz:$('fxbuzz').checked };
  try { localStorage.setItem('party-fx', JSON.stringify(fx)); } catch {}
  if (fx.buzz) buzz(40); else if (canBuzz) navigator.vibrate(0);
};
