import test from 'node:test';
import assert from 'node:assert/strict';
import { locate, reveal, localProgress } from '../docs/assets/scene/timeline.mjs';

const stages = [{ name: 'a', start: 0, end: 100 }, { name: 'b', start: 500, end: 900 }, { name: 'c', start: 1000, end: 1000 }];

test('holds a stage between its start and end', () => {
  assert.deepEqual(locate(50, stages), { from: 'a', to: 'a', mix: 0 });
  assert.deepEqual(locate(700, stages), { from: 'b', to: 'b', mix: 0 });
});
test('moves from one stage to the next in proportion to scroll', () => {
  assert.deepEqual(locate(300, stages), { from: 'a', to: 'b', mix: .5 });
});
test('limits a long gap to the last stretch before the next stage', () => {
  assert.deepEqual(locate(300, stages, 200), { from: 'a', to: 'a', mix: 0 });
  assert.deepEqual(locate(400, stages, 200), { from: 'a', to: 'b', mix: .5 });
});
test('a stage can ask for a longer approach', () => {
  const far = [stages[0], { ...stages[1], reach: Infinity }];
  assert.deepEqual(locate(300, far, 200), { from: 'a', to: 'b', mix: .5 });
});
test('clamps outside the page and rejects unusable input', () => {
  assert.deepEqual(locate(-80, stages), { from: 'a', to: 'a', mix: 0 });
  assert.deepEqual(locate(9999, stages), { from: 'c', to: 'c', mix: 0 });
  assert.equal(locate(0, []), null);
  assert.equal(locate(NaN, stages), null);
});
test('a model is solid while held and gone halfway to the next one', () => {
  assert.equal(reveal('a', { from: 'a', to: 'a', mix: 0 }), 1);
  assert.equal(reveal('a', { from: 'a', to: 'b', mix: .5 }), 0);
  assert.equal(reveal('b', { from: 'a', to: 'b', mix: .5 }), 0);
  assert.equal(reveal('b', { from: 'a', to: 'b', mix: 1 }), 1);
  assert.equal(reveal('c', { from: 'a', to: 'b', mix: .5 }), 0);
});
test('local progress covers the time a stage is on screen', () => {
  assert.equal(localProgress(500 - 400, stages[1], 800), 0);
  assert.equal(localProgress(700, stages[1], 800), .5);
  assert.equal(localProgress(5000, stages[1], 800), 1);
});
