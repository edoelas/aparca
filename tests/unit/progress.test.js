import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS, LEVELS_BY_CITY } from '../../src/game/levels.js';
import {
  REQUIRED, decodeProgress, encodeProgress, isUnlocked, lockOf, mergeMedals, nextMedal, pointsOf, totalPoints,
} from '../../src/game/progress.js';
import codeOrder from '../../src/game/progress-order.json' with { type: 'json' };

const names = LEVELS.map(({ nombre }) => nombre);
const allWith = (medal, count = names.length) => Object.fromEntries(names.slice(0, count).map((name) => [name, medal]));

test('bronce da 1 punto, plata 2 y oro 3', () => {
  assert.deepEqual(['bronce', 'plata', 'oro', null].map(pointsOf), [1, 2, 3, 0]);
  assert.deepEqual([null, 'bronce', 'plata', 'oro'].map(nextMedal), ['bronce', 'plata', 'oro', null]);
  assert.equal(totalPoints({ [names[0]]: 'oro', [names[1]]: 'bronce', 'Otro nivel': 'oro' }), 4);
});

test('cada ciudad pide el 65 % de los puntos anteriores, y cada nivel, 1,7 por cada uno anterior de su ciudad', () => {
  for (const { city, levels } of LEVELS_BY_CITY) {
    const previous = LEVELS.indexOf(levels[0]);
    const required = REQUIRED.slice(previous, previous + levels.length);
    assert.ok(required.every(({ total }) => total === Math.floor((previous * 3 * 65) / 100)), city);
    assert.deepEqual(required.slice(0, 5).map(({ inCity }) => inCity), [0, 1, 3, 5, 6], city);
  }
});

test('con oro en todos los anteriores, siempre se puede seguir', () => {
  names.forEach((name, i) => assert.ok(isUnlocked(i, allWith('oro', i)), name));
});

test('aunque se llegue con todo en oro, una ciudad se abre poco a poco', () => {
  for (const { city, levels } of LEVELS_BY_CITY) {
    const first = LEVELS.indexOf(levels[0]);
    const openWith = (medals) => levels.filter((_, i) => isUnlocked(first + i, medals)).length;
    assert.equal(openWith(allWith('oro', first)), 1, city);
    assert.equal(openWith({ ...allWith('oro', first), [names[first]]: 'bronce' }), 2, city);
    assert.equal(openWith(allWith('oro', first + 1)), 3, city);
  }
});

test('explica si faltan puntos en total o en la ciudad', () => {
  const valencia = LEVELS.indexOf(LEVELS_BY_CITY[1].levels[0]);
  assert.deepEqual(lockOf(valencia + 1, allWith('bronce', 6)), { needed: 11, points: 6, city: null });
  assert.deepEqual(lockOf(valencia + 1, allWith('oro', 6)), { needed: 1, points: 0, city: 'valencia' });
  assert.equal(lockOf(valencia, allWith('oro', 6)), null);
});

test('un nivel con medalla no se vuelve a bloquear', () => {
  assert.ok(!isUnlocked(9, {}));
  assert.ok(isUnlocked(9, { [names[9]]: 'bronce' }));
});

test('al juntar medallas queda la mejor, y se ignora lo que no lo es', () => {
  assert.deepEqual(mergeMedals({ a: 'plata', b: 'oro' }, { a: 'oro', b: 'bronce', c: 'nada', d: null }), { a: 'oro', b: 'oro' });
  assert.deepEqual(mergeMedals(null, 3), {});
});

test('el código de progreso guarda la medalla de cada nivel', () => {
  const some = { [names[0]]: 'bronce', [names[7]]: 'oro', [names.at(-1)]: 'plata' };
  for (const medals of [{}, some, allWith('oro')]) assert.deepEqual(decodeProgress(encodeProgress(medals)), medals);
  assert.ok(encodeProgress(allWith('oro')).length < 25);
});

test('un código de progreso dañado se rechaza', () => {
  const code = encodeProgress(allWith('plata'));
  for (const bad of ['p1-', 'p1-ñ', code.slice(0, -1), `${code.slice(0, -1)}${code.endsWith('1') ? 2 : 1}`]) {
    assert.equal(decodeProgress(bad), null, bad);
  }
});

test('todos los niveles tienen su sitio en el código, que no se puede mover', () => {
  assert.deepEqual(names.filter((name) => !codeOrder.includes(name)), []);
  assert.equal(new Set(codeOrder).size, codeOrder.length);
  // Códigos ya repartidos: si fallan, se ha cambiado el orden de progress-order.json
  assert.deepEqual(decodeProgress('p1-C1iMXCjnI2N1SKBUbmF'), { 'Todo recto': 'oro', 'El callejón': 'plata', 'Noche de estreno': 'bronce' });
});

test('con plata en todo se llega hasta el final', () => {
  names.forEach((name, i) => assert.ok(isUnlocked(i, allWith('plata', i)), name));
});
