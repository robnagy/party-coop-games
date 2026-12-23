import test from 'node:test';
import assert from 'node:assert/strict';
import { act, bestHand, compareScores, dropSeat, freshDeck, newHand, nextStreet, options, potOf } from '../games/poker/server/rules.js';

const cards = (text) => text.split(' ');
const name = (text) => bestHand(cards(text)).name;
const compare = (a, b) => Math.sign(compareScores(bestHand(cards(a)).score, bestHand(cards(b)).score));
// Players sit in order and the first one is the dealer. The cards are listed in the order they are dealt,
// which starts with the player after the dealer.
const deal = (chips, dealt = '') => {
  const first = dealt ? cards(dealt) : [], rest = freshDeck().filter((c) => !first.includes(c));
  return newHand(chips.map((n, i) => ({ player: 'ABCDEFGHIJ'[i], chips: n })), 0, 10, 20, [...first, ...rest].reverse());
};
const play = (hand, ...moves) => { for (const [move, amount] of moves) assert.ok(act(hand, move, amount), `${move} ${amount ?? ''} is allowed`); };
const runOut = (hand) => { while (!hand.done) { assert.equal(hand.turn, -1); nextStreet(hand); } };
const chipsOf = (hand) => hand.seats.map((s) => s.chips);
const sum = (list) => list.reduce((a, b) => a + b, 0);

test('names every kind of hand', () => {
  assert.equal(name('Ts Js Qs Ks As 2d 3c'), 'Royal flush');
  assert.equal(name('5h 6h 7h 8h 9h Ad Ac'), 'Straight flush, nine high');
  assert.equal(name('6s 6h 6d 6c Kd 2s 3s'), 'Four of a kind, sixes');
  assert.equal(name('Ks Kh Kd 4c 4d 2s 3s'), 'Full house, kings over fours');
  assert.equal(name('2h 6h 9h Jh Kh Ks Kd'), 'Flush, king high');
  assert.equal(name('4s 5h 6d 7c 8d Ks Kh'), 'Straight, eight high');
  assert.equal(name('9s 9h 9d 2c 5d Js Ah'), 'Three of a kind, nines');
  assert.equal(name('As Ah 8d 8c 5d Js 2h'), 'Two pair, aces and eights');
  assert.equal(name('Ts Th 8d 7c 5d 3s 2h'), 'Pair of tens');
  assert.equal(name('As Jh 9d 7c 5d 3s 2h'), 'Ace high');
});

test('an ace can be low in a straight, but a straight cannot wrap around', () => {
  assert.equal(name('As 2h 3d 4c 5d Ks 9h'), 'Straight, five high');
  assert.equal(name('Qs Kh Ad 2c 3d 7s 8h'), 'Ace high');
  assert.equal(compare('As 2h 3d 4c 5d', '2s 3h 4d 5c 6d'), -1);
});

test('each kind of hand beats the one below it', () => {
  const order = ['As Jh 9d 7c 5d', '2s 2h 5d 7c 9d', '2s 2h 3d 3c 9d', '2s 2h 2d 7c 9d', 'As 2h 3d 4c 5d', '2h 3h 4h 5h 7h', '2s 2h 2d 3c 3d', '2s 2h 2d 2c 3d', 'As 2s 3s 4s 5s'];
  for (let i = 1; i < order.length; i++) assert.equal(compare(order[i], order[i - 1]), 1, `${order[i]} beats ${order[i - 1]}`);
});

test('the side cards break a tie, and suits never do', () => {
  assert.equal(compare('Ks Kh Ad 7c 5d', 'Kd Kc Qd 7h 5s'), 1);
  assert.equal(compare('As Ah 3d 3c Kd', 'Ad Ac 3h 3s Qd'), 1);
  assert.equal(compare('As Kh 9d 7c 5d', 'Ad Kc 9s 7h 5h'), 0);
});

test('with two players the dealer pays the small blind and acts first', () => {
  const hand = deal([1000, 1000]);
  assert.deepEqual(hand.seats.map((s) => s.bet), [10, 20]);
  assert.equal(hand.turn, 0);
  play(hand, ['call'], ['check']);
  nextStreet(hand);
  assert.equal(hand.board.length, 3);
  assert.equal(hand.turn, 1);
});

test('refuses moves that are not allowed', () => {
  const hand = deal([1000, 1000, 1000]);
  assert.equal(act(hand, 'check'), false, 'cannot check when a bet is owed');
  assert.equal(act(hand, 'raise', 39), false, 'a raise is at least the size of the last one');
  assert.equal(act(hand, 'raise', 40.5), false, 'chips are whole');
  assert.equal(act(hand, 'raise', 1001), false, 'cannot bet more than you have');
  assert.equal(act(hand, 'dance'), false);
  assert.equal(hand.turn, 0, 'it is still the same turn');
  play(hand, ['raise', 100], ['call'], ['call']);
  nextStreet(hand);
  assert.equal(act(hand, 'call'), false, 'cannot call when nothing is owed');
});

