import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, wait } from './play.js';

const BUTTONS = [{ id: 'next', label: 'Next round', disabled: false }, { id: 'skip', label: 'Skip', disabled: true }];
async function begin(t) {
  const { host, join } = await startServer(t), ann = await join('Ann'), bob = await join('Bob');
  const keyOf = (name) => host.state.players.find((p) => p.name === name).key;
  await host.until((s) => s.players.length === 2);
  await host.post('buttons', { list: BUTTONS });
  return { host, join, ann, bob, keyOf };
}
const presses = (host) => host.messages.filter((m) => m.press).map((m) => m.press);

test('only an admin gets the main screen\'s buttons', async (t) => {
  const { host, ann, bob, keyOf } = await begin(t);
  assert.deepEqual(await ann.post('press', { button: 'next', label: 'Next round' }), { error: 'You are not an admin.' });
  assert.deepEqual(await ann.post('kick', { key: keyOf('Bob') }), { error: 'You are not an admin.' });
  await host.post('admin', { key: keyOf('Ann'), on: true });
  const { admin } = await ann.until((s) => s.admin);
  assert.deepEqual(admin, { buttons: BUTTONS, people: [{ key: keyOf('Bob'), name: 'Bob' }] });
  await host.until((s) => s.players[0].admin && !s.players[1].admin);
  assert.ok(bob.messages.every((m) => !m.admin));
  assert.deepEqual(presses(host), []);
  await ann.post('rename', { name: 'Anna' });
  await ann.until((s) => s.name === 'Anna' && s.admin);
  await host.post('admin', { key: keyOf('Anna'), on: false });
  await ann.until((s) => !s.admin);
  assert.deepEqual(await ann.post('press', { button: 'next', label: 'Next round' }), { error: 'You are not an admin.' });
});

test('a tap reaches the main screen only while the button is there', async (t) => {
  const { host, ann, keyOf } = await begin(t), gone = { error: 'That button has changed.' };
  await host.post('admin', { key: keyOf('Ann'), on: true });
  assert.deepEqual(await ann.post('press', { button: 'next', label: 'Next round' }), { ok: true });
  assert.deepEqual(await ann.post('press', { button: 'skip', label: 'Skip' }), gone, 'the button is disabled');
  await host.post('buttons', { list: [{ id: 'next', label: 'Final scores', disabled: false }] });
  await ann.until((s) => s.admin.buttons[0].label === 'Final scores');
  assert.deepEqual(await ann.post('press', { button: 'next', label: 'Next round' }), gone);
  await wait(50);
  assert.deepEqual(presses(host), [{ id: 'next', label: 'Next round' }]);
});

test('an admin can remove others, and a little helper is never an admin', async (t) => {
  const { host, join, ann, bob, keyOf } = await begin(t), tot = await join('Tot', { helper: true });
  await host.until((s) => s.players.length === 3);
  await host.post('admin', { key: keyOf('Tot'), on: true });
  await host.post('admin', { key: keyOf('Ann'), on: true });
  await ann.until((s) => s.admin);
  assert.ok(!tot.state.admin);
  await ann.post('kick', { key: keyOf('Ann') });
  await ann.post('kick', { key: keyOf('Bob') });
  await bob.until((s) => s.phase === 'join');
  await host.until((s) => s.players.map((p) => p.name).join() === 'Ann,Tot');
});
