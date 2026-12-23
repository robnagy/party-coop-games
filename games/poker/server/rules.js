// Texas hold 'em rules. Nothing here knows about phones, timers or screens.
// A card is two letters: rank (23456789TJQKA) and suit (s h d c).
const RANKS = '23456789TJQKA';
const ONE = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king', 'ace'];
const rankName = (r) => ONE[r];
const rankPlural = (r) => (ONE[r] === 'six' ? 'sixes' : ONE[r] + 's');
const freshDeck = () => [...RANKS].flatMap((r) => [...'shdc'].map((s) => r + s));
function compareScores(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? -1) !== (b[i] ?? -1)) return (a[i] ?? -1) - (b[i] ?? -1);
  return 0;
}
// Scores up to five cards: first number is the type of hand, the rest break ties.
function scoreCards(cards) {
  const ranks = cards.map((c) => RANKS.indexOf(c[0])).sort((a, b) => b - a), count = {};
  for (const r of ranks) count[r] = (count[r] || 0) + 1;
  const groups = Object.entries(count).map(([r, n]) => [n, Number(r)]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const order = groups.map((x) => x[1]), shape = groups.map((x) => x[0]).join('');
  if (cards.length === 5) {
    const flush = cards.every((c) => c[1] === cards[0][1]);
    const wheel = ranks.join() === '12,3,2,1,0';
    const straight = groups.length === 5 && (ranks[0] - ranks[4] === 4 || wheel), high = wheel ? 3 : ranks[0];
    if (straight && flush) return [8, high];
    if (shape === '41') return [7, ...order];
    if (shape === '32') return [6, ...order];
    if (flush) return [5, ...ranks];
    if (straight) return [4, high];
  }
  if (shape[0] === '4') return [7, ...order];
  if (shape[0] === '3') return [3, ...order];
  if (shape.startsWith('22')) return [2, ...order];
  if (shape[0] === '2') return [1, ...order];
  return [0, ...ranks];
}
function handName(s) {
  if (s[0] === 8) return s[1] === 12 ? 'Royal flush' : `Straight flush, ${rankName(s[1])} high`;
  if (s[0] === 7) return `Four of a kind, ${rankPlural(s[1])}`;
  if (s[0] === 6) return `Full house, ${rankPlural(s[1])} over ${rankPlural(s[2])}`;
  if (s[0] === 5) return `Flush, ${rankName(s[1])} high`;
  if (s[0] === 4) return `Straight, ${rankName(s[1])} high`;
  if (s[0] === 3) return `Three of a kind, ${rankPlural(s[1])}`;
  if (s[0] === 2) return `Two pair, ${rankPlural(s[1])} and ${rankPlural(s[2])}`;
  if (s[0] === 1) return `Pair of ${rankPlural(s[1])}`;
  return `${rankName(s[1])[0].toUpperCase()}${rankName(s[1]).slice(1)} high`;
}
// The cards that give the hand its name, without the ones that only break ties.
function madeCards(score, cards) {
  if ([4, 5, 6, 8].includes(score[0])) return cards;
  return cards.filter((c) => cards.some((other) => other !== c && other[0] === c[0]));
}
function bestHand(cards) {
  let best = null;
  const tryIt = (five) => { const score = scoreCards(five); if (!best || compareScores(score, best.score) > 0) best = { score, cards: five }; };
  const choose = (from, five) => {
    if (five.length === Math.min(5, cards.length)) return tryIt(five);
    for (let i = from; i < cards.length; i++) choose(i + 1, [...five, cards[i]]);
  };
  choose(0, []);
  return { ...best, name: handName(best.score), made: madeCards(best.score, best.cards) };
}

const canAct = (s) => !s.folded && s.chips > 0;
const alive = (h) => h.seats.filter((s) => !s.folded);
const potOf = (h) => h.seats.reduce((sum, s) => sum + s.total, 0);
function pay(s, amount) { const n = Math.min(amount, s.chips); s.chips -= n; s.bet += n; s.total += n; return n; }
function newHand(players, button, small, big, deck) {
  const seats = players.map((p) => ({ player: p.player, chips: p.chips, cards: [], bet: 0, total: 0, folded: false, acted: false, last: '', won: 0 }));
  const n = seats.length, sb = n === 2 ? button : (button + 1) % n, bb = (sb + 1) % n;
  const h = { seats, button, small, big, deck: [...deck], board: [], current: big, minRaise: big, turn: -1, street: 0, runout: false, done: false, showdown: false, moves: 0 };
  for (let i = 0; i < 2; i++) for (let k = 1; k <= n; k++) seats[(button + k) % n].cards.push(h.deck.pop());
  pay(seats[sb], small); seats[sb].last = 'Small blind';
  pay(seats[bb], big); seats[bb].last = 'Big blind';
  passTurn(h, bb);
  return h;
}
function passTurn(h, from) {
  h.moves += 1;
  const live = alive(h);
  if (live.length === 1) return finishHand(h);
  const able = live.filter(canAct), n = h.seats.length;
  const topOther = (s) => Math.max(0, ...h.seats.filter((o) => o !== s && !o.folded).map((o) => o.bet));
  // Nobody left to bet against: the rest of the cards are simply dealt.
  const settled = !able.length || (able.length === 1 && able[0].bet >= topOther(able[0]));
  if (!settled) for (let k = 1; k <= n; k++) {
    const i = (from + k) % n, s = h.seats[i];
    if (canAct(s) && (!s.acted || s.bet < h.current)) { h.turn = i; return; }
  }
  h.turn = -1;
  h.runout = able.length <= 1;
}
function nextStreet(h) {
  if (h.done || h.turn >= 0) return;
  if (h.street === 3) { h.showdown = true; return finishHand(h); }
  h.street += 1;
  for (let i = 0; i < (h.street === 1 ? 3 : 1); i++) h.board.push(h.deck.pop());
  for (const s of h.seats) { s.bet = 0; s.acted = false; if (!s.folded) s.last = s.chips ? '' : 'All in'; }
  h.current = 0;
  h.minRaise = h.big;
  passTurn(h, h.button);
}
function options(h) {
  const s = h.seats[h.turn];
  if (!s) return null;
  const owed = Math.min(h.current - s.bet, s.chips), max = s.bet + s.chips;
  // After a short all-in, players who already acted may call or fold but not raise again.
  const canRaise = !s.acted && max > h.current && h.seats.some((o) => o !== s && canAct(o));
  return { owed, canRaise, min: Math.min(h.current + h.minRaise, max), max, current: h.current };
}
function act(h, move, amount) {
  const o = options(h), s = h.seats[h.turn];
  if (h.done || !o) return false;
  if (move === 'fold') { s.folded = true; s.last = 'Fold'; }
  else if (move === 'check') { if (o.owed > 0) return false; s.last = 'Check'; }
  else if (move === 'call') { if (o.owed <= 0) return false; const n = pay(s, o.owed); s.last = s.chips ? `Call ${n}` : 'All in'; }
  else if (move === 'raise') {
    if (!o.canRaise || !Number.isInteger(amount) || amount < o.min || amount > o.max || amount <= h.current) return false;
    const step = amount - h.current, opening = h.current === 0;
    pay(s, amount - s.bet);
    s.last = s.chips ? `${opening ? 'Bet' : 'Raise to'} ${amount}` : 'All in';
    if (step >= h.minRaise) { h.minRaise = step; for (const other of h.seats) if (other !== s) other.acted = false; }
    h.current = amount;
  } else return false;
  s.acted = true;
  passTurn(h, h.turn);
  return true;
}
function dropSeat(h, s) {
  if (h.done || s.folded) return;
  if (h.seats[h.turn] === s) { act(h, 'fold'); return; }
  s.folded = true; s.last = 'Left';
  if (alive(h).length === 1) finishHand(h);
  else if (h.turn >= 0) passTurn(h, (h.turn + h.seats.length - 1) % h.seats.length);
}
function finishHand(h) {
  h.done = true;
  h.turn = -1;
  const live = alive(h), n = h.seats.length;
  // Chips nobody matched go back before the pot is shared.
  const sorted = [...h.seats].sort((a, b) => b.total - a.total), extra = sorted[0].total - sorted[1].total;
  if (extra > 0 && !sorted[0].folded) { sorted[0].chips += extra; sorted[0].total -= extra; }
  h.pot = potOf(h);
  if (h.showdown) for (const s of live) s.best = bestHand([...s.cards, ...h.board]);
  const levels = [...new Set(live.map((s) => s.total))].sort((a, b) => a - b);
  let before = 0, shared = 0;
  levels.forEach((level, i) => {
    let amount = h.seats.reduce((sum, s) => sum + Math.min(s.total, level) - Math.min(s.total, before), 0);
    if (i === levels.length - 1) amount = h.pot - shared;
    shared += amount;
    before = level;
    const inIt = live.filter((s) => s.total >= level);
    const top = h.showdown ? inIt.reduce((a, b) => (compareScores(b.best.score, a.best.score) > 0 ? b : a)) : inIt[0];
    const winners = inIt.filter((s) => s === top || (h.showdown && compareScores(s.best.score, top.best.score) === 0));
    // Odd chips go to the first winner left of the dealer.
    winners.sort((a, b) => ((h.seats.indexOf(a) - h.button - 1 + n) % n) - ((h.seats.indexOf(b) - h.button - 1 + n) % n));
    winners.forEach((s, k) => { s.won += Math.floor(amount / winners.length) + (k < amount % winners.length ? 1 : 0); });
  });
  for (const s of h.seats) s.chips += s.won;
}

export { compareScores, bestHand, alive, potOf, freshDeck, newHand, nextStreet, options, act, dropSeat };
