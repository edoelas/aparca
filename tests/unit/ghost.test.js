import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeGhost, encodeGhost, ghostAt, isBetterGhost, recordPoint } from '../../src/game/ghost.js';
import { createGame, stepGame } from '../../src/game/simulation.js';
import { makeLevel } from './helpers.js';

const level = makeLevel();

/** Conduce hacia delante "seconds" segundos y devuelve lo grabado. */
function drive(seconds) {
  const game = createGame(level);
  const points = [];
  for (let i = 0; i < seconds * 120; i++) {
    stepGame(game, { steer: 0.3, speed: 1 }, 1 / 120);
    recordPoint(points, game);
  }
  return { game, points };
}

test('no graba nada hasta que el coche se mueve', () => {
  const points = [];
  recordPoint(points, createGame(level));
  assert.equal(points.length, 0);
});

test('el fantasma repite el recorrido y al acabar se queda quieto', () => {
  const { points } = drive(2);
  assert.ok(Math.abs(points.length - 20) <= 1);
  const [a, b] = [ghostAt(points, 1), ghostAt(points, 1.1)];
  const between = ghostAt(points, 1.05);
  assert.ok(Math.abs(between.y - (a.y + b.y) / 2) < 1e-6);
  assert.deepEqual(ghostAt(points, 99), ghostAt(points, 50));
});

test('entre dos coches distintos no se desliza', () => {
  assert.deepEqual(ghostAt([[0, 0, 0], [300, 0, 1]], 0.05), { x: 0, y: 0, angle: 0 });
});

test('se guarda y se recupera, salvo que el nivel haya cambiado o esté dañado', () => {
  const { points } = drive(3);
  const text = encodeGhost({ total: 3, points }, level);
  const { total, points: read } = decodeGhost(text, level);
  assert.equal(total, 3);
  points.forEach((point, i) => point.forEach((value, k) => assert.ok(Math.abs(value - read[i][k]) < 0.06)));
  assert.equal(decodeGhost(text, makeLevel({ conos: [[10, 10]] })), null);
  for (const bad of [null, '', '{', '{}', text.replace('"pasos":[', '"pasos":["x",')]) {
    assert.equal(decodeGhost(bad, level), null);
  }
});

test('solo sustituye al anterior si es mejor, y no se guarda uno larguísimo', () => {
  const points = [[0, 0, 0]];
  assert.ok(isBetterGhost(points, 10, null));
  assert.ok(isBetterGhost(points, 9, { total: 10 }));
  assert.ok(!isBetterGhost(points, 10, { total: 10 }));
  assert.ok(!isBetterGhost([], 1, null));
  assert.ok(!isBetterGhost(Array(5000).fill([0, 0, 0]), 1, null));
});
