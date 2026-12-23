// Before the first hand: everyone takes a seat, then the cards are shuffled and dealt. The server waits OPENING_SECONDS for it.
import { $ } from '../../../platform/browser/dom.js';
import { beep } from '../../../platform/browser/sound.js';
import { cardEl } from './cards.js';
import { calm, fly, later } from './flights.js';
import { clink, flick, shuffle } from './noises.js';

const SIT = 500, SHUFFLE = 2700, DEAL = 3750;
const stepFor = (count) => Math.min(250, 1800 / count);
let began = -Infinity;
const seatNow = (place) => document.querySelector(`.seat[data-place="${place}"]`);

function shuffleCards() {
  shuffle(); if (calm.matches) return;
  for (let i = 0; i < 10; i++) {
    const card = cardEl(null); card.style.setProperty('--w', 'clamp(40px,5vw,96px)'); $('flying').append(card);
    const r = $('board').getBoundingClientRect(), x = r.left + r.width / 2 - card.offsetWidth / 2, y = r.top + r.height / 2 - card.offsetHeight / 2 - i, apart = card.offsetWidth * (i % 2 ? .75 : -.75);
    const middle = `translate(${x}px,${y}px)`, side = `translate(${x + apart}px,${y}px) rotate(${i % 2 ? 7 : -7}deg)`;
    card.animate([{ transform:middle }, { transform:side, offset:.35 }, { transform:middle }], { duration:430, delay:i * 9, iterations:2, easing:'ease-in-out', fill:'both' });
  }
}
function dealTo(place, second) {
  const hand = seatNow(place)?.querySelector('.hand'); if (!hand) return;
  flick(); if (calm.matches) return;
  const card = cardEl(null), r = hand.getBoundingClientRect(); card.style.setProperty('--w', getComputedStyle(hand).getPropertyValue('--w')); $('flying').append(card);
  const { offsetWidth:width, offsetHeight:height } = card;
  fly(card, $('board'), { left:r.left + second * (width + 4), top:r.top, width, height }, { time:280, stay:true });
}
export function startOpening(places) {
  began = performance.now(); const n = places.length;
  [392, 523, 659, 784].forEach((f, i) => later(i * 110, () => beep(f, f, .22, 'triangle', .1)));
  if (!calm.matches) $('felt').animate([{ opacity:0, transform:'scale(.92)' }, { opacity:1, transform:'none' }], { duration:420, easing:'ease-out' });
  places.forEach((_, i) => later(SIT + i * stepFor(n), () => clink(4)));
  later(SHUFFLE, shuffleCards);
  // The first player in the list deals, so the first card goes to the next one.
  for (let i = 0; i < n * 2; i++) later(DEAL + i * 1200 / (n * 2), () => dealTo(places[(i + 1) % n], i < n ? 0 : 1));
}
// The seats can be drawn again halfway, so each one picks up where it was.
export function sitDown(seats) {
  const passed = performance.now() - began; if (calm.matches || passed > SHUFFLE) return;
  seats.forEach((seat, i) => seat.animate([{ opacity:0, transform:'scale(.6)' }, { opacity:1, transform:'scale(1.05)', offset:.7 }, { opacity:1, transform:'none' }], { duration:350, delay:SIT + i * stepFor(seats.length) - passed, fill:'backwards' }));
}