test('a short all-in does not let players who already acted raise again', () => {
  const hand = deal([1000, 1000, 130]);
  play(hand, ['raise', 100], ['call'], ['raise', 130]);
  assert.equal(hand.turn, 0);
  assert.equal(options(hand).owed, 30);
  assert.equal(options(hand).canRaise, false);
});

test('when everyone folds, the last player gets the blinds and shows nothing', () => {
  const hand = deal([1000, 1000, 1000]);
  play(hand, ['fold'], ['fold']);
  assert.equal(hand.done, true);
  assert.equal(hand.showdown, false);
  assert.deepEqual(chipsOf(hand), [1000, 990, 1010]);
});

test('a player who is all in can only win the pot they paid into', () => {
  // A has aces but only 100 chips. B has kings and C has queens.
  const hand = deal([100, 300, 300], 'Ks Qs As Kh Qh Ah 2c 7d 9h 3s 4d');
  play(hand, ['raise', 100], ['raise', 300], ['call']);
  runOut(hand);
  assert.deepEqual(hand.seats.map((s) => s.won), [300, 400, 0]);
  assert.deepEqual(chipsOf(hand), [300, 400, 0]);
});

test('chips that nobody matched go back', () => {
  const hand = deal([1000, 200], 'As Ks Ah Kh 2c 7d 9h 3s 4d'); // B has aces
  play(hand, ['raise', 1000], ['call']);
  runOut(hand);
  assert.deepEqual(chipsOf(hand), [800, 400]);
});

test('equal hands share the pot, and the odd chip goes left of the dealer', () => {
  // B and C both play the straight on the table. A leaves after putting in 25.
  const hand = deal([25, 1000, 1000], '2s 2h 4d 3s 3h 4c Ts Jh Qd Kc Ad');
  play(hand, ['raise', 25], ['raise', 100], ['call']);
  dropSeat(hand, hand.seats[0]);
  while (!hand.done) { nextStreet(hand); while (hand.turn >= 0) play(hand, ['check']); }
  assert.deepEqual(hand.seats.map((s) => s.won), [0, 113, 112]);
});

test('leaving in the middle of a hand folds, and the hand goes on', () => {
  const hand = deal([1000, 1000, 1000]);
  dropSeat(hand, hand.seats[1]);
  assert.equal(hand.done, false);
  assert.equal(hand.turn, 0);
  dropSeat(hand, hand.seats[0]);
  assert.equal(hand.done, true);
  assert.equal(hand.seats[2].won > 0, true);
});

test('no chips appear or disappear in 500 random hands', () => {
  let seed = 1;
  const random = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  for (let n = 0; n < 500; n++) {
    const chips = Array.from({ length: 2 + random(6) }, () => 20 + random(500)), deck = freshDeck();
    for (let i = deck.length - 1; i > 0; i--) { const j = random(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const hand = newHand(chips.map((c, i) => ({ player: i, chips: c })), random(chips.length), 10, 20, deck);
    for (let step = 0; !hand.done; step++) {
      assert.ok(step < 500, `hand ${n} ends`);
      if (hand.turn < 0) { nextStreet(hand); continue; }
      const o = options(hand), roll = random(10);
      if (roll === 0) act(hand, 'fold');
      else if (roll < 4 && o.canRaise) act(hand, 'raise', o.min + random(o.max - o.min + 1));
      else act(hand, o.owed ? 'call' : 'check');
      if (!hand.done) assert.equal(sum(chipsOf(hand)) + potOf(hand), sum(chips), `hand ${n}, during play`);
    }
    assert.equal(sum(chipsOf(hand)), sum(chips), `hand ${n}, at the end`);
    assert.ok(chipsOf(hand).every((c) => c >= 0));
  }
});

test('made holds the cards that name the hand, not the ones that break ties', () => {
  const made = (text) => bestHand(text.split(' ')).made.sort().join(' ');
  assert.equal(made('6d Qc Kd Ks 6s 2h 5c'), '6d 6s Kd Ks');
  assert.equal(made('Ah Ad'), 'Ad Ah');
  assert.equal(made('9h 9d 9s 9c Kd 2h 5c'), '9c 9d 9h 9s');
  assert.equal(made('9h 9d 9s Kc Kd 2h 5c'), '9d 9h 9s Kc Kd');
  assert.equal(made('9h 8d 7s 6c 5d 5h Ac'), bestHand('9h 8d 7s 6c 5d 5h Ac'.split(' ')).cards.sort().join(' '));
  assert.equal(made('Ah Qd 9s 6c 4d 3h 2c'), '');
});
