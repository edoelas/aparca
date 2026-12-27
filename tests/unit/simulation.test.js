import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carCenter, placeCar } from '../../src/game/car.js';
import { rect } from '../../src/game/geometry.js';
import { scoreGame } from '../../src/game/score.js';
import { PENALTY, createGame, isParked, obstaclesHit, stepGame } from '../../src/game/simulation.js';
import { makeLevel } from './helpers.js';

const DT = 1 / 120;
const STILL = { steer: 0, speed: 0 };
const FORWARD = { steer: 0, speed: 1 };

/** Conduce unos segundos y devuelve la suma de lo ocurrido. */
function drive(game, input, seconds) {
  const total = { crashes: 0, cones: 0 };
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const events = stepGame(game, input, DT);
    total.crashes += events.crashed;
    total.cones += events.cones;
  }
  return total;
}

test('el reloj no empieza hasta que se acelera', () => {
  const game = createGame(makeLevel());
  drive(game, { steer: 1, speed: 0 }, 1);
  assert.equal(game.time, 0);
  drive(game, FORWARD, 1);
  drive(game, STILL, 1);
  assert.ok(Math.abs(game.time - 2) < 1e-6);
});

test('avanza en línea recta y marcha atrás retrocede', () => {
  const forward = createGame(makeLevel());
  drive(forward, FORWARD, 1);
  assert.ok(Math.abs(carCenter(forward.car).x - 300) < 1e-6);
  assert.ok(carCenter(forward.car).y < 400);

  const reverse = createGame(makeLevel());
  drive(reverse, { steer: 0, speed: -1 }, 1);
  assert.ok(carCenter(reverse.car).y > 400);
});

test('respeta la velocidad máxima y frena al soltar', () => {
  const game = createGame(makeLevel());
  drive(game, FORWARD, 2);
  assert.equal(game.car.speed, 135);
  drive(game, STILL, 1);
  assert.equal(game.car.speed, 0);

  const reverse = createGame(makeLevel({ inicio: { x: 300, y: 200, dir: 0 } }));
  drive(reverse, { steer: 0, speed: -1 }, 1.5);
  assert.equal(reverse.car.speed, -90);
});

test('el volante a la derecha gira a la derecha, y al revés marcha atrás', () => {
  const forward = createGame(makeLevel());
  drive(forward, { steer: 1, speed: 1 }, 1);
  const reverse = createGame(makeLevel());
  drive(reverse, { steer: 1, speed: -1 }, 1);
  const start = createGame(makeLevel()).car.angle;
  assert.ok(forward.car.angle > start);
  assert.ok(reverse.car.angle < start);
});

test('un choque sostenido cuenta una sola vez y no atraviesa la pared', () => {
  const game = createGame(makeLevel({ paredes: [rect(200, 300, 200, 20)] }));
  const { crashes } = drive(game, FORWARD, 3);
  assert.equal(crashes, 1);
  assert.equal(game.crashes, 1);
  assert.equal(game.penalty, PENALTY.crash);
  assert.deepEqual(obstaclesHit(game.level, game.car), []);
});

test('separarse y volver a chocar cuenta otra vez', () => {
  const game = createGame(makeLevel({ paredes: [rect(200, 300, 200, 20)] }));
  drive(game, FORWARD, 3);
  drive(game, { steer: 0, speed: -1 }, 1);
  drive(game, FORWARD, 3);
  assert.equal(game.crashes, 2);
});

test('choca con el borde y con otros coches', () => {
  const border = createGame(makeLevel({ inicio: { x: 300, y: 60, dir: 0 } }));
  assert.equal(drive(border, FORWARD, 2).crashes, 1);
  const car = createGame(makeLevel({ coches: [{ x: 300, y: 280, dir: 90 }] }));
  assert.equal(drive(car, FORWARD, 2).crashes, 1);
});

