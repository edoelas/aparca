import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isInside, rect } from '../../src/game/geometry.js';
import { createGame, stepGame } from '../../src/game/simulation.js';
import { Effects } from '../../src/ui/effects.js';
import { makeLevel } from './helpers.js';

const DT = 1 / 60;

/** Avanza en línea recta unos segundos y luego deja que todo se pare. */
function crashInto(level, options) {
  const game = createGame(level);
  const effects = new Effects({ random: () => 0.7, ...options });
  for (let i = 0; i < 420; i++) {
    stepGame(game, { steer: 0, speed: i < 90 ? 1 : 0 }, DT);
    effects.update(game, DT);
  }
  return { game, effects };
}

test('un cono golpeado sale rodando hacia delante y se para', () => {
  const { effects } = crashInto(makeLevel({ conos: [[305, 330], [500, 500]] }));
  assert.deepEqual([...effects.cones.keys()], [0]);
  const cone = effects.cones.get(0);
  assert.ok(cone.y < 300, `y = ${cone.y}`);
  assert.deepEqual([cone.vx, cone.vy], [0, 0]);
});

test('los conos no atraviesan paredes, coches ni los límites', () => {
  const wall = rect(200, 270, 200, 20);
  const { effects } = crashInto(makeLevel({ conos: [[305, 330]], paredes: [wall] }));
  const cone = effects.cones.get(0);
  assert.ok(cone.y > 290, `y = ${cone.y}`);

  const edge = makeLevel({ inicio: { x: 300, y: 90, dir: 0 }, conos: [[285, 25]] });
  const { x, y } = crashInto(edge).effects.cones.get(0);
  assert.ok(isInside([x, y], edge.limites));
});

test('los efectos no cambian la partida', () => {
  const level = makeLevel({ conos: [[305, 330]] });
  const withEffects = crashInto(level).game;
  const plain = createGame(level);
  for (let i = 0; i < 420; i++) stepGame(plain, { steer: 0, speed: i < 90 ? 1 : 0 }, DT);
  assert.deepEqual(withEffects, plain);
});

test('sin movimiento, el cono cae en su sitio', () => {
  const { effects } = crashInto(makeLevel({ conos: [[305, 330]] }), { isStill: true });
  const { x, y } = effects.cones.get(0);
  assert.deepEqual([x, y], [305, 330]);
});

test('reset deja todo como al empezar', () => {
  const { effects } = crashInto(makeLevel({ conos: [[305, 330]] }));
  effects.reset();
  assert.equal(effects.cones.size, 0);
});
