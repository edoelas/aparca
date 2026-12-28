/* Niveles con varias plazas "enOrden": se ocupan por turnos y pueden repetir sitio. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findProblem } from '../../src/editor/level-check.js';
import { LevelEditor } from '../../src/editor/level-editor.js';
import { layoutKey } from '../../src/game/ghost.js';
import { goalsOverlap, occupiedAt, visibleAt } from '../../src/game/goals.js';
import { formatLevel, parseLevel } from '../../src/game/level.js';
import { placeCar } from '../../src/game/car.js';
import { createGame, isParked, startIsBlocked, stepGame } from '../../src/game/simulation.js';
import { makeLevel } from './helpers.js';

const spot = (x, y, dir = 0, extra = {}) => ({ x, y, dir, ancho: 60, largo: 104, ...extra });
const makeTurns = (meta, ...plazas) => makeLevel({ inicio: { x: 300, y: 500, dir: 0 }, meta, plazas, enOrden: true });

/** Deja el coche en esa posición hasta que cuente, si es que cuenta. Devuelve ese paso, o undefined. */
function parkAt(game, pose) {
  game.car = placeCar(pose);
  for (let i = 0; i < 100; i++) {
    const step = stepGame(game, { steer: 0, speed: 0 }, 1 / 120);
    if (step.parked) return step;
  }
}

test('en orden solo cuenta la plaza del turno', () => {
  const [a, b] = [spot(100, 150), spot(300, 150)];
  const game = createGame(makeTurns(a, b));
  assert.equal(parkAt(game, b), undefined);
  assert.ok(parkAt(game, a));
  assert.ok(parkAt(game, b).won);
  const free = createGame({ ...makeTurns(a, b), enOrden: undefined });
  assert.ok(parkAt(free, b)); // sin orden, vale cualquiera
});

test('al repetir un sitio, el coche que estaba se marcha cuando le toca al siguiente', () => {
  const [a, b, again] = [spot(100, 150), spot(300, 150), spot(100, 150, 180)];
  const game = createGame(makeTurns(a, b, again));
  assert.deepEqual(parkAt(game, a).gone, []);
  assert.equal(game.scene.coches.length, 1); // durante el turno 2 sigue estorbando
  const { gone } = parkAt(game, b);
  assert.deepEqual(gone.map(({ x, y }) => [Math.round(x), Math.round(y)]), [[100, 150]]);
  assert.deepEqual(game.scene.coches.map(({ x }) => Math.round(x)), [300]);
  assert.ok(parkAt(game, again).won);
  assert.equal(game.crashes, 0);
});

test('cada turno respeta su propio sentido, también en el mismo sitio', () => {
  const up = spot(100, 150, 0, { unSentido: true });
  const down = { ...up, dir: 180 };
  const game = createGame(makeTurns(up, down));
  game.car = placeCar(down);
  assert.ok(!isParked(game));
  assert.ok(parkAt(game, up));
  game.car = placeCar(up);
  assert.ok(!isParked(game));
  assert.ok(parkAt(game, down).won);
});

test('qué plazas siguen ocupadas en cada turno', () => {
  const goals = [spot(100, 150), spot(300, 150), spot(110, 150, 90), spot(160, 400)];
  assert.deepEqual([0, 1, 2, 3].map((turn) => occupiedAt(goals, turn)), [[], [0], [1], [1, 2]]);
  assert.ok(!goalsOverlap(spot(100, 150), spot(160, 150)), 'pegadas no se pisan');
});

test('de las plazas que comparten sitio solo se muestra la siguiente', () => {
  const goals = [spot(100, 150), spot(300, 150), spot(100, 150, 180), spot(100, 150), spot(300, 150)];
  assert.deepEqual([0, 1, 2, 3, 4].map((turn) => visibleAt(goals, turn)), [[0, 1], [1, 2], [2, 4], [3, 4], [4]]);
  assert.deepEqual(visibleAt(goals, 0, 3), [3, 1]); // en el editor, la elegida
});

test('"enOrden" es opcional, se conserva y no aparece sin varias plazas', () => {
  const level = makeTurns(spot(100, 150), spot(300, 150));
  assert.deepEqual(parseLevel(formatLevel(level)), level);
  assert.ok(level.enOrden);
  assert.ok(!('enOrden' in makeLevel({ enOrden: true })));
  assert.ok(!('enOrden' in makeLevel({ plazas: [spot(1, 1)] })));
  assert.notEqual(layoutKey(level), layoutKey({ ...level, enOrden: undefined }));
});

test('repetir sitio solo se avisa si no hay orden', () => {
  const level = makeTurns(spot(100, 150), spot(300, 150), spot(100, 150, 180));
  assert.equal(findProblem(level), null);
  assert.ok(!startIsBlocked(level));
  assert.equal(findProblem({ ...level, enOrden: undefined }).key, 'warnGoal');
});

test('en el editor se ordenan las plazas y se alcanzan las que comparten sitio', () => {
  const editor = new LevelEditor(makeTurns(spot(100, 150), spot(300, 150), spot(100, 150, 180)));
  const tap = (point) => {
    editor.press(point);
    editor.release();
  };
  tap([300, 150]);
  assert.equal(editor.turn, 2);
  editor.moveTurn(-1);
  assert.deepEqual([editor.turn, editor.level.meta.x, editor.level.plazas[0].x], [1, 300, 100]);
  editor.moveTurn(-1); // ya es la primera
  assert.equal(editor.turn, 1);
  editor.undo();

  tap([100, 150]);
  const first = editor.turn;
  tap([100, 150]);
  assert.deepEqual([first, editor.turn].sort(), [1, 3]);
  // Al arrastrar se mueve la elegida, no la de encima
  const { turn } = editor;
  editor.press([100, 150]);
  editor.drag([100, 250]);
  editor.release();
  assert.equal(editor.turn, turn);
  assert.equal(editor.selectedPose.y, 250);

  editor.toggleOrder();
  assert.deepEqual([editor.level.enOrden, editor.turn], [undefined, null]);
});
