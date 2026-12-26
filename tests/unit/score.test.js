import assert from 'node:assert/strict';
import { test } from 'node:test';
import { medalFor, medalInReach, nextGoal, scoreGame } from '../../src/game/score.js';
import { PENALTY, createGame } from '../../src/game/simulation.js';
import { makeLevel } from './helpers.js';

const times = { oro: 10, plata: 20, bronce: 30 };

test('medalFor incluye el tiempo límite', () => {
  assert.equal(medalFor(10, times), 'oro');
  assert.equal(medalFor(10.1, times), 'plata');
  assert.equal(medalFor(30, times), 'bronce');
  assert.equal(medalFor(30.1, times), null);
});

test('nextGoal propone la medalla más fácil pendiente', () => {
  assert.equal(nextGoal(null, times), 'bronce');
  assert.equal(nextGoal(35, times), 'bronce');
  assert.equal(nextGoal(25, times), 'plata');
  assert.equal(nextGoal(15, times), 'oro');
  assert.equal(nextGoal(9, times), null);
});

test('scoreGame suma conos y choques, y redondea a décimas', () => {
  const game = createGame(makeLevel({ tiempos: times }));
  Object.assign(game, { time: 8.04, parkedTime: 0.6, crashes: 2, fallenCones: new Set([0]) });
  const score = scoreGame(game);
  assert.equal(score.conePenalty, PENALTY.cone);
  assert.equal(score.crashPenalty, PENALTY.crash * 2);
  assert.equal(score.total, 20.4);
  assert.equal(score.medal, 'bronce');
});

test('medalInReach descuenta también las penalizaciones', () => {
  const game = createGame(makeLevel({ tiempos: times }));
  assert.deepEqual(medalInReach(game), { medal: 'oro', left: 10 });
  game.time = 8;
  game.crashes = 1; // 8 + 5 = 13
  assert.deepEqual(medalInReach(game), { medal: 'plata', left: 7 });
  game.time = 40;
  assert.deepEqual(medalInReach(game), { medal: null, left: 0 });
});

test('un nivel que empieza aparcado da cero, no un tiempo negativo', () => {
  const game = createGame(makeLevel({ tiempos: times }));
  game.parkedTime = 0.6;
  assert.equal(scoreGame(game).total, 0);
});
