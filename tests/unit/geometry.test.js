import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bounds, clamp, convexHull, corners, isInside, isRect, polygonsTouch, rect, toLocal, toRadians,
} from '../../src/game/geometry.js';

const near = (actual, expected) =>
  actual.forEach((v, i) => assert.ok(Math.abs(v - expected[i]) < 1e-9, `${actual} ≠ ${expected}`));

test('clamp limita a [-1, 1] o al intervalo indicado', () => {
  assert.equal(clamp(3), 1);
  assert.equal(clamp(-3), -1);
  assert.equal(clamp(15, 0, 10), 10);
});

test('0 grados apunta hacia arriba y 90 hacia la derecha', () => {
  near([Math.cos(toRadians(0)), Math.sin(toRadians(0))], [0, -1]);
  near([Math.cos(toRadians(90)), Math.sin(toRadians(90))], [1, 0]);
});

test('isInside funciona también con polígonos cóncavos', () => {
  const ele = [[0, 0], [10, 0], [10, 4], [4, 4], [4, 10], [0, 10]];
  assert.ok(isInside([2, 8], ele));
  assert.ok(!isInside([8, 8], ele));
});

test('polygonsTouch detecta cruces y polígonos contenidos', () => {
  const big = rect(0, 0, 100, 100);
  assert.ok(polygonsTouch(big, rect(90, 90, 50, 50)));
  assert.ok(polygonsTouch(big, rect(40, 40, 10, 10)));
  assert.ok(polygonsTouch(rect(40, 40, 10, 10), big));
  assert.ok(!polygonsTouch(big, rect(101, 0, 10, 10)));
});

test('corners y toLocal son coherentes con el giro', () => {
  const angle = 0.7;
  const [first] = corners(50, 60, angle, 80, 40);
  near(toLocal(first, { x: 50, y: 60 }, angle), [40, 20]);
});

test('bounds e isRect', () => {
  assert.deepEqual(bounds(rect(5, 6, 7, 8)), { x: 5, y: 6, w: 7, h: 8 });
  assert.ok(isRect(rect(5, 6, 7, 8)));
  assert.ok(!isRect([[0, 0], [10, 0], [12, 10], [0, 10]]));
  assert.ok(!isRect([[0, 0], [10, 0], [10, 10]]));
});

test('la envolvente convexa descarta los puntos de dentro y los que están en mitad de un lado', () => {
  const square = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const hull = convexHull([...square, [5, 5], [5, 0], [3, 7]]);
  assert.equal(hull.length, 4);
  for (const corner of square) assert.ok(hull.some(([x, y]) => x === corner[0] && y === corner[1]));
});
