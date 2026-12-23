import { players, flow, isHere, hereCount, broadcast, gameNow, setPhase, countdown, after, clearControls, shuffle } from '../../../platform/server/api.js';
import game from '../game.js';
import { POKER_CHIPS, SMALL_BLIND, BLINDS_UP_EVERY, REBUYS, POKER_TURN_SECONDS, POKER_PAUSE, OPENING_SECONDS } from '../config.js';
import { compareScores, bestHand, alive, potOf, freshDeck, newHand, nextStreet, options, act, dropSeat } from './rules.js';

const table = { order: [], hand: null, stage: 'wait', hands: 0, dealer: -1, lines: [], final: null };
const seated = () => table.order.filter((p) => !p.poker.gone);
const blindsNow = () => SMALL_BLIND * 2 ** (BLINDS_UP_EVERY ? Math.floor(Math.max(0, table.hands - 1) / BLINDS_UP_EVERY) : 0);
function start() {
  if (hereCount() < 2) return;
  Object.assign(table, { order: [], hand: null, hands: 0, dealer: -1, lines: [], final: null });
  for (const p of players.values()) { p.poker.chips = 0; p.poker.rebuys = 0; }
  clearControls();
  if (!OPENING_SECONDS) return dealPoker();
  seatPlayers();
  table.stage = 'start';
  setPhase('poker');
  after(OPENING_SECONDS * 1000, dealPoker);
}
function seatPlayers() {
  for (const p of players.values()) {
    if (p.helper || table.order.includes(p) || seated().length >= 10) continue;
    p.poker = { chips: POKER_CHIPS, rebuys: 0, gone: false };
    table.order.push(p);
  }
}
function dealPoker() {
  seatPlayers();
  table.hand = null;
  if (seated().filter((p) => p.poker.chips > 0).length < 2) return finishPoker();
  const inHand = table.order.filter((p) => !p.poker.gone && p.poker.chips > 0 && isHere(p));
  if (inHand.length < 2) {
    table.stage = 'wait';
    setPhase('poker');
    after(3000, dealPoker);
    return;
  }
  // The dealer button moves to the next person who is in this hand.
  for (let k = 1; k <= table.order.length; k++) {
    const i = (table.dealer + k + table.order.length) % table.order.length;
    if (inHand.includes(table.order[i])) { table.dealer = i; break; }
  }
  table.hands += 1;
  table.stage = 'play';
  const small = blindsNow();
  table.hand = newHand(inHand.map((p) => ({ player: p, chips: p.poker.chips })), inHand.indexOf(table.order[table.dealer]), small, small * 2, shuffle(freshDeck()));
  pokerStep();
}
function pokerStep() {
  const h = table.hand;
  for (const s of h.seats) s.player.poker.chips = s.chips;
  if (h.done) {
    table.stage = 'result';
    table.lines = h.seats.filter((s) => s.won).sort((a, b) => b.won - a.won).map((s) => `${s.player.name} wins ${s.won.toLocaleString('en-GB')}${h.showdown ? ` with ${s.best.name[0].toLowerCase()}${s.best.name.slice(1)}` : ''}`);
    setPhase('poker', POKER_PAUSE, dealPoker);
  } else if (h.turn < 0) {
    setPhase('poker');
    after(h.runout ? 2000 : 1100, () => { nextStreet(h); pokerStep(); });
  } else {
    const wait = isHere(h.seats[h.turn].player) ? POKER_TURN_SECONDS : 5;
    setPhase('poker', wait, pokerSkip);
  }
}
// Out of time, away, or skipped from the laptop: check if that's free, otherwise fold.
function pokerSkip() {
  const h = table.hand;
  if (!h || h.done || h.turn < 0) return;
  act(h, options(h).owed ? 'fold' : 'check');
  pokerStep();
}
function leavePoker(p) {
  if (!table.order.includes(p)) return;
  p.poker.gone = true;
  const h = table.hand, s = flow.phase === 'poker' && h && h.seats.find((x) => x.player === p);
  if (s && !h.done) { dropSeat(h, s); pokerStep(); }
}
function finishPoker() {
  const h = table.hand;
  // Stopping in the middle of a hand gives everyone their bets back.
  if (h && !h.done) for (const s of h.seats) s.player.poker.chips = s.chips + s.total;
  table.hand = null;
  table.final = seated().map((p) => ({ key: p.key, chips: p.poker.chips, rebuys: p.poker.rebuys })).sort((a, b) => b.chips - a.chips);
  setPhase('pokerover');
}
const nameOf = (key) => [...players.values()].find((p) => p.key === key)?.name || 'Someone';
// The shared screen never receives a hidden card, not even in the page's code.
function tableView() {
  if (flow.phase === 'pokerover') return { stage: 'over', final: table.final.map((x) => ({ ...x, name: nameOf(x.key) })) };
  const h = table.hand, small = blindsNow(), base = { stage: table.stage, hands: table.hands, small, big: small * 2, lines: table.lines };
  const out = seated().filter((p) => !h?.seats.some((s) => s.player === p)).map((p) => ({ name: p.name, place: table.order.indexOf(p), chips: p.poker.chips }));
  if (!h) return { ...base, board: [], pot: 0, seats: [], out };
  const open = h.showdown || (h.runout && !h.done && alive(h).length > 1);
  const winner = h.showdown ? h.seats.filter((s) => s.won).sort((a, b) => compareScores(b.best.score, a.best.score))[0] : null;
  return { ...base, board: h.board, pot: h.done ? h.pot : potOf(h), move: h.moves, lit: winner ? winner.best.cards : null,
    out,
    seats: h.seats.filter((s) => !s.player.poker.gone || s.total).map((s) => ({ name: s.player.name, place: table.order.indexOf(s.player), chips: s.chips, bet: h.done ? 0 : s.bet, folded: s.folded, last: s.last, won: s.won,
      dealer: h.seats.indexOf(s) === h.button, turn: h.seats.indexOf(s) === h.turn, cards: (open && !s.folded) || s.shown ? s.cards : null,
      hand: h.showdown && !s.folded ? s.best.name : s.shown ? `Shows ${bestHand([...s.cards, ...h.board]).name.replace(/^./, (c) => c.toLowerCase())}` : '' })) };
}
// Winning because everyone folded: the cards stay secret unless the winner chooses to show them.
const mayShow = (s, h) => !!s && h.done && !h.showdown && !s.folded && !s.shown && table.stage === 'result';
function pokerHandView(p) {
  if (p.helper) return null;
  if (flow.phase === 'pokerover') { const i = table.final.findIndex((x) => x.key === p.key); return { over: true, place: i + 1, chips: i < 0 ? 0 : table.final[i].chips, winner: table.final[0] ? nameOf(table.final[0].key) : '' }; }
  const h = table.hand, s = h && h.seats.find((x) => x.player === p), mine = !!s && h.turn >= 0 && h.seats[h.turn] === s;
  const best = s && !s.folded ? bestHand([...s.cards, ...h.board]) : null;
  return { stage: table.stage, playing: !!s, seat: table.order.includes(p), chips: p.poker.chips, cards: s ? s.cards : [], folded: !!s && s.folded, best: best ? best.name : '', used: best && h.board.length ? best.cards : [],
    board: h ? h.board : [], pot: h ? (h.done ? h.pot : potOf(h)) : 0, bet: s ? s.bet : 0, won: s ? s.won : 0, lines: table.stage === 'result' ? table.lines : [],
    canShow: mayShow(s, h), shown: !!s && !!s.shown, mine, move: h ? h.moves : 0, turn: h && h.turn >= 0 ? h.seats[h.turn].player.name : '', small: blindsNow(), options: mine ? options(h) : null,
    rebuy: table.order.includes(p) && !p.poker.chips && p.poker.rebuys < REBUYS && (!s || h.done) };
}
export default {
  ...game,
  start,
  again: start,
  newPlayer: () => ({ chips: 0, rebuys: 0, gone: false }),
  onLeave: leavePoker,
  hostView: tableView,
  phoneView: pokerHandView,
  blockedByPause: ['poker', 'reveal', 'pokernext'],
  phoneActions: {
    poker(p, { move, amount, turn }) {
      const h = table.hand;
      // The move number stops a double tap from counting for the next bet as well.
      if (flow.phase !== 'poker' || !h || h.done || h.turn < 0 || h.seats[h.turn].player !== p || turn !== h.moves) return { error: "It's not your turn any more." };
      if (!act(h, move, amount)) return { error: "You can't do that now." };
      pokerStep();
    },
    reveal(p) {
      const h = table.hand, s = flow.phase === 'poker' && h && h.seats.find((x) => x.player === p);
      if (!mayShow(s, h)) return;
      s.shown = true;
      // Leave everyone enough time to look.
      if (flow.deadline - gameNow() < 7000) countdown(7000, dealPoker);
      broadcast();
    },
    rebuy(p) {
      if (flow.phase !== 'poker' || !pokerHandView(p)?.rebuy) return;
      p.poker.rebuys += 1;
      p.poker.chips = POKER_CHIPS;
      broadcast();
    },
  },
  hostActions: {
    pokernext({ stage, move }) {
      if (flow.phase !== 'poker' || stage !== table.stage) return;
      if (stage === 'result' || stage === 'start') dealPoker();
      else if (stage === 'play' && table.hand.moves === move) pokerSkip();
    },
    pokerstop() { if (flow.phase === 'poker') finishPoker(); },
  },
};
