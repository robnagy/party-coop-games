import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, wait } from './play.js';
import { RESCUE_TAPS } from '../games/ship/config.js';

async function fly(t, ...names) {
  const { host, join } = await startServer(t), crew = [];
  for (const name of names) crew.push(await join(name));
  await host.post('start', { which: 'ship' });
  const { ship: { flight } } = await host.until((s) => s.phase === 'ship');
  return { host, crew, flight };
}

test('every job goes to someone, and the main screen sees which buttons are held', async (t) => {
  const { host, crew } = await fly(t, 'Ann', 'Bob');
  const jobs = [];
  for (const phone of crew) jobs.push(...(await phone.until((s) => s.phase === 'ship')).jobs);
  assert.deepEqual(jobs.sort(), ['laser', 'left', 'right', 'shield', 'thrust']);
  const [job] = crew[0].state.jobs;
  await crew[0].post('hold', { seq: 1, held: [job] });
  await host.message((m) => m.heldOnly?.[job]);
  // The phone goes quiet, so the button is let go.
  await host.message((m) => m.heldOnly && !m.heldOnly[job]);
});

test('tapping saves a wrecked ship', async (t) => {
  const { host, crew: [ann, bob], flight } = await fly(t, 'Ann', 'Bob');
  await host.post('rescue', { flight });
  for (const phone of [ann, bob]) await phone.until((s) => s.ship.rescue);
  assert.equal((await host.until((s) => s.ship.rescue)).ship.rescue.need, RESCUE_TAPS * 2);
  await ann.post('tap', { count: RESCUE_TAPS });
  await host.message((m) => m.taps === RESCUE_TAPS);
  await ann.post('tap', { count: RESCUE_TAPS - 1 }); // a late message does not lower the total
  await bob.post('tap', { count: RESCUE_TAPS - 1 });
  await wait(200);
  assert.equal(host.state.ship.outcome, '');
  await bob.post('tap', { count: RESCUE_TAPS });
  await host.until((s) => s.ship.outcome === 'saved' && !s.ship.rescue);
  for (const phone of [ann, bob]) assert.ok((await phone.until((s) => !s.ship.rescue)).jobs.length, 'the job buttons are back');
  await host.post('rescue', { flight });
  await wait(200);
  assert.equal(host.state.ship.rescue, null, 'a ship can be saved only once');
});

test('without enough taps the ship is lost, and the phones show the result', async (t) => {
  const { host, crew: [ann], flight } = await fly(t, 'Ann');
  await host.post('rescue', { flight });
  await ann.until((s) => s.ship.rescue);
  await ann.post('tap', { count: 3 });
  await host.until((s) => s.ship.outcome === 'failed');
  await host.post('over', { flight, cells: 7, sector: 2, reason: 'hull' });
  const { ship: { result } } = await ann.until((s) => s.phase === 'shipover');
  assert.equal(result.cells, 7);
  assert.equal(result.record, false, 'the first score is not a record');
});
