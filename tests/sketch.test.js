import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, wait } from './play.js';
import { blanks, judge } from '../games/sketch/server/guesses.js';
import WORDS from '../games/sketch/server/words.js';
import { CLEAR, MOVE, START, UNDO } from '../games/sketch/game.js';
import { MIN_DRAWINGS } from '../games/sketch/config.js';

test('judges guesses', () => {
  for (const [guess, word, how] of [
    ['Elephant!', 'elephant', 'right'], ['an elephant', 'elephant', 'right'], ['a big cat', 'cat', 'right'], ['icecream', 'ice cream', 'right'], ['Ice-Cream', 'ice cream', 'right'],
    ['elefant', 'elephant', 'near'], ['a pink elefant', 'elephant', 'near'], ['cats', 'cat', 'near'], ['dog cow pig cat hen', 'cat', 'near'],
    ['car', 'cat', 'wrong'], ['cup', 'cup of tea', 'wrong'], ['?', 'cat', 'wrong'],
  ]) assert.equal(judge(guess, word), how, `${guess} for ${word}`);
  assert.equal(blanks('ice cream', [0, 3]), 'i__ c____');
});

test('every word appears once and is right for itself', () => {
  assert.equal(new Set(WORDS).size, WORDS.length);
  for (const word of WORDS) assert.equal(judge(word, word), 'right', word);
});

async function begin(t, names = ['Ann', 'Bob', 'Cat']) {
  const { host, join } = await startServer(t), phones = [];
  for (const name of names) phones.push(await join(name));
  await host.post('start', { which: 'sketch' });
  // Waits for drawing number n and picks a word for it.
  const draw = async (n) => {
    await host.until((s) => s.phase === 'choose' && s.sketch.n === n, `drawing ${n}`);
    for (const phone of phones) if (phone.state.phase !== 'join') await phone.until((s) => s.phase === 'choose' && s.sketch.n === n);
    const artist = phones.find((p) => p.state.sketch?.mine), [, word] = artist.state.sketch.words;
    await artist.post('word', { n, word });
    await host.until((s) => s.phase === 'sketch' && s.sketch.n === n);
    return { artist, word, others: phones.filter((p) => p !== artist && p.state.phase !== 'join') };
  };
  return { host, join, phones, draw };
}

test('a whole game: everyone draws equally often, and guesses score', async (t) => {
  const { host, phones, draw } = await begin(t), drew = new Map();
  for (let n = 1; n <= MIN_DRAWINGS; n++) {
    const { artist, word, others: [first, second] } = await draw(n);
    drew.set(artist, (drew.get(artist) || 0) + 1);
    assert.equal(host.state.sketch.turns, MIN_DRAWINGS);
    assert.deepEqual(await first.post('guess', { n, text: 'zzz' }), { how: 'wrong' });
    assert.deepEqual(await first.post('guess', { n, text: word }), { how: 'right' });
    assert.deepEqual(await first.post('guess', { n, text: word }), { error: 'Too late for that one.' });
    assert.deepEqual(await artist.post('guess', { n, text: word }), { error: 'Too late for that one.' });
    assert.deepEqual(await second.post('guess', { n, text: word }), { how: 'right' });
    const { sketch } = await host.until((s) => s.phase === 'sketched');
    assert.equal(sketch.word, word);
    await artist.until((s) => s.phase === 'sketched' && s.sketch.gained === 100);
    await host.post('sketchnext', { n, phase: 'sketched' });
  }
  const { players } = await host.until((s) => s.phase === 'sketchover');
  assert.deepEqual([...drew.values()], [2, 2, 2]);
  assert.ok(players.every((p) => p.score > 200), JSON.stringify(players));
  await phones[0].until((s) => s.sketch.place >= 1);
});

