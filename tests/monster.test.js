import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, wait } from './play.js';
import { FOODS } from '../games/monster/foods.js';

const fits = (part, food) => (!part.kind || FOODS[food].kind === part.kind) && (!part.color || FOODS[food].color === part.color);

test('the monster takes the right food, refuses the wrong food, and asks for more', async (t) => {
  const { host, join } = await startServer(t);
  const phones = [await join('Ann'), await join('Tim', { helper: true })];
  await host.post('start', { which: 'monster' });
  for (const phone of phones) await phone.until((s) => s.monster?.foods.length);
  const dealt = phones.flatMap((p) => p.state.monster.foods);
  assert.deepEqual([...dealt].sort(), Object.keys(FOODS).sort(), 'every food is on exactly one phone');
  const feed = async (food) => {
    const from = host.messages.length;
    await phones.find((p) => p.state.monster.foods.includes(food)).post('feed', { food });
    const { eat } = await host.message((m) => host.messages.indexOf(m) >= from && m.eat);
    await wait(700); // it chews before it takes the next bite
    return eat;
  };

  const first = await host.until((s) => s.monster?.n === 1), [part] = first.monster.order.parts;
  assert.equal((await feed(dealt.find((f) => !fits(part, f)))).right, false);
  assert.equal((await feed(dealt.find((f) => fits(part, f)))).right, true);
  for (const n of [2, 3]) {
    const { monster } = await host.until((s) => s.monster.n === n), [next] = monster.order.parts;
    for (let count = 1; count <= next.need; count++) assert.equal((await feed(dealt.find((f) => fits(next, f)))).count, count);
  }
  await host.until((s) => s.monster.n === 4);
  await host.post('lobby');
  await host.until((s) => s.phase === 'lobby');
});
