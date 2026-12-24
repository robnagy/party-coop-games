import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, wait } from './play.js';
import TOPICS from '../games/faker/server/topics.js';
import { ROUNDS } from '../games/faker/config.js';

async function begin(t, names = ['Ann', 'Bob', 'Cat', 'Dan']) {
  const { host, join } = await startServer(t), phones = [];
  for (const name of names) phones.push(await join(name));
  await host.post('start', { which: 'faker' });
  const round = async (n) => {
    await host.until((s) => s.phase === 'talk' && s.faker.n === n, `round ${n}`);
    const playing = phones.filter((p) => p.state.phase !== 'join');
    for (const p of playing) await p.until((s) => s.phase === 'talk' && s.faker.n === n);
    const faker = playing.find((p) => p.state.faker.me), others = playing.filter((p) => p !== faker);
    return { faker, others, word: others[0].state.faker.word };
  };
  const vote = async (n) => {
    await host.post('fakernext', { n, phase: 'talk' });
    for (const p of phones) if (p.state.phase !== 'join') await p.until((s) => s.phase === 'accuse' && s.faker.n === n);
  };
  const accuse = (n, from, whom) => from.post('accuse', { n, key: host.state.players.find((p) => p.name === whom.state.name).key });
  return { host, join, phones, round, vote, accuse };
}

test('every topic has 12 different words', () => {
  for (const [topic, words] of Object.entries(TOPICS)) assert.equal(new Set(words).size, 12, topic);
});

test('a caught faker can still guess the word, and the points are right', async (t) => {
  const { host, round, vote, accuse } = await begin(t);
  for (const right of [true, false]) {
    const n = right ? 1 : 2, { faker, others, word } = await round(n), before = faker.state.faker.score;
    await vote(n);
    for (const p of others) assert.equal((await accuse(n, p, faker)).error, undefined);
    assert.ok((await accuse(n, others[0], others[1])).error, 'one vote each');
    assert.ok((await accuse(n, faker, faker)).error, 'nobody votes for themselves');
    await accuse(n, faker, others[0]);
    await faker.until((s) => s.phase === 'wordguess');
    const guess = right ? word : host.state.faker.words.find((w) => w !== word);
    assert.ok((await others[0].post('fakerword', { n, word: guess })).error, 'only the faker guesses');
    await faker.post('fakerword', { n, word: guess });
    const s = await host.until((x) => x.phase === 'unmasked');
    assert.equal(s.faker.ending, right ? 'guessed' : 'caught');
    assert.equal(s.faker.word, word);
    await faker.until((x) => x.phase === 'unmasked');
    assert.equal(faker.state.faker.score - before, right ? 100 : 0);
    for (const p of others) { await p.until((x) => x.phase === 'unmasked'); assert.equal(p.state.faker.gained, 100); }
    await host.post('fakernext', { n, phase: 'unmasked' });
  }
});

test('a tie lets the faker escape', async (t) => {
  const { host, round, vote, accuse } = await begin(t), { faker, others: [a, b, c] } = await round(1);
  await vote(1);
  await accuse(1, a, faker); await accuse(1, b, faker); await accuse(1, c, a); await accuse(1, faker, a);
  const { faker: view, players } = await host.until((s) => s.phase === 'unmasked');
  assert.equal(view.ending, 'escaped');
  assert.deepEqual([faker, a, b, c].map((p) => players.find((x) => x.name === p.state.name).score), [200, 100, 100, 0]);
});

test('the word and the faker stay secret until they are due', async (t) => {
  const { host, round, vote, accuse } = await begin(t), { faker, others, word } = await round(1);
  await vote(1);
  for (const p of others) await accuse(1, p, faker);
  await accuse(1, faker, others[0]);
  await host.until((s) => s.phase === 'wordguess'); await faker.until((s) => s.phase === 'wordguess');
  for (const screen of [host, faker]) for (const { phase, faker: view } of screen.messages) if (view) {
    assert.equal(view.word, '', `${phase} shows the word`);
    if (phase !== 'wordguess') assert.equal(view.faker, '', `${phase} shows the faker`);
  }
  for (const p of others) for (const { phase, faker: view } of p.messages) if (view && ['talk', 'accuse'].includes(phase)) {
    assert.equal(view.word, word); assert.equal(view.faker, ''); assert.equal(view.me, false);
  }
  assert.ok(!host.messages.some((m) => ['talk', 'accuse'].includes(m.phase) && /"me"|"accused":\[\{/.test(JSON.stringify(m))));
});

test('leaving and joining in the middle', async (t) => {
  const { host, join, round, vote, accuse } = await begin(t), { faker, others: [a, b, c] } = await round(1);
  const late = await join('Eve');
  await late.until((s) => s.phase === 'talk');
  assert.equal(late.state.faker.playing, false); assert.equal(late.state.faker.word, '');
  await vote(1);
  assert.ok((await accuse(1, late, faker)).error, 'a late joiner has no vote');
  await accuse(1, a, faker); await accuse(1, b, faker); await accuse(1, faker, a);
  await wait(200); assert.equal(host.state.phase, 'accuse');
  await c.post('leave'); // the last missing vote
  await host.until((s) => s.phase === 'wordguess');
  await faker.post('leave');
  assert.equal((await host.until((s) => s.phase === 'unmasked')).faker.ending, 'left');
  await host.post('fakernext', { n: 1, phase: 'unmasked' });
  await host.post('fakernext', { n: 1, phase: 'unmasked' }); // a double click counts once
  await late.until((s) => s.phase === 'talk' && s.faker.n === 2 && s.faker.playing);
});

test('a game ends after the last round, and pausing blocks votes', async (t) => {
  const { host, round, accuse, vote } = await begin(t);
  for (let n = 1; n <= ROUNDS; n++) {
    const { faker, others } = await round(n);
    await vote(n);
    if (n === 1) {
      await host.post('pause');
      assert.deepEqual(await accuse(n, others[0], faker), { error: 'The game is paused.' });
      await host.post('resume');
    }
    await host.post('fakernext', { n, phase: 'accuse' });
    assert.equal((await host.until((s) => s.phase === 'unmasked' && s.faker.n === n)).faker.ending, 'escaped');
    await host.post('fakernext', { n, phase: 'unmasked' });
  }
  const { players } = await host.until((s) => s.phase === 'fakerover');
  assert.equal(players.reduce((sum, p) => sum + p.score, 0), ROUNDS * 200);
});
