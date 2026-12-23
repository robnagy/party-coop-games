import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './play.js';

async function sit(t) {
  const { host, join } = await startServer(t);
  const phones = [await join('Ann'), await join('Bob')];
  await host.post('start', { which: 'poker' });
  const { poker } = await host.until((s) => s.phase === 'poker');
  assert.equal(poker.stage, 'start');
  assert.deepEqual(poker.out.map((x) => [x.name, x.chips]), [['Ann', 1000], ['Bob', 1000]]);
  await host.post('pokernext', { stage: 'start' });
  await host.until((s) => s.poker.stage === 'play');
  let last = -1;
  // Waits for a turn it has not given out before. Returns null when the hand is over.
  const onTurn = async () => {
    await host.until((s) => s.poker.stage !== 'play' || (s.poker.move > last && s.poker.seats.some((x) => x.turn)), 'the next turn');
    if (host.state.poker.stage !== 'play') return null;
    const { move } = host.state.poker, name = host.state.poker.seats.find((x) => x.turn).name;
    const phone = phones.find((p) => p.state.name === name);
    await phone.until((s) => s.poker.mine && s.poker.move === move);
    last = move;
    return phone;
  };
  return { host, phones, onTurn };
}
const chips = (s) => s.poker.seats.reduce((sum, x) => sum + x.chips, 0);

test('a hand played to the end shows the cards only at the end', async (t) => {
  const { host, phones, onTurn } = await sit(t);
  for (const phone of phones) assert.equal(phone.state.poker.cards.length, 2);
  for (let phone; (phone = await onTurn());) {
    const { move, options } = phone.state.poker;
    assert.deepEqual(await phone.post('poker', { move: options.owed ? 'call' : 'check', turn: move }), { ok: true });
  }
  const { poker } = await host.until((s) => s.poker.stage === 'result');
  assert.equal(poker.board.length, 5);
  assert.ok(poker.seats.every((s) => s.cards.length === 2 && s.hand));
  assert.equal(chips(host.state), 2000);
  const secret = phones.flatMap((p) => p.messages.find((m) => m.poker?.cards.length).poker.cards);
  for (const m of host.messages) if (m.poker?.stage === 'play') {
    assert.ok(m.poker.seats.every((s) => s.cards === null));
    for (const card of secret) assert.ok(!JSON.stringify(m).includes(`"${card}"`), 'a hidden card reached the main screen');
  }
});

test('only the player on turn can move, and a double tap counts once', async (t) => {
  const { host, phones, onTurn } = await sit(t);
  const first = await onTurn(), second = phones.find((p) => p !== first), { move } = first.state.poker;
  assert.deepEqual(await second.post('poker', { move: 'fold', turn: move }), { error: "It's not your turn any more." });
  assert.deepEqual(await first.post('poker', { move: 'raise', amount: 5, turn: move }), { error: "You can't do that now." });
  assert.deepEqual(await first.post('poker', { move: 'call', turn: move }), { ok: true });
  assert.deepEqual(await first.post('poker', { move: 'call', turn: move }), { error: "It's not your turn any more." });
  await onTurn();
  await second.post('poker', { move: 'fold', turn: second.state.poker.move });
  const { poker } = await host.until((s) => s.poker.stage === 'result');
  assert.ok(poker.seats.every((s) => s.cards === null), 'winning by a fold keeps the cards secret');
  await first.until((s) => s.poker.canShow);
  await first.post('reveal');
  await host.until((s) => s.poker.seats.some((x) => x.cards?.length === 2));
});

test('stopping in the middle of a hand gives the bets back', async (t) => {
  const { host } = await sit(t);
  await host.post('pokerstop');
  const { poker } = await host.until((s) => s.phase === 'pokerover');
  assert.deepEqual(poker.final.map((x) => x.chips), [1000, 1000]);
});

test('the first hand is dealt by itself after the opening', async (t) => {
  const { host, join } = await startServer(t);
  await join('Ann'); await join('Bob');
  await host.post('start', { which: 'poker' });
  await host.until((s) => s.phase === 'poker' && s.poker.stage === 'start');
  await host.until((s) => s.poker.stage === 'play' && s.poker.hands === 1);
});