test('un cono cae una vez, penaliza y no frena', () => {
  const game = createGame(makeLevel({ conos: [[300, 320], [500, 320]] }));
  assert.equal(drive(game, FORWARD, 2).cones, 1);
  assert.deepEqual([...game.fallenCones], [0]);
  assert.equal(game.penalty, PENALTY.cone);
  assert.equal(game.car.speed, 135);
});

test('gana al quedarse quieto en la plaza, y la espera no cuenta', () => {
  const inicio = { x: 300, y: 400, dir: 0 };
  const game = createGame(makeLevel({ inicio, meta: { ...inicio, ancho: 60, largo: 104 } }));
  drive(game, STILL, 0.5);
  assert.ok(!game.won);
  drive(game, STILL, 0.2);
  assert.ok(game.won);

  const moving = createGame(makeLevel({ inicio, meta: { ...inicio, ancho: 60, largo: 200 } }));
  drive(moving, FORWARD, 0.3);
  drive(moving, STILL, 2);
  assert.ok(moving.won);
  assert.ok(Math.abs(scoreGame(moving).driving - (moving.time - moving.parkedTime)) < 1e-9);
  assert.ok(scoreGame(moving).driving < 0.6);
});

test('una partida ganada ya no avanza', () => {
  const inicio = { x: 300, y: 400, dir: 0 };
  const game = createGame(makeLevel({ inicio, meta: { ...inicio, ancho: 60, largo: 104 } }));
  drive(game, STILL, 1);
  const before = structuredClone(game);
  drive(game, FORWARD, 1);
  assert.deepEqual(game, before);
});

test('la plaza admite los dos sentidos salvo con unSentido', () => {
  const inicio = { x: 300, y: 400, dir: 180 };
  const meta = { x: 300, y: 400, dir: 0, ancho: 60, largo: 104 };
  assert.ok(isParked(createGame(makeLevel({ inicio, meta }))));
  assert.ok(!isParked(createGame(makeLevel({ inicio, meta: { ...meta, unSentido: true } }))));
});

test('no está aparcado si sobresale o está torcido', () => {
  const meta = { x: 300, y: 400, dir: 0, ancho: 60, largo: 104 };
  const at = (x, dir, size = {}) =>
    isParked(createGame(makeLevel({ inicio: { x, y: 400, dir }, meta: { ...meta, ...size } })));
  assert.ok(at(305, 0));
  assert.ok(!at(315, 0));
  assert.ok(!at(300, 35, { ancho: 200, largo: 200 }));
});

test('si el coche está entero dentro de la plaza, cuenta aunque esté algo torcido', () => {
  const isParkedAt = (dir, extra) => {
    const meta = { x: 300, y: 400, dir: 0, ancho: 60, largo: 104, ...extra };
    return isParked(createGame(makeLevel({ inicio: { x: 300, y: 400, dir }, meta })));
  };
  for (const dir of [-19, -10, 10, 19, 170, 199]) assert.ok(isParkedAt(dir), `a ${dir}°`);
  for (const dir of [-22, 22]) assert.ok(!isParkedAt(dir), `a ${dir}° sobresale`);
  assert.ok(isParkedAt(15, { unSentido: true }));
  assert.ok(!isParkedAt(195, { unSentido: true }));
});

test('cada tipo de vehículo choca con su propio tamaño', () => {
  // El coche del jugador, mirando hacia arriba, llega hasta 40 por delante de su centro
  const hits = (tipo, distance) => {
    const other = { x: 300, y: 400 - distance, dir: 0, ...(tipo && { tipo }) };
    const level = makeLevel({ coches: [other] });
    return obstaclesHit(level, placeCar(level.inicio)).length > 0;
  };
  for (const [tipo, length] of [[undefined, 80], ['furgoneta', 112], ['camion', 180]]) {
    const touching = 40 + length / 2;
    assert.ok(hits(tipo, touching - 1), tipo);
    assert.ok(!hits(tipo, touching + 1), tipo);
  }
});
