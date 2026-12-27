/* Las medallas, a partir del mejor tiempo que se conoce de cada nivel. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { difficultyOf, medalTimes } from '../../scripts/medals.js';
import { routeTime } from '../../scripts/racer.js';
import { LEVELS } from '../../src/game/levels.js';

const readJson = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const routes = await readJson('../../scripts/best-routes.json');
const solutions = await readJson('../fixtures/solutions.json');

test('el oro de cada nivel se puede conseguir', () => {
  for (const level of LEVELS) {
    const time = routes[level.nombre] ? routeTime(level, routes[level.nombre]) : Infinity;
    if (time === Infinity) continue; // nivel cambiado: la ruta se renueva con "npm run best-times"
    assert.ok(level.tiempos.oro >= time, `${level.nombre}: el oro (${level.tiempos.oro} s) baja de ${time} s`);
  }
});

test('las medallas dejan más margen cuanto más difícil es la ruta', () => {
  const infoOf = (name) => {
    const level = LEVELS.find(({ nombre }) => nombre === name);
    const difficulty = difficultyOf(level, routes[name]);
    return { ...difficulty, medals: medalTimes(level, routes[name], solutions[name]) };
  };
  const easy = infoOf('Todo recto');
  const hard = infoOf('Caja de cerillas');
  assert.equal(easy.changes, 0);
  assert.ok(hard.changes > 1);
  assert.ok(hard.medals.oro / hard.time > easy.medals.oro / easy.time);
  for (const { oro, plata, bronce } of [easy.medals, hard.medals]) assert.ok(oro < plata && plata < bronce);
});
