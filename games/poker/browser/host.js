import { $, el } from '../../../platform/browser/dom.js';
import { crewHere, post } from '../../../platform/browser/session.js';
import { beep } from '../../../platform/browser/sound.js';
import { cardEl, num } from './cards.js';
import { chipPiles, chipsFor } from './chips.js';
import { clearFlights, fly, forgetTimers, later } from './flights.js';
import { clink, knock, slide } from './noises.js';
import { sitDown, startOpening } from './opening.js';
import game from '../game.js';

// before is undefined until this screen has drawn something, so opening it in the middle of a hand doesn't replay the bets.
let tableKey = '', before;
// The bets on screen, and the moment in the game for which they are already in the pot.
let shownBets = [], collectedAt = '';
function pokerTitle(k) {
  if (k.stage === 'start') return 'Shuffle up and deal!';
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
function playSounds(k, { paid, folded, checked, dealt }, delay) {
  const chips = paid.reduce((sum, n) => sum + (n > 0 ? chipsFor(n).length : 0), 0);
  if (k.stage === 'result') {
    [523, 659, 784].forEach((f, i) => later(delay * 1000 + i * 120, () => beep(f, f, .2, 'triangle', .11)));
    clink(16, delay + .3); return;
  }
  if (dealt) beep(900, 400, .07, 'triangle', .12);
  if (chips) clink(Math.min(12, chips + 2), .25); else if (folded) slide(); else if (checked) knock();
}
// Clockwise from the top left, so play moves round the table the way it does with real cards.
function seatAround(seats) {
  const ends = seats.length > 3 ? 1 : 0, top = Math.ceil((seats.length - ends * 2) / 2), right = top + ends, bottom = seats.length - ends;
  $('seatstop').replaceChildren(...seats.slice(0, top)); $('seatsright').replaceChildren(...seats.slice(top, right));
  $('seatsbottom').replaceChildren(...seats.slice(right, bottom).reverse()); $('seatsleft').replaceChildren(...seats.slice(bottom));
}
const betPile = (amount) => chipPiles(amount, 5);
// Slides bets into the pot, from where they were last drawn.
function collect(bets) {
  if (!bets.length) return;
  clink(Math.min(12, 3 + bets.length * 2), .2);
  for (const { place, amount } of bets) fly(betPile(amount), place, $('potchips'));
}
function showPot(total, waiting) {
  $('pot').textContent = 'Pot: ' + num(total - waiting); $('withbets').textContent = waiting ? num(total) + ' with bets' : '';
}
// Nobody is left to act: the bets go to the pot shortly before the next card.
function endRound(k, key) {
  if (key !== tableKey) return;
  const bets = shownBets.map((b) => ({ ...b, place:b.pile.getBoundingClientRect() }));
  collectedAt = key; shownBets = [];
  for (const b of document.querySelectorAll('.bet')) b.remove();
  showPot(k.pot, 0); $('potchips').replaceChildren(chipPiles(k.pot)); collect(bets);
}
function drawSeat(k, x, bet) {
  const inHand = k.seats.includes(x), opening = k.stage === 'start', who = el('div', '', 'who');
  const d = el('div', '', 'seat' + (x.turn ? ' turn' : '') + (x.folded || !(inHand || opening) ? ' fold' : '') + (x.won ? ' won' : '')); d.dataset.place = x.place; d.append(who);
  who.append(el('span', x.name)); if (x.dealer) who.append(el('i', 'Dealer'));
  if (!inHand && !opening) { d.append(el('p', x.chips ? 'In the next hand' : 'Out of chips')); return { d }; }
  const hand = el('div', '', 'hand'), pile = chipPiles(x.chips), lit = (c) => c && x.won && k.lit?.includes(c) ? 'lit' : '';
  hand.append(...(x.folded || opening ? [] : x.cards || [null, null]).map((c) => cardEl(c, lit(c))), pile);
  d.append(el('p', num(x.chips) + ' chips'), hand, el('p', x.hand || x.last));
  if (!bet) return { d, pile };
  const spot = el('div', '', 'bet'), stake = betPile(bet); spot.append(stake, el('b', num(bet))); d.append(spot);
  return { d, pile, stake };
}
function update(s) {
  const k = s.phase === 'poker' ? s.poker : null; $('felt').hidden = !k;
  if (!k) { tableKey = ''; before = null; shownBets = []; clearFlights(); return; }
  const key = [k.hands, k.stage, k.board.length, k.move].join();
  const change = key === tableKey || before === undefined ? null : changes(k), opening = k.stage === 'start';
  if (change && before?.stage === 'start') clearFlights();
  tableKey = key;
  before = k; // also between moves, in case somebody changes their name
  const betOf = (x) => collectedAt === key ? 0 : x.bet || 0, waiting = k.seats.reduce((sum, x) => sum + betOf(x), 0);
  // The hand can end with bets still in front of the players, when everyone else folds.
  const leftOver = change && !waiting ? shownBets.map((b) => ({ ...b, place:b.pile.getBoundingClientRect() })) : [];
  if (change && !opening) playSounds(k, change, leftOver.length ? .55 : 0);
  $('board').replaceChildren(...[0, 1, 2, 3, 4].map((i) => k.board[i] ? cardEl(k.board[i], k.lit ? k.lit.includes(k.board[i]) ? 'lit' : 'dim' : '') : el('div', '', 'pc empty')));
  showPot(k.pot, waiting);
  // Once the hand is over, the pot's chips are in the winners' piles.
  $('potchips').replaceChildren(chipPiles(k.stage === 'result' ? 0 : k.pot - waiting));
  const people = [...k.seats, ...(k.out || [])].sort((a, b) => a.place - b.place), drawn = people.map((x) => drawSeat(k, x, betOf(x)));
  seatAround(drawn.map((x) => x.d));
  shownBets = drawn.flatMap((x, i) => x.stake ? [{ pile:x.stake, amount:betOf(people[i]) }] : []);
  if (change && opening) startOpening(people.map((x) => x.place));
  if (opening) sitDown(drawn.map((x) => x.d));
  if (!change || opening) return;
  collect(leftOver);
  people.forEach((x, i) => {
    const paid = change.paid[k.seats.indexOf(x)];
    if (paid > 0) fly(betPile(paid), drawn[i].pile, drawn[i].stake);
    if (k.stage === 'result' && x.won) later(leftOver.length ? 550 : 0, () => { if (key === tableKey) fly(chipPiles(x.won), $('potchips'), document.querySelector(`.seat[data-place="${x.place}"] .chips`)); });
  });
  if (k.stage === 'play' && waiting && !k.seats.some((x) => x.turn)) later(560, () => endRound(k, key));
}
export default {
  ...game,
  bodyClass: (s) => s.phase === 'poker' ? 'table' : '',
  title: (s) => s.phase === 'poker' ? pokerTitle(s.poker) : s.poker.final.length ? s.poker.final[0].name + ' comes first!' : 'Poker is over',
  status(s, left) {
    if (s.phase === 'pokerover') return 'Final chips';
    const k = s.poker;
    if (k.stage === 'start') return 'Everyone starts with ' + num(k.out[0]?.chips || 0) + ' chips · Blinds ' + k.small + ' and ' + k.big;
    return 'Hand ' + k.hands + ' · Blinds ' + k.small + ' and ' + k.big + (left ? ' · ' + (k.stage === 'result' ? left.replace(' left', '') + ' to the next hand' : left) : '');
  },
  cards: (s) => s.phase === 'pokerover' ? s.poker.final.map((x, i) => {
    const card = el('div', x.name, 'card'); if (!i) card.classList.add('top');
    card.append(el('small', num(x.chips) + ' chips' + (x.rebuys ? ' after getting new ones' : ''))); return card;
  }) : [],
  nextButton(s) {
    if (s.phase === 'pokerover') return { label:'New game', disabled:crewHere(s) < 2, click:() => post('start', { which:'poker' }) };
    const { stage, move, seats } = s.poker;
    return { label:stage === 'start' ? 'Deal now' : stage === 'result' ? 'Deal the next hand' : 'Skip this player', disabled:stage === 'play' && !seats.some((x) => x.turn), click:() => post('pokernext', { stage, move }) };
  },
  stopButton: () => ({ label:'End poker', click:() => post('pokerstop', {}) }),
  update,
  goAway() { tableKey = ''; before = undefined; shownBets = []; clearFlights(); },
  pausedNow: forgetTimers,
};
