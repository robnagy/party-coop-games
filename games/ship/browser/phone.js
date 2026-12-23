import { el } from '../../../platform/browser/dom.js';
import { post } from '../../../platform/browser/link.js';
import { buzz } from '../../../platform/browser/effects.js';
import { holdButton, pressable } from '../../../platform/browser/pad.js';
import { againButton, main, message, waiting } from '../../../platform/browser/phone.js';
import game, { JOBS } from '../game.js';

function tapButton() {
  const b = el('button', 'Tap!', { className:'job' }); b.style.background = '#ff7b88'; let count = 0;
  return pressable(b, () => { count += 1; b.textContent = count; buzz(10); post('tap', { count }); });
}
function flightOver(n) {
  const more = n.previous - n.cells + 1;
  message(n.cells + (n.cells === 1 ? ' cell' : ' cells'), n.record ? 'New best!' : !n.previous ? "That's the score to beat." : more + ' more would have beaten your best.');
  if (n.award) { const card = el('div', null, { className:'award' }); card.append(el('h2', n.award.title), el('p', n.award.detail)); main.append(card); }
  againButton('Again!');
}
export default {
  ...game,
  header: (s) => s.phase === 'ship' && { label:'New job in ' },
  bodyClass: (s) => s.phase === 'ship' ? 'cabin' : '',
  key: (s) => s.phase === 'ship' && [s.ship.deal, s.jobs, s.ship.rescue, s.ship.practice],
  draw(s) {
    if (s.phase === 'shipover') { if (s.ship.practice) waiting(s); else flightOver(s.ship.result); }
    else if (s.ship.practice) message('Practice flight', "Someone is practising on the laptop. You're still in.");
    else if (s.ship.rescue) main.append(el('h1', 'Save the ship!'), tapButton());
    else if (s.jobs.length) main.append(...s.jobs.map((job) => holdButton(job, JOBS[job])));
    else message('You are up next', 'You get a job at the next swap.');
  },
};
