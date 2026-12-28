import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { CITIES } from '../../src/game/cities.js';
import { isInside, polygonsTouch, rect } from '../../src/game/geometry.js';
import { LevelError, formatLevel, normalizeLevel, parseLevel } from '../../src/game/level.js';
import { HIDDEN_LEVELS, LEVELS, LEVELS_BY_CITY, cityOf } from '../../src/game/levels.js';
import { goalsOf } from '../../src/game/goals.js';
import { MAX_POINTS } from '../../src/game/progress.js';
import { createGame, isParked, obstaclesHit, startIsBlocked } from '../../src/game/simulation.js';
import { parkedOutline, placeCar } from '../../src/game/car.js';
import { makeLevel } from './helpers.js';

const minimal = {
  limites: rect(0, 0, 300, 300),
  inicio: { x: 150, y: 200, dir: 0 },
  meta: { x: 60, y: 80, dir: 0, ancho: 60, largo: 104 },
};

test('completa los campos opcionales', () => {
  const level = normalizeLevel(minimal);
  assert.deepEqual(level.tiempos, { oro: 20, plata: 30, bronce: 45 });
  assert.deepEqual([level.nombre, level.coches, level.conos, level.paredes], ['', [], [], []]);
});

const invalid = {
  errObject: null,
  errLimits: { ...minimal, limites: [[0, 0], [1, 1]] },
  errTimes: { ...minimal, tiempos: { oro: 30, plata: 20, bronce: 45 } },
  errWalls: { ...minimal, paredes: [[0, 0]] },
  errCars: { ...minimal, coches: [{ x: 1, y: 2 }] },
  errCars2: { ...minimal, coches: [{ x: 1, y: 2, dir: 0, tipo: 'toString' }] },
  errCones: { ...minimal, conos: [[1]] },
  errLines: { ...minimal, lineas: [[1, 2, 3]] },
  errStart: { ...minimal, inicio: undefined },
  errGoal: { ...minimal, meta: { ...minimal.meta, ancho: 39 } },
};
for (const [key, data] of Object.entries(invalid)) {
  test(`rechaza un nivel con ${key}`, () => {
    assert.throws(() => normalizeLevel(data), (e) => e instanceof LevelError && e.key === key.replace(/\d/, ''));
  });
}

test('las penalizaciones de los niveles antiguos se ignoran', () => {
  const old = normalizeLevel({ ...minimal, penalizacion: 50, choque: 'x' });
  assert.deepEqual(old, normalizeLevel(minimal));
});

test('solo los vehículos aparcados tienen tipo', () => {
  const coches = [{ x: 1, y: 2, dir: 0, tipo: 'camion' }, { x: 1, y: 2, dir: 0, tipo: 'furgoneta' }];
  const inicio = { ...minimal.inicio, tipo: 'camion' };
  const level = normalizeLevel({ ...minimal, coches, inicio });
  assert.deepEqual(level.coches, coches);
  assert.deepEqual(level.inicio, minimal.inicio);
  assert.deepEqual(parseLevel(formatLevel(level)), level);
});

test('la ciudad es opcional y una desconocida se ignora', () => {
  assert.ok(!('ciudad' in normalizeLevel(minimal)));
  assert.ok(!('ciudad' in normalizeLevel({ ...minimal, ciudad: 'atlantis' })));
  assert.equal(normalizeLevel({ ...minimal, ciudad: 'barcelona' }).ciudad, 'barcelona');
  assert.equal(cityOf(normalizeLevel(minimal)), 'valencia');
  assert.equal(cityOf(LEVELS_BY_CITY[2].levels[0]), 'barcelona');
});

test('un JSON mal escrito da errJson con el detalle', () => {
  assert.throws(() => parseLevel('{'), (e) => e.key === 'errJson' && e.detail.length > 0);
});

test('formatLevel y parseLevel son inversos', () => {
  for (const level of LEVELS) assert.deepEqual(parseLevel(formatLevel(level)), level);
});

