import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, wait } from './play.js';

test('two runners race, and the winner is counted', async (t) => {
  const { host, join } = await startServer(t);
  const ann = await join('Ann'), bob = await join('Bob');
  await host.post('start', { which: 'run' });
  const { run } = await host.until((s) => s.phase === 'run');
  assert.deepEqual(run.seats, [{ name: 'Ann', keyboard: false }, { name: 'Bob', keyboard: false }]);
  assert.deepEqual((await bob.until((s) => s.phase === 'run')).jobs, ['jump', 'duck', 'shoot']);
  // A tap so quick that the button is up again when the message leaves still counts.
  await ann.post('hold', { seq: 1, held: [], presses: { jump: 1, shoot: 0 } });
  await host.message((m) => m.run?.seat === 0 && m.run.jump && !m.run.shoot);
  // The second press of a double jump gets its own message.
  await ann.post('hold', { seq: 2, held: [], presses: { jump: 2, shoot: 0 } });
  await wait(100);
  assert.equal(host.messages.filter((m) => m.run?.seat === 0 && m.run.jump).length, 2);
  await bob.post('hold', { seq: 1, held: ['duck'], presses: { jump: 0, shoot: 0 } });
  await host.message((m) => m.run?.seat === 1 && m.run.held?.duck);
  await host.post('runhit', { seat: 1 });
  await bob.message((m) => m.fx === 'hit');
  await host.post('raceover', { n: run.n, winner: 0, seconds: 42, hits: [1, 5] });
  const over = await host.until((s) => s.phase === 'runover');
  assert.deepEqual(over.run.result, { solo: false, line: '', winner: 0, seconds: 42, hits: [1, 5], streak: 1 });
  assert.deepEqual(over.players.map((p) => p.wins), [1, 0]);
  assert.equal((await bob.until((s) => s.phase === 'runover')).run.winner, 0);
});

test('a lone runner is timed, and an old race cannot end the new one', async (t) => {
  const { host, join } = await startServer(t);
  await join('Ann');
  await host.post('start', { which: 'run' });
  const { run } = await host.until((s) => s.phase === 'run');
  await host.post('raceover', { n: run.n - 1, winner: -1, seconds: 99, hits: [5] });
  await wait(200);
  assert.equal(host.state.phase, 'run');
  await host.post('raceover', { n: run.n, winner: -1, seconds: 30, hits: [5] });
  const over = await host.until((s) => s.phase === 'runover');
  assert.equal(over.run.best, 30);
  assert.equal(over.run.result.line, "That's the time to beat.");
});

for (const [names, next] of [
  [['Ann', 'Bob'], ['Ann', 'Bob']],
  [['Ann', 'Bob', 'Cat'], ['Bob', 'Cat']],
  [['Ann', 'Bob', 'Cat', 'Dan'], ['Bob', 'Cat']],
]) {
  test(`after three wins in a row with ${names.length} players, ${next.join(' and ')} race next`, async (t) => {
    const { host, join } = await startServer(t);
    for (const name of names) await join(name);
    let n = 0;
    const race = async () => {
      await host.post('start', { which: 'run' });
      const { run } = await host.until((s) => s.phase === 'run' && s.run.n > n);
      n = run.n;
      return run.seats.map((s) => s.name);
    };
    for (let wins = 1; wins <= 3; wins++) {
      const winner = (await race()).indexOf('Ann');
      assert.notEqual(winner, -1);
      await host.post('raceover', { n, winner, seconds: 10, hits: [0, 0] });
      await host.until((s) => s.phase === 'runover' && s.run.result.streak === wins);
    }
    assert.deepEqual((await race()).sort(), next);
  });
}
