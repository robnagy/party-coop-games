import { $, el } from '../../../platform/browser/dom.js';
import { crewHere, post } from '../../../platform/browser/session.js';
import { beep } from '../../../platform/browser/sound.js';
import { cardEl, num } from './cards.js';
import game from '../game.js';

let tableKey = '';
function pokerTitle(k) {
  if (k.stage === 'wait') return 'Waiting for players';
  if (k.stage === 'result') return k.lines.join(' · ');
  const now = k.seats.find((x) => x.turn);
  return now ? now.name + "'s turn" : k.board.length ? 'Next card' : 'Dealing';
}
function update(s) {
  const k = s.phase === 'poker' ? s.poker : null; $('felt').hidden = !k;
  if (!k) { tableKey = ''; return; }
  const key = [k.hands, k.stage, k.board.length, k.move].join();
  if (key !== tableKey) {
    if (k.stage === 'result') [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, f, .2, 'triangle', .11), i * 120));
    else if (tableKey && tableKey.split(',')[2] !== String(k.board.length)) beep(900, 400, .07, 'triangle', .12); else beep(1500, 900, .04, 'triangle', .1);
    tableKey = key;
  }
  const lit = (c) => k.lit ? k.lit.includes(c) ? 'lit' : 'dim' : '';
  $('board').replaceChildren(...[0, 1, 2, 3, 4].map((i) => k.board[i] ? cardEl(k.board[i], lit(k.board[i])) : el('div', '', 'pc empty')));
  $('pot').textContent = 'Pot: ' + num(k.pot);
  $('seats').className = k.seats.length + (k.out || []).length > 4 ? 'many' : '';
  $('seats').replaceChildren(...k.seats.map((x) => {
    const d = el('div', '', 'seat' + (x.turn ? ' turn' : '') + (x.folded ? ' fold' : '') + (x.won ? ' won' : '')), who = el('div', '', 'who'), hand = el('div', '', 'hand');
    who.append(el('span', x.name)); if (x.dealer) who.append(el('i', 'Dealer'));
    hand.append(...(x.folded ? [] : x.cards || [null, null]).map((c) => cardEl(c, c ? lit(c) === 'lit' && x.won ? 'lit' : '' : '')));
    d.append(who, el('p', num(x.chips) + ' chips' + (x.bet ? ' · bet ' + x.bet : '')), hand, el('p', x.hand || x.last)); return d;
  }), ...(k.out || []).map((x) => { const d = el('div', '', 'seat fold'), who = el('div', '', 'who'); who.append(el('span', x.name)); d.append(who, el('p', x.chips ? 'In the next hand' : 'Out of chips')); return d; }));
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
  goAway() { tableKey = ''; },
};
