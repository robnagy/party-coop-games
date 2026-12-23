import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, wait } from './play.js';
import { POINTS_PER_VOTE, ROUNDS } from '../games/prompts/config.js';

async function begin(t) {
  const { host, join } = await startServer(t), phones = [];
  for (const name of ['Ann', 'Bob', 'Cat']) phones.push(await join(name));
  await host.post('start', { which: 'prompts' });
  return { host, phones };
}
async function write(phones, turn) {
  for (const phone of phones) {
    await phone.until((s) => s.phase === 'write' && s.prompts.turn === turn);
    assert.deepEqual(await phone.post('answer', { turn, text: `from ${phone.state.name}` }), { ok: true });
  }
}
const voteFor = async (phone, name) => {
  const s = await phone.until((x) => x.phase === 'vote'), choice = s.prompts.options.find((o) => o.text === `from ${name}`);
  assert.ok(!s.prompts.options.some((o) => o.text === `from ${s.name}`), 'nobody is offered their own answer');
  return phone.post('vote', { option: choice.id });
};

test('a whole game: everyone writes, votes and scores', async (t) => {
  const { host, phones } = await begin(t), [ann, bob, cat] = phones;
  for (let round = 1; round <= ROUNDS; round++) {
    await write(phones, round);
    const voting = await host.until((s) => s.phase === 'vote' && s.prompts.round === round);
    assert.ok(voting.prompts.answers.every((a) => Object.keys(a).join() === 'text'), 'the writers stay secret during the vote');
    await voteFor(ann, 'Bob');
    await voteFor(bob, 'Ann');
    await voteFor(cat, 'Ann');
    const { prompts } = await host.until((s) => s.phase === 'results');
    assert.deepEqual(prompts.answers.map((a) => [a.name, a.votes]), [['Ann', 2], ['Bob', 1], ['Cat', 0]]);
    await host.post('next', { phase: 'results' });
  }
  const { players } = await host.until((s) => s.phase === 'final');
  assert.deepEqual(players.map((p) => p.score), [2, 1, 0].map((votes) => votes * POINTS_PER_VOTE * ROUNDS));
  assert.equal((await cat.until((s) => s.phase === 'final')).prompts.place, 3);
});

test('the vote ends when the last person it waits for leaves', async (t) => {
  const { host, phones } = await begin(t), [ann, bob, cat] = phones;
  await write(phones, 1);
  await voteFor(ann, 'Bob');
  await voteFor(bob, 'Ann');
  await wait(200);
  assert.equal(host.state.phase, 'vote');
  await cat.post('leave');
  await host.until((s) => s.phase === 'results');
});

test('needs three players', async (t) => {
  const { host, join } = await startServer(t);
  await join('Ann');
  await join('Bob');
  await join('Tim', { helper: true });
  await host.post('start', { which: 'prompts' });
  await wait(200);
  assert.equal(host.state.phase, 'lobby');
});