test('the word and near misses never reach the other screens', async (t) => {
  const { host, draw } = await begin(t);
  let round;
  // A word of at least four letters, so a slip counts as a near miss.
  for (let n = 1; ; n++) { round = { ...await draw(n), n }; if (round.word.length >= 4) break; await host.post('sketchnext', { n, phase: 'sketch' }); await host.post('sketchnext', { n, phase: 'sketched' }); }
  const { artist, word, others: [first, second], n } = round, slip = `${word.slice(0, -1)}q`;
  await artist.until((s) => s.sketch.word === word);
  assert.deepEqual(await first.post('guess', { n, text: slip }), { how: 'near' });
  await first.post('guess', { n, text: word });
  await host.until((s) => s.sketch.guesses.length === 2);
  assert.deepEqual(host.state.sketch.guesses.map((g) => [g.how, g.text]), [['near', ''], ['right', '']]);
  assert.match(host.state.sketch.hint, /^[_ ]+$/);
  for (const screen of [host, second]) for (const m of screen.messages) {
    if (m.sketch?.n === n) assert.ok(![word, slip].some((x) => JSON.stringify(m).includes(`"${x}"`)), 'the word leaked');
  }
});

test('the drawing arrives in order, whatever happens to the messages', async (t) => {
  const { host, draw } = await begin(t), { artist, others: [other] } = await draw(1);
  const first = [[START, 10, 20, 1, 2], [MOVE, 30, 40]], second = [[UNDO], [CLEAR], [START, 0, 1000, 0, 0]];
  assert.deepEqual(await artist.post('steps', { n: 1, from: 0, steps: first }), { have: 2 });
  assert.deepEqual(await artist.post('steps', { n: 1, from: 0, steps: first }), { have: 2 }, 'a repeat changes nothing');
  assert.deepEqual(await artist.post('steps', { n: 1, from: 4, steps: second }), { have: 2 }, 'a gap is refused');
  assert.deepEqual(await artist.post('steps', { n: 1, from: 2, steps: second }), { have: 5 });
  for (const bad of [[[MOVE, 1001, 0]], [[MOVE, 1.5, 0]], [[START, 1, 1, 99, 0]], [[7]], ['x'], 'x']) assert.deepEqual(await artist.post('steps', { n: 1, from: 5, steps: bad }), { have: 5 }, JSON.stringify(bad));
  assert.deepEqual(await other.post('steps', { n: 1, from: 5, steps: [[CLEAR]] }), { have: -1 }, 'only the artist draws');
  assert.deepEqual(await other.post('drawing', { n: 1 }), { steps: [] });
  await host.message((m) => m.ink?.from === 2);
  assert.deepEqual(host.messages.flatMap((m) => m.ink?.steps || []), [...first, ...second]);
  assert.deepEqual(await artist.post('drawing', { n: 1 }), { steps: [...first, ...second] });
  assert.deepEqual(await host.post('drawing', { n: 1, have: 3 }), { from: 3, steps: second.slice(1) });
});

test('the game goes on when the artist leaves', async (t) => {
  const { host, draw } = await begin(t, ['Ann', 'Bob', 'Cat', 'Dan']), { artist, word } = await draw(1);
  await artist.post('leave');
  assert.equal((await host.until((s) => s.phase === 'sketched')).sketch.word, word);
  await host.post('sketchnext', { n: 1, phase: 'sketched' });
  await host.post('sketchnext', { n: 1, phase: 'sketched' }); // a double click skips only once
  await artist.until((s) => s.phase === 'join');
  const second = await draw(2);
  assert.equal(second.others.length, 2);
  await host.post('sketchstop');
  await host.until((s) => s.phase === 'sketchover');
});

test('pausing holds the drawing', async (t) => {
  const { host, draw } = await begin(t), { artist } = await draw(1);
  await host.post('pause');
  assert.deepEqual(await artist.post('steps', { n: 1, from: 0, steps: [[CLEAR]] }), { error: 'The game is paused.' });
  await wait(100);
  await host.post('resume');
  assert.deepEqual(await artist.post('steps', { n: 1, from: 0, steps: [[CLEAR]] }), { have: 1 });
});
