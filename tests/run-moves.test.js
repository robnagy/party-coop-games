import test from 'node:test';
import assert from 'node:assert/strict';
import { HAZARDS, RX, bounce, fall, gapBefore, jump, landsOn, raceSpeed, touches } from '../games/run/browser/moves.js';

const DT = 1 / 60, SLOW = raceSpeed(0), FAST = raceSpeed(999), steps = (from, to) => Array.from({ length: Math.round((to - from) / .05) + 1 }, (_, i) => from + i * .05);
// Runs past obstacles that reach the runner after the given seconds, and says if none was touched.
function clears(speed, obstacles, { jumps = [], ducks = [] }) {
  const l = { y: 0, vy: 0, jumps: 0, duck: false }, items = obstacles.map(([type, at]) => ({ type, w: HAZARDS[type]?.w ?? 60, x: RX + at * speed })), todo = [...jumps];
  for (let t = 0; t < obstacles.at(-1)[1] + .5; t += DT) {
    l.duck = ducks.some(([from, to]) => t >= from && t < to);
    if (todo.length && t >= todo[0]) { todo.shift(); jump(l); }
    fall(l, DT);
    for (const o of items) { o.x -= speed * DT; if (touches(l, o)) return false; }
  }
  return true;
}
const single = (type, speed) => steps(0, 1).some((a) => clears(speed, [[type, 1]], { jumps: [a] }));
const double = (type, speed) => steps(0, 1).some((a) => steps(.1, .7).some((b) => clears(speed, [[type, 1]], { jumps: [a, a + b] })));

test('there are two jumps, and landing gives them back', () => {
  const l = { y: 0, vy: 0, jumps: 0, duck: false };
  let top = 0;
  assert.equal(jump(l), 1);
  for (let i = 0; i < 22; i++) fall(l, DT);
  assert.equal(jump(l), 2);
  assert.equal(jump(l), 0);
  for (let i = 0; i < 90; i++) { fall(l, DT); top = Math.max(top, l.y); }
  assert.ok(top > 280 && top < 296, `reached ${top}`);
  assert.equal(l.y, 0);
  assert.equal(jump(l), 1);
});

test('a cactus needs the double jump, and a pit can be cleared at any speed', () => {
  for (const speed of [SLOW, FAST]) {
    assert.ok(!single('cactus', speed) && double('cactus', speed), `cactus at ${speed}`);
    assert.ok(single('pit', speed) && double('pit', speed), `pit at ${speed}`);
    assert.ok(!clears(speed, [['pit', 1]], {}) && !clears(speed, [['pit', 1]], { ducks: [[0, 2]] }), 'running on falls in');
  }
  // Two quick taps are enough.
  assert.ok(steps(0, 1).some((a) => clears(SLOW, [['cactus', 1]], { jumps: [a, a + .15] })));
});

test('there is always time for the next obstacle after a cactus or a pit', () => {
  for (const speed of [SLOW, FAST]) for (const first of ['cactus', 'pit']) for (const next of ['rock', 'beam', 'drone', 'cactus', 'pit']) {
    // The smallest gap that can come up late in a race.
    const gap = gapBefore(999, next, first, () => 0), both = [[first, 1], [next, 1 + gap]];
    const low = next === 'beam' || next === 'drone';
    const ok = steps(.4, 1).some((a) => steps(.15, .4).some((b) => {
      const start = first === 'cactus' ? [a, a + b] : [a];
      if (low) return steps(1, 1 + gap).some((c) => clears(speed, both, { jumps: start, ducks: [[c, 9]] }));
      return steps(1, 1 + gap).some((c) => steps(1, c).some((d) => clears(speed, both, { jumps: [...start, c, ...(next === 'cactus' ? [c + .3] : [])], ducks: [[d, c]] })));
    }));
    assert.ok(ok, `${next} after ${first} at speed ${speed}`);
  }
});

test('coming down on a drone squashes it, but running or jumping up into it does not', () => {
  // Says how the runner first meets a drone that arrives after one second.
  const meets = (speed, at) => {
    const l = { y: 0, vy: 0, jumps: 0, duck: false }, o = { type: 'drone', w: HAZARDS.drone.w, x: RX + speed };
    let jumped = false;
    for (let t = 0; t < 1.5; t += DT) {
      if (!jumped && t >= at) { jump(l); jumped = true; }
      fall(l, DT); o.x -= speed * DT;
      if (touches(l, o)) return landsOn(l, o) ? 'lands' : 'hit';
    }
    return 'misses';
  };
  for (const speed of [SLOW, FAST]) {
    assert.ok(steps(0, 1).some((at) => meets(speed, at) === 'lands'), `can land at ${speed}`);
    assert.equal(meets(speed, 9), 'hit');
    assert.equal(meets(speed, .95), 'hit');
  }
  const l = { y: 90, vy: -600, jumps: 2, duck: false };
  bounce(l); fall(l, DT);
  assert.ok(l.y > 90);
  assert.equal(jump(l), 2);
  assert.equal(jump(l), 0);
});

test('a heart needs a jump, and one at the top of the jump is caught', () => {
  for (const speed of [SLOW, FAST]) {
    assert.ok(clears(speed, [['heart', 1]], {}));
    for (const at of [.4, .5, .6, .7]) assert.ok(!clears(speed, [['heart', 1]], { jumps: [at] }), `jump at ${at}`);
  }
});
