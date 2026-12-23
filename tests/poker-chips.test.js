import test from 'node:test';
import assert from 'node:assert/strict';
import { chipsFor } from '../games/poker/browser/chips.js';

test('a bigger amount never gets fewer chips', () => {
  assert.deepEqual(chipsFor(0), []);
  assert.equal(chipsFor(1).length, 1);
  for (let n = 1, before = 0; n <= 20000; n++) {
    const chips = chipsFor(n);
    assert.ok(chips.length >= before && chips.length <= 15, `${n} chips`);
    assert.deepEqual(chips, [...chips].sort((a, b) => b - a));
    before = chips.length;
  }
});
