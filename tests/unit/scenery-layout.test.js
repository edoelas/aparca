import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bounds, distanceToEdge, isInside, rect } from '../../src/game/geometry.js';
import { LEVELS } from '../../src/game/levels.js';
import { layoutScenery, seedFrom } from '../../src/ui/scenery-layout.js';

const around = (limits, margin) => {
  const { x, y, w, h } = bounds(limits);
  return { x: x - margin, y: y - margin, w: w + margin * 2, h: h + margin * 2 };
};

test('distanceToEdge mide al lado más cercano', () => {
  const square = rect(0, 0, 100, 100);
  assert.equal(distanceToEdge([50, 10], square), 10);
  assert.equal(distanceToEdge([103, 104], square), 5);
});

test('nada invade el nivel, tampoco en los que tienen huecos', () => {
  for (const { nombre, limites } of LEVELS) {
    const { houses, plants } = layoutScenery(limites, around(limites, 500), seedFrom(nombre));
    assert.ok(houses.length && plants.length > 10, nombre);
    for (const { x, y, w, h } of houses) {
      assert.ok(!isInside([x, y], limites));
      assert.ok(distanceToEdge([x, y], limites) > Math.hypot(w, h) / 2);
    }
    for (const { x, y, radius } of plants) {
      assert.ok(!isInside([x, y], limites));
      assert.ok(distanceToEdge([x, y], limites) > radius);
    }
  }
});

test('el mismo nivel conserva su entorno al agrandar la pantalla', () => {
  const limits = rect(0, 0, 300, 400);
  const small = layoutScenery(limits, around(limits, 200), 7);
  const large = layoutScenery(limits, around(limits, 600), 7);
  const contains = (list, item) => list.some((other) => other.x === item.x && other.y === item.y);
  assert.ok(small.houses.every((house) => contains(large.houses, house)));
  assert.ok(large.plants.length > small.plants.length);
  assert.notDeepEqual(layoutScenery(limits, around(limits, 200), 8), small);
});
