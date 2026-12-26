import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { CITIES } from '../../src/game/cities.js';
import { bounds, isInside, rect } from '../../src/game/geometry.js';
import { LEVELS } from '../../src/game/levels.js';
import { BASE_COLORS } from '../../src/scenery/cities/base-colors.js';
import { CITY_LOOKS } from '../../src/scenery/cities/index.js';
import { distanceToEdge, layoutScenery, seedFrom, showcaseLimits } from '../../src/scenery/layout.js';
import { PIECES } from '../../src/scenery/pieces/index.js';

const around = (limits, margin) => {
  const { x, y, w, h } = bounds(limits);
  return { x: x - margin, y: y - margin, w: w + margin * 2, h: h + margin * 2 };
};

/** Cada nivel en cada ciudad: los niveles propios pueden usar cualquiera. */
const layouts = CITIES.flatMap((city) =>
  LEVELS.map(({ nombre, limites }) => ({
    name: `${nombre} en ${city}`,
    city,
    limites,
    ...layoutScenery(limites, around(limites, 900), seedFrom(nombre), CITY_LOOKS[city]),
  })),
);

test('el entorno está separado del juego: solo lo importa main.js', async () => {
  const src = new URL('../../src/', import.meta.url);
  const files = (await readdir(src, { recursive: true })).map((file) => file.replaceAll('\\', '/'));
  const users = [];
  for (const file of files.filter((name) => name.endsWith('.js') && !name.startsWith('scenery/'))) {
    if (/from '[^']*scenery\//.test(await readFile(new URL(file, src), 'utf8'))) users.push(file);
  }
  assert.deepEqual(users, ['main.js']);
});

test('todas las ciudades tienen aspecto, con los mismos colores en los dos temas', () => {
  assert.deepEqual(Object.keys(CITY_LOOKS).sort(), [...CITIES].sort());
  for (const { colors, walls } of Object.values(CITY_LOOKS)) {
    assert.equal(walls.length, 2);
    const { night, ...dark } = colors.dark;
    assert.ok(night);
    assert.deepEqual(Object.keys(dark).sort(), Object.keys(colors.light).sort());
    for (const key of Object.keys(BASE_COLORS.dark)) assert.ok(key in colors.dark, key);
  }
});

test('distanceToEdge mide al lado más cercano', () => {
  const square = rect(0, 0, 100, 100);
  assert.equal(distanceToEdge([50, 10], square), 10);
  assert.equal(distanceToEdge([103, 104], square), 5);
});

test('nada invade el nivel, tampoco en los que tienen huecos', () => {
  for (const { name, limites, grounds, pieces, lamps } of layouts) {
    assert.ok(pieces.length > 20 && lamps.length, name);
    for (const { kind } of [...grounds, ...pieces]) assert.ok(PIECES[kind], kind);
    const box = bounds(limites);
    for (const { kind, x, y, radius, w, h } of pieces) {
      if (radius) {
        assert.ok(!isInside([x, y], limites), `${kind} en ${name}`);
        assert.ok(distanceToEdge([x, y], limites) > radius, `${kind} en ${name}`);
      } else {
        const apart =
          Math.abs(x - box.x - box.w / 2) > (w + box.w) / 2 || Math.abs(y - box.y - box.h / 2) > (h + box.h) / 2;
        assert.ok(apart, `${kind} en ${name}`);
      }
    }
    for (const { x, y } of lamps) assert.ok(distanceToEdge([x, y], limites) > 20, name);
  }
});

test('las calles no atraviesan edificios, plantas ni farolas', () => {
  for (const { name, paths, pieces, lamps } of layouts) {
    const obstacles = [...pieces.filter(({ kind }) => kind !== 'stone'), ...lamps.map((lamp) => ({ ...lamp, radius: 7 }))];
    for (const { from, to, width } of paths.filter((path) => path.isMain)) {
      for (const { kind = 'farola', x, y, radius, w = radius * 2, h = radius * 2 } of obstacles) {
        const [rx, ry] = [(w + width) / 2, (h + width) / 2];
        const crossed = from[0] < x + rx && to[0] > x - rx && from[1] < y + ry && to[1] > y - ry;
        const alongOnly = from[0] === to[0] ? Math.abs(x - from[0]) >= rx : Math.abs(y - from[1]) >= ry;
        assert.ok(!crossed || alongOnly, `${kind} en ${name}`);
      }
    }
  }
});

test('ninguna calle cruza el nivel y solo un camino llega hasta él', () => {
  for (const { name, limites, paths } of layouts) {
    const { x, y, w, h } = bounds(limites);
    const touching = paths.filter(
      ({ from, to }) =>
        Math.max(from[0], to[0]) >= x && Math.min(from[0], to[0]) <= x + w &&
        Math.max(from[1], to[1]) >= y && Math.min(from[1], to[1]) <= y + h,
    );
    assert.equal(touching.length, 1, name);
    assert.ok(distanceToEdge(touching[0].to, limites) < 1, name);
  }
});

test('al enseñar una ciudad sin circuito, arriba se ve su monumento', () => {
  const landmarks = { valencia: 'hemisferic', barcelona: 'basilica' };
  for (const [name, city] of Object.entries(CITY_LOOKS)) {
    const area = { x: -600, y: 0, w: 1000, h: 2000 };
    const { pieces } = layoutScenery(showcaseLimits(city), area, city.showcaseSeed, city);
    const { x, y, h } = pieces.find(({ kind }) => kind === landmarks[name]);
    assert.ok(x === 0 && y - h / 2 > 0 && y + h / 2 < 400, name);
  }
});

test('cada nivel tiene al lado un monumento de su ciudad', () => {
  const landmarks = { valencia: ['hemisferic', 'church'], barcelona: ['basilica', 'mosaicPlaza'] };
  for (const { name, city, pieces } of layouts) {
    assert.ok(pieces.some(({ kind }) => landmarks[city].includes(kind)), name);
  }
});

test('las casas y las barracas miden lo mismo en todos los niveles', () => {
  for (const type of ['house', 'barraca']) {
    const found = layouts.flatMap(({ pieces }) => pieces.filter(({ kind }) => kind === type));
    assert.equal(new Set(found.map(({ w, h }) => [w, h].sort().join('×'))).size, 1, type);
  }
});

test('el mismo nivel conserva su entorno al agrandar la pantalla', () => {
  const limits = rect(0, 0, 300, 400);
  for (const city of Object.values(CITY_LOOKS)) {
    const small = layoutScenery(limits, around(limits, 200), 7, city);
    const large = layoutScenery(limits, around(limits, 1500), 7, city);
    const buildings = ({ pieces }) => pieces.filter(({ kind }) => PIECES[kind].light === 'body');
    const places = new Set(buildings(large).map(({ kind, x, y }) => `${kind} ${x} ${y}`));
    assert.ok(buildings(small).every(({ kind, x, y }) => places.has(`${kind} ${x} ${y}`)));
    assert.ok(large.pieces.length > small.pieces.length);
    assert.notDeepEqual(layoutScenery(limits, around(limits, 200), 8, city), small);
  }
});
