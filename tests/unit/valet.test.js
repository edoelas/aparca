/* Aparcacoches: niveles con varias plazas, en las que se aparcan varios coches seguidos. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findProblem } from '../../src/editor/level-check.js';
import { LevelEditor } from '../../src/editor/level-editor.js';
import { carCenter } from '../../src/game/car.js';
import { layoutKey } from '../../src/game/ghost.js';
import { MAX_GOALS } from '../../src/game/goals.js';
import { LevelError, formatLevel, normalizeLevel, parseLevel } from '../../src/game/level.js';
import { scoreGame } from '../../src/game/score.js';
import { createGame, obstaclesHit, startIsBlocked, stepGame } from '../../src/game/simulation.js';
import { makeLevel } from './helpers.js';

const DT = 1 / 120;
const spot = (x, y) => ({ x, y, dir: 0, ancho: 60, largo: 120 });
// Dos plazas en fila delante de la salida: a la primera se llega avanzando un poco
const makeValet = (changes) =>
  makeLevel({ inicio: { x: 300, y: 500, dir: 0 }, meta: spot(300, 150), plazas: [spot(300, 350)], ...changes });

/** Avanza recto hasta pasar de una altura y frena. Devuelve lo que ha pasado en cada paso. */
function driveUpTo(game, y) {
  const car = game.car;
  const steps = [];
  for (let i = 0; i < 1200; i++) {
    const moving = game.car.angle === car.angle && carCenter(game.car).y > y && !steps.some((s) => s.parked);
    steps.push(stepGame(game, { steer: 0, speed: moving ? 0.6 : 0 }, DT));
  }
  return steps;
}

test('al aparcar sale otro coche, y el anterior se queda estorbando', () => {
  const level = makeValet();
  const game = createGame(level);
  const [parked, ...others] = driveUpTo(game, 355).filter((step) => step.parked);
  assert.equal(parked.parked, level.plazas[0]); // el orden lo elige quien juega
  assert.deepEqual([parked.won, others.length, game.won], [false, 0, false]);
  assert.deepEqual([...game.taken], [1]);

  const center = carCenter(game.car);
  assert.deepEqual([Math.round(center.x), Math.round(center.y), game.car.speed], [300, 500, 0]);
  assert.equal(game.scene.coches.length, 1);
  assert.equal(level.coches.length, 0); // el nivel no cambia: al repetir está vacío

  driveUpTo(game, 150);
  assert.ok(game.crashes > 0);
  assert.equal(game.won, false);
});

test('se gana al ocupar todas las plazas, sin contar las esperas', () => {
  const level = makeValet();
  const game = createGame(level);
  driveUpTo(game, 155);
  assert.equal(game.won, false);
  const steps = driveUpTo(game, 355);
  assert.equal(steps.filter((step) => step.won && step.parked).length, 1);
  assert.deepEqual([game.won, game.crashes, game.taken.size], [true, 0, 2]);
  assert.ok(game.waited > 0.5);
  assert.ok(Math.abs(scoreGame(game).driving - (game.time - game.waited - game.parkedTime)) < 1e-9);
});

test('una plaza ocupada ya no cuenta como libre', () => {
  const game = createGame(makeValet());
  game.taken.add(1);
  const steps = driveUpTo(game, 355);
  assert.ok(steps.every((step) => !step.parked));
});

test('"plazas" es opcional, se valida y no aparece si está vacía', () => {
  const level = makeValet();
  assert.deepEqual(parseLevel(formatLevel(level)), level);
  assert.ok(!('plazas' in makeLevel({ plazas: [] })));
  const isRejected = (plazas) =>
    assert.throws(() => normalizeLevel({ ...level, plazas }), (e) => e instanceof LevelError && e.key === 'errGoals');
  isRejected('x');
  isRejected([{ x: 1, y: 2, dir: 0 }]);
  isRejected(Array(MAX_GOALS).fill(spot(1, 2)));
});

test('la huella del fantasma cambia con las plazas y es la de siempre si no hay', () => {
  assert.notEqual(layoutKey(makeValet()), layoutKey(makeValet({ plazas: [spot(300, 340)] })));
  assert.equal(layoutKey(makeLevel()), layoutKey(makeLevel({ plazas: [] })));
});

test('una plaza sobre la salida o sobre otra se avisa', () => {
  const onStart = makeValet({ plazas: [spot(300, 450)] });
  assert.ok(startIsBlocked(onStart));
  assert.equal(obstaclesHit(onStart, createGame(onStart).car).length, 0);
  assert.equal(findProblem(onStart).key, 'warnStartGoal');
  assert.equal(findProblem(makeValet({ plazas: [spot(300, 180)] })).key, 'warnGoal');
  assert.equal(findProblem(makeValet()), null);
});

test('en el editor se añaden, se editan y se borran plazas', () => {
  const editor = new LevelEditor();
  const before = formatLevel(editor.level);
  editor.add('plazas');
  assert.equal(editor.level.plazas.length, 1);
  assert.equal(findProblem(editor.level), null); // cae en un hueco libre
  const { x, y } = editor.selectedPose;

  editor.toggleOneWay();
  editor.rotate(90);
  assert.deepEqual([editor.level.plazas[0].unSentido, editor.level.plazas[0].dir], [true, 90]);
  assert.ok(!editor.level.meta.unSentido);
  assert.deepEqual(editor.handles.map(({ kind }) => kind), ['rotate', 'resize']);

  editor.deselect();
  editor.press([x, y]);
  editor.release();
  assert.deepEqual(editor.selection, { type: 'plazas', index: 0 });
  editor.resize(200, 300);
  assert.ok(editor.level.plazas[0].x <= 200);
  editor.undo();

  editor.press([x, y]);
  editor.release();
  editor.remove();
  assert.equal(formatLevel(editor.level), before);
  for (let i = 0; i < MAX_GOALS + 3; i++) editor.add('plazas');
  assert.equal(editor.level.plazas.length, MAX_GOALS - 1);
  assert.doesNotThrow(() => parseLevel(formatLevel(editor.level)));
});
