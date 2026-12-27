/* La búsqueda del mejor tiempo ("npm run best-times"). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { playRoute, race, routeTime } from '../../scripts/racer.js';
import { LEVELS } from '../../src/game/levels.js';
import { createGame, rollCar, stepGame } from '../../src/game/simulation.js';

const levelNamed = (name) => LEVELS.find(({ nombre }) => nombre === name);

test('rollCar mueve el coche igual que la partida cuando no hay obstáculos', () => {
  const game = createGame(levelNamed('Todo recto'));
  let { car } = game;
  const before = { ...car };
  for (let i = 0; i < 60; i++) {
    const input = { steer: i < 30 ? 1 : -1, speed: 1 };
    const next = rollCar(car, input, 1 / 120);
    stepGame(game, input, 1 / 120);
    car = next;
  }
  assert.deepEqual(car, game.car);
  assert.notDeepEqual(car, before);
});

test('una ruta que choca o no aparca no tiene tiempo', () => {
  const level = levelNamed('Todo recto');
  assert.equal(routeTime(level, [[[10, 0, 1]]]), Infinity);
  assert.ok(playRoute(level, [[[1200, 1, 1]]]).crashes > 0);
  assert.equal(routeTime(level, [[[1200, 1, 1]]]), Infinity);
});

test('encuentra una ruta limpia por debajo del oro, y no la empeora al partir de ella', () => {
  const level = levelNamed('Todo recto');
  const { time, route } = race(level, { seconds: 5, scale: 0.1 });
  assert.equal(routeTime(level, route), time);
  assert.ok(time < level.tiempos.oro, `${time} s`);
  assert.ok(race(level, { seconds: 1, scale: 0.01, known: route }).time <= time);
});
