import crypto from 'node:crypto';
import { players, flow, isHere, broadcast, sendToHost, setPhase, after, shuffle, pick } from '../../../platform/server/api.js';
import game from '../game.js';
import { FOODS, NUMBERS } from '../foods.js';
import { MONSTER_ORDERS } from '../config.js';

const MANY = { apple: 'apples', banana: 'bananas', carrot: 'carrots', strawberry: 'strawberries', blueberry: 'blueberries' };
const monster = { n: 0, order: null, last: '', fedAt: 0 };
const someKind = (not) => pick(Object.keys(MANY).filter((k) => k !== not && k !== monster.last));
const countOf = (kind, need, color) => ({ kind, color, need, items: [],
  say: `${NUMBERS[need]} ${color ? color + ' ' : ''}${need === 1 ? kind : MANY[kind]}` });
function makeOrder(n) {
  // Each order is a small step up: one thing, counting, colours, bigger numbers, two things at once.
  const kind = someKind();
  if (n <= 2) return [countOf(kind, 1)];
  if (n === 3) return [countOf(kind, 2)];
  if (n === 4) return [countOf(kind, 3)];
  if (n === 5) { const color = pick(['red', 'green', 'yellow', 'orange', 'blue']); return [{ color, need: 1, items: [], say: `something ${color}` }]; }
  if (n === 6) return [countOf('apple', 2 + crypto.randomInt(2), pick(['red', 'green']))];
  if (n === 7) return [countOf(kind, 4 + crypto.randomInt(2))];
  return [countOf(kind, 2), countOf(someKind(kind), 1)];
}
function nextOrder() {
  if (monster.n >= MONSTER_ORDERS) return setPhase('monsterover');
  monster.n += 1;
  const parts = makeOrder(monster.n);
  monster.last = parts[0].kind || '';
  monster.order = { parts, done: false, text: parts.map((p) => p.say).join(' and ') };
  setPhase('monster');
}
// Everyone keeps the same foods all game, so a child can learn who has the bananas.
function dealFoods() {
  const here = [...players.values()].filter((p) => p.streams.size > 0 || (p.monster.foods.length && Date.now() - p.lastSeen < 3000));
  if (!here.length) return false;
  let changed = false;
  for (const p of players.values()) if (!here.includes(p) && p.monster.foods.length) { p.monster.foods = []; changed = true; }
  const least = () => [...here].sort((a, b) => a.monster.foods.length - b.monster.foods.length)[0];
  for (const food of shuffle(Object.keys(FOODS))) if (!here.some((p) => p.monster.foods.includes(food))) { least().monster.foods.push(food); changed = true; }
  for (const p of here) {
    if (p.monster.foods.length) continue;
    const most = [...here].sort((a, b) => b.monster.foods.length - a.monster.foods.length)[0];
    p.monster.foods = [most.monster.foods.length > 1 ? most.monster.foods.pop() : pick(Object.keys(FOODS))];
    changed = true;
  }
  return changed;
}
setInterval(() => { if (flow.phase === 'monster' && dealFoods()) broadcast(); }, 500);

function start() {
  if (![...players.values()].some(isHere)) return;
  for (const p of players.values()) p.monster.foods = [];
  dealFoods();
  monster.n = 0;
  monster.last = '';
  nextOrder();
}
export default {
  ...game,
  start,
  newPlayer: () => ({ foods: [] }),
  hostView: () => ({ n: monster.n, total: MONSTER_ORDERS, order: monster.order }),
  phoneView: (p) => ({ foods: flow.phase === 'monster' ? p.monster.foods : [] }),
  blockedByPause: ['feed'],
  phoneActions: {
    feed(p, { food }) {
      const order = monster.order;
      // A short pause between bites, so every number can be heard.
      if (flow.phase !== 'monster' || !p.monster.foods.includes(food) || order.done || Date.now() - monster.fedAt < 650) return;
      monster.fedAt = Date.now();
      const f = FOODS[food], fits = (x) => (!x.kind || x.kind === f.kind) && (!x.color || x.color === f.color);
      const part = order.parts.find((x) => x.items.length < x.need && fits(x));
      if (part) part.items.push(food);
      order.done = order.parts.every((x) => x.items.length === x.need);
      const enough = !part && order.parts.some(fits);
      sendToHost({ eat: { food, name: f.name, right: !!part, enough, count: part ? part.items.length : 0 }, order });
      if (order.done) after(4500, nextOrder);
    },
  },
};
