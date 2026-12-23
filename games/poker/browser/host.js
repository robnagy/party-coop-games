import { $, el } from '../../../platform/browser/dom.js';
import { crewHere, post } from '../../../platform/browser/session.js';
import { beep } from '../../../platform/browser/sound.js';
import { cardEl, num } from './cards.js';
import { chipPiles, chipsFor } from './chips.js';
import { clink, knock, slide } from './noises.js';
import game from '../game.js';

// before is undefined until this screen has drawn something, so opening it in the middle of a hand doesn't replay the bets.
let tableKey = '', before;
const calm = matchMedia('(prefers-reduced-motion:reduce)');
function pokerTitle(k) {
  if (k.stage === 'wait') return 'Waiting for players';
  if (k.stage === 'result') return k.lines.join(' · ');
  const now = k.seats.find((x) => x.turn);
  return now ? now.name + "'s turn" : k.board.length ? 'Next card' : 'Dealing';
}
function changes(k) {
  const was = before && before.hands === k.hands ? before : null, old = (x) => was?.seats.find((y) => y.name === x.name);
  const sameStreet = was && was.board.length === k.board.length;
  return {
    paid: k.stage === 'play' && (!was || sameStreet) ? k.seats.map((x) => x.bet - (old(x)?.bet || 0)) : [],
    folded: !!was && k.seats.some((x) => x.folded && old(x) && !old(x).folded),
    checked: !!sameStreet && k.seats.some((x) => x.last === 'Check' && old(x)?.turn),
    dealt: !was || !sameStreet,
  };
}
function playSounds(k, { paid, folded, checked, dealt }) {
  const chips = paid.reduce((sum, n) => sum + (n > 0 ? chipsFor(n).length : 0), 0);
  if (k.stage === 'result') {
    [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, f, .2, 'triangle', .11), i * 120));
    clink(16, .3); return;
  }
  if (dealt) beep(900, 400, .07, 'triangle', .12);
  if (chips) clink(Math.min(12, chips + 2), .25); else if (folded) slide(); else if (checked) knock();
}
// The flying chips are outside #seats, because every change to the table draws the seats again.
function fly(amount, from, to) {
  if (calm.matches) return;
  const chips = chipPiles(amount); $('flying').append(chips);
  const at = (e) => { const r = e.getBoundingClientRect(); return `translate(${r.left + r.width / 2 - chips.offsetWidth / 2}px,${r.top + r.height / 2 - chips.offsetHeight / 2}px)`; };
  chips.animate([{ transform:at(from) }, { transform:at(to) }], { duration:480, easing:'cubic-bezier(.3,0,.2,1)' }).onfinish = () => chips.remove();
}
function update(s) {
  const k = s.phase === 'poker' ? s.poker : null; $('felt').hidden = !k;
  if (!k) { tableKey = ''; before = null; $('flying').replaceChildren(); return; }
  const key = [k.hands, k.stage, k.board.length, k.move].join();
  const change = key === tableKey || before === undefined ? null : changes(k);
  if (change) playSounds(k, change);
  tableKey = key;
  before = k; // also between moves, in case somebody changes their name
  const lit = (c) => k.lit ? k.lit.includes(c) ? 'lit' : 'dim' : '';
  $('board').replaceChildren(...[0, 1, 2, 3, 4].map((i) => k.board[i] ? cardEl(k.board[i], lit(k.board[i])) : el('div', '', 'pc empty')));
  $('pot').textContent = 'Pot: ' + num(k.pot);
  // Once the hand is over, the pot's chips are in the winners' piles.
  $('potchips').replaceChildren(chipPiles(k.stage === 'result' ? 0 : k.pot));
  $('seats').className = k.seats.length + (k.out || []).length > 4 ? 'many' : '';
  $('seats').replaceChildren(...k.seats.map((x) => {
    const d = el('div', '', 'seat' + (x.turn ? ' turn' : '') + (x.folded ? ' fold' : '') + (x.won ? ' won' : '')), who = el('div', '', 'who'), hand = el('div', '', 'hand');
    who.append(el('span', x.name)); if (x.dealer) who.append(el('i', 'Dealer'));
    hand.append(...(x.folded ? [] : x.cards || [null, null]).map((c) => cardEl(c, c ? lit(c) === 'lit' && x.won ? 'lit' : '' : '')));
    d.append(who, el('p', num(x.chips) + ' chips' + (x.bet ? ' · bet ' + x.bet : '')), chipPiles(x.chips), hand, el('p', x.hand || x.last)); return d;
  }), ...(k.out || []).map((x) => { const d = el('div', '', 'seat fold'), who = el('div', '', 'who'); who.append(el('span', x.name)); d.append(who, el('p', x.chips ? 'In the next hand' : 'Out of chips')); return d; }));
  if (change) k.seats.forEach((x, i) => {
    const seat = $('seats').children[i].querySelector('.chips');
    if (k.stage === 'result') { if (x.won) fly(x.won, $('potchips'), seat); } else if (change.paid[i] > 0) fly(change.paid[i], seat, $('potchips'));
  });
}
export default {
  ...game,
  bodyClass: (s) => s.phase === 'poker' ? 'table' : '',
  title: (s) => s.phase === 'poker' ? pokerTitle(s.poker) : s.poker.final.length ? s.poker.final[0].name + ' comes first!' : 'Poker is over',
  status(s, left) {
    if (s.phase === 'pokerover') return 'Final chips';
    const k = s.poker;
    return 'Hand ' + k.hands + ' · Blinds ' + k.small + ' and ' + k.big + (left ? ' · ' + (k.stage === 'result' ? left.replace(' left', '') + ' to the next hand' : left) : '');
  },
  cards: (s) => s.phase === 'pokerover' ? s.poker.final.map((x, i) => {
    const card = el('div', x.name, 'card'); if (!i) card.classList.add('top');
    card.append(el('small', num(x.chips) + ' chips' + (x.rebuys ? ' after getting new ones' : ''))); return card;
  }) : [],
  nextButton(s) {
    if (s.phase === 'pokerover') return { label:'New game', disabled:crewHere(s) < 2, click:() => post('start', { which:'poker' }) };
    const { stage, move, seats } = s.poker;
    return { label:stage === 'result' ? 'Deal the next hand' : 'Skip this player', disabled:stage === 'play' && !seats.some((x) => x.turn), click:() => post('pokernext', { stage, move }) };
  },
  stopButton: () => ({ label:'End poker', click:() => post('pokerstop', {}) }),
  update,
  goAway() { tableKey = ''; before = undefined; $('flying').replaceChildren(); },
};
