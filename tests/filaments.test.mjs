import test from 'node:test';
import assert from 'node:assert/strict';
import { random, sampleSegments, samplePortrait } from '../docs/assets/scene/filaments.mjs';

const line = new Float32Array([0, 0, 0, 10, 0, 0]);

test('filaments lie on the model edges and respect the length limit', () => {
  const out = sampleSegments(line, 200, random(1), .5);
  assert.equal(out.length, 1200);
  for (let i = 0; i < 200; i++) {
    const [ax, ay, az, bx, by, bz] = out.subarray(i * 6, i * 6 + 6);
    assert.ok(ax >= 0 && bx <= 10.0001 && Math.abs(bx - ax) <= .5001);
    assert.ok(ay === 0 && az === 0 && by === 0 && bz === 0);
  }
});
test('longer edges receive more filaments', () => {
  const two = new Float32Array([0, 0, 0, 9, 0, 0, 0, 5, 0, 1, 5, 0]);
  const out = sampleSegments(two, 1000, random(2), .2);
  let long = 0;
  for (let i = 0; i < 1000; i++) if (out[i * 6 + 1] === 0) long++;
  assert.ok(long > 850 && long < 950);
});
test('the same seed gives the same shape', () => {
  assert.deepEqual(sampleSegments(line, 50, random(7), 1), sampleSegments(line, 50, random(7), 1));
});
test('a model without edges collapses to the origin instead of failing', () => {
  assert.deepEqual([...sampleSegments(new Float32Array(), 2, random(1), 1)], new Array(12).fill(0));
});
test('portrait filaments start only on bright pixels', () => {
  const width = 8, height = 8, data = new Uint8ClampedArray(width * height * 4);
  data.fill(255, 0, 4);
  const out = samplePortrait({ width, height, data }, 40, random(3));
  for (let i = 0; i < 40; i++) assert.ok(out[i * 6] < -.7 && out[i * 6 + 1] > .7);
});
