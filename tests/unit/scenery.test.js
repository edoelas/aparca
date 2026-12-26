import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { bounds, isInside, rect } from '../../src/game/geometry.js';
import { LEVELS } from '../../src/game/levels.js';
import { distanceToEdge, layoutScenery, seedFrom } from '../../src/scenery/layout.js';

const around = (limits, margin) => {
  const { x, y, w, h } = bounds(limits);
  return { x: x - margin, y: y - margin, w: w + margin * 2, h: h + margin * 2 };
};

test('el entorno está separado del juego: solo lo importa main.js', async () => {
  const src = new URL('../../src/', import.meta.url);
  const files = (await readdir(src, { recursive: true })).map((file) => file.replaceAll('\\', '/'));
  const users = [];
  for (const file of files.filter((name) => name.endsWith('.js') && !name.startsWith('scenery/'))) {
    if (/from '[^']*scenery\//.test(await readFile(new URL(file, src), 'utf8'))) users.push(file);
  }
  assert.deepEqual(users, ['main.js']);
});

test('distanceToEdge mide al lado más cercano', () => {
  const square = rect(0, 0, 100, 100);
  assert.equal(distanceToEdge([50, 10], square), 10);
  assert.equal(distanceToEdge([103, 104], square), 5);
});

test('nada invade el nivel, tampoco en los que tienen huecos', () => {
  for (const { nombre, limites } of LEVELS) {
    const layout = layoutScenery(limites, around(limites, 900), seedFrom(nombre));
    const { houses, plants, lawns, features, stones, lamps } = layout;
    assert.ok(houses.length && plants.length > 10 && lawns.length && features.length && lamps.length, nombre);
    for (const { x, y } of [...features, ...stones, ...lamps]) {
      assert.ok(!isInside([x, y], limites));
      assert.ok(distanceToEdge([x, y], limites) > 20);
    }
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

test('los caminos principales no atraviesan casas, plantas ni farolas', () => {
  for (const { nombre, limites } of LEVELS) {
    const layout = layoutScenery(limites, around(limites, 900), seedFrom(nombre));
    const obstacles = [
      ...layout.houses,
      ...layout.plants.map(({ x, y, radius }) => ({ x, y, w: radius * 2, h: radius * 2 })),
      ...layout.lamps.map(({ x, y }) => ({ x, y, w: 14, h: 14 })),
    ];
    for (const { from, to } of layout.paths.filter((path) => path.isMain)) {
      const crossed = obstacles.some(
        ({ x, y, w, h }) =>
          from[0] < x + w / 2 && to[0] > x - w / 2 && from[1] < y + h / 2 && to[1] > y - h / 2,
      );
      assert.ok(!crossed, nombre);
    }
  }
});

test('ningún camino cruza el nivel y solo uno llega hasta él', () => {
  for (const { nombre, limites } of LEVELS) {
    const { paths } = layoutScenery(limites, around(limites, 900), seedFrom(nombre));
    const { x, y, w, h } = bounds(limites);
    const touching = paths.filter(
      ({ from, to }) =>
        Math.max(from[0], to[0]) >= x && Math.min(from[0], to[0]) <= x + w &&
        Math.max(from[1], to[1]) >= y && Math.min(from[1], to[1]) <= y + h,
    );
    assert.equal(touching.length, 1, nombre);
    assert.ok(distanceToEdge(touching[0].to, limites) < 1, nombre);
  }
});

test('las casas miden lo mismo en todos los niveles', () => {
  const sizes = LEVELS.flatMap(({ nombre, limites }) =>
    layoutScenery(limites, around(limites, 900), seedFrom(nombre)).houses.map(({ w, h }) =>
      [w, h].sort().join('×'),
    ),
  );
  assert.equal(new Set(sizes).size, 1);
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