for (const level of LEVELS) {
  test(`el nivel "${level.nombre}" se puede empezar y sus plazas están libres`, () => {
    assert.ok(!startIsBlocked(level));
    for (const goal of goalsOf(level)) {
      const car = placeCar(goal);
      assert.deepEqual(obstaclesHit(level, car), []);
      assert.ok(isParked({ ...createGame(level), car }));
    }
  });
}

test('los vehículos aparcados caben en su nivel, sin pisarse', () => {
  for (const { nombre, limites, coches } of LEVELS) {
    const outlines = coches.map((car) => parkedOutline(car, -1)); // rozarse sí se permite
    outlines.forEach((outline, i) => {
      assert.ok(outline.every((point) => isInside(point, limites)), `coche ${i} de ${nombre}`);
      for (const other of outlines.slice(i + 1)) assert.ok(!polygonsTouch(outline, other), `coche ${i} de ${nombre}`);
    });
  }
});

test('todas las ciudades tienen niveles, en su orden', () => {
  assert.deepEqual(LEVELS_BY_CITY.map(({ city }) => city), CITIES);
  assert.ok(LEVELS_BY_CITY.every(({ levels }) => levels.length));
});

test('el tutorial va al principio y solo tiene paredes y coches', () => {
  const [{ city, levels }] = LEVELS_BY_CITY;
  assert.equal(city, 'castellon');
  for (const { conos, coches, meta, nombre } of levels) {
    assert.ok(!meta.unSentido, nombre); // aparcar con dirección llega más adelante
    assert.equal(conos.length, 0, nombre);
    assert.ok(coches.every(({ tipo }) => !tipo), nombre);
  }
});

test('cada ciudad estrena su novedad: conos, dirección y furgonetas, camiones y varias plazas', () => {
  const firstWith = (check) => LEVELS_BY_CITY.find(({ levels }) => levels.some(check));
  const has = (type) => ({ coches }) => coches.some(({ tipo }) => tipo === type);
  const news = [
    ['valencia', ({ conos }) => conos.length],
    ['barcelona', ({ meta }) => meta.unSentido],
    ['barcelona', has('furgoneta')],
    ['teruel', has('camion')],
    ['madrid', ({ plazas }) => plazas],
  ];
  for (const [city, check] of news) {
    const found = firstWith(check);
    assert.equal(found.city, city);
    assert.ok(check(found.levels[0]), city); // ya en su primer nivel
  }
});

test('startIsBlocked detecta una salida sobre un obstáculo', () => {
  assert.ok(startIsBlocked(makeLevel({ coches: [{ x: 310, y: 400, dir: 0 }] })));
  assert.ok(startIsBlocked(makeLevel({ inicio: { x: 5, y: 300, dir: 0 } })));
});

test('todos los archivos de niveles están en el juego', async () => {
  const files = await readdir(new URL('../../src/levels/', import.meta.url));
  const all = [...LEVELS, ...HIDDEN_LEVELS];
  assert.equal(files.length - 1, all.length); // sin contar index.json
  assert.equal(new Set(all.map((level) => level.nombre)).size, all.length); // guardan el récord
});

test('un nivel oculto no sale en el juego ni cuenta para los puntos', async () => {
  const folder = new URL('../../src/levels/', import.meta.url);
  const files = (await readdir(folder)).filter((file) => file !== 'index.json');
  const texts = await Promise.all(files.map((file) => readFile(new URL(file, folder), 'utf8')));
  const hidden = texts.map((text) => JSON.parse(text)).filter(({ oculto }) => oculto).map(({ nombre }) => nombre);
  assert.deepEqual(HIDDEN_LEVELS.map(({ nombre }) => nombre).sort(), hidden.sort());
  assert.ok(!LEVELS.some(({ nombre }) => hidden.includes(nombre)));
  assert.equal(MAX_POINTS, LEVELS.length * 3);
});
