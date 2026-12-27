import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CarCamera, cameraReach, cameraView } from '../../src/game/camera.js';

const area = { x: -8, y: -8, w: 376, h: 496 };
const screen = { x: 10, y: 80, w: 370, h: 500 };
const canvas = { width: 390, height: 700 };
const apply = ([a, b, c, d, e, f], x, y) => [a * x + c * y + e, b * x + d * y + f];
const angles = Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12);
const places = [[20, 20], [340, 460], [180, 240], [20, 460]];

test('el morro del coche apunta siempre hacia arriba', () => {
  for (const angle of angles) {
    const view = cameraView(area, screen, { x: 100, y: 200, angle });
    const [x, y] = apply(view, 100, 200);
    const [noseX, noseY] = apply(view, 100 + Math.cos(angle) * 40, 200 + Math.sin(angle) * 40);
    assert.ok(Math.abs(noseX - x) < 1e-6);
    assert.ok(noseY < y);
  }
});

test('el coche nunca se sale de la pantalla y el tamaño no cambia al girar', () => {
  const sizes = new Set();
  for (const angle of angles) {
    for (const [px, py] of places) {
      const view = cameraView(area, screen, { x: px, y: py, angle });
      const [x, y] = apply(view, px, py);
      assert.ok(x >= screen.x && x <= screen.x + screen.w && y >= screen.y && y <= screen.y + screen.h);
      sizes.add(Math.hypot(view[0], view[1]).toFixed(6));
    }
  }
  assert.equal(sizes.size, 1);
});

test('el entorno cubre todo el lienzo, mire donde mire la cámara', () => {
  const reach = cameraReach(area, screen, canvas);
  for (const angle of angles) {
    for (const [px, py] of places) {
      const [a, b, , , e, f] = cameraView(area, screen, { x: px, y: py, angle });
      for (const [sx, sy] of [[0, 0], [390, 0], [0, 700], [390, 700]]) {
        // Al revés: del lienzo al nivel
        const [u, v, n] = [sx - e, sy - f, a * a + b * b];
        const [x, y] = [(u * a + v * b) / n, (v * a - u * b) / n];
        assert.ok(x >= reach.x && x <= reach.x + reach.w && y >= reach.y && y <= reach.y + reach.h);
      }
    }
  }
});

test('sigue al coche con exactitud, y va poco a poco hasta el siguiente', () => {
  const camera = new CarCamera();
  assert.deepEqual(camera.follow({ x: 0, y: 0, angle: 0 }, 0.016), { x: 0, y: 0, angle: 0 });
  assert.deepEqual(camera.follow({ x: 3, y: 0, angle: 0.1 }, 0.016), { x: 3, y: 0, angle: 0.1 });
  const next = { x: 300, y: 0, angle: 6 };
  const first = camera.follow(next, 0.016);
  assert.ok(first.x < 60);
  assert.ok(first.angle > 6, 'gira por el lado más corto');
  let pose;
  for (let i = 0; i < 120; i++) pose = camera.follow(next, 0.016);
  assert.ok(Math.abs(pose.x - 300) < 0.1 && Math.abs(pose.angle - 6) < 0.01);
});

test('sin animaciones salta al coche siguiente, y al reiniciar también', () => {
  const next = { x: 300, y: 0, angle: 1 };
  const still = new CarCamera();
  still.follow({ x: 0, y: 0, angle: 0 }, 0.016);
  assert.deepEqual(still.follow(next, 0.016, true), next);
  const restarted = new CarCamera();
  restarted.follow({ x: 0, y: 0, angle: 0 }, 0.016);
  restarted.reset();
  assert.deepEqual(restarted.follow(next, 0.016), next);
});
