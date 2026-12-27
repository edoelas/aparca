import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blendCars, placeCar } from '../../src/game/car.js';

const before = { ...placeCar({ x: 100, y: 100, dir: 90 }), steer: 0 };
const after = { ...before, x: before.x + 2, angle: 0.1, steer: 0.4, speed: 50 };

test('entre dos pasos de la física, el coche se dibuja en el punto intermedio', () => {
  assert.deepEqual(blendCars(before, after, 0), { ...before, speed: 50 });
  assert.deepEqual(blendCars(before, after, 1), after);
  const half = blendCars(before, after, 0.5);
  assert.equal(half.x, before.x + 1);
  assert.equal(half.angle, 0.05);
  assert.equal(half.steer, 0.2);
});

test('el coche siguiente sale en su sitio, sin cruzar el circuito', () => {
  const next = placeCar({ x: 300, y: 300, dir: 0 });
  assert.deepEqual(blendCars(before, next, 0.5), next);
});

test('con cualquier frecuencia de pantalla, a velocidad constante avanza lo mismo en cada fotograma', () => {
  const STEP = 1 / 120;
  const at = (step) => ({ x: step, y: 0, angle: 0, steer: 0, speed: 1 });
  for (const rate of [60, 75, 90, 144, 165]) {
    const drawn = [];
    let [pending, step] = [0, 1];
    for (let frame = 0; frame < rate; frame++) {
      pending += 1 / rate;
      for (; pending >= STEP; pending -= STEP) step++;
      drawn.push(blendCars(at(step - 1), at(step), pending / STEP).x);
    }
    const moves = drawn.slice(1).map((x, i) => x - drawn[i]);
    for (const move of moves) assert.ok(Math.abs(move - 120 / rate) < 1e-6, `${rate} Hz: ${move}`);
  }
});
