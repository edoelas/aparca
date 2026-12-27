/* Repeticiones: grabar una partida, compartirla y volver a verla igual. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { addReplay, decodeReplay, encodeLevel, splitLink } from '../../src/game/level-link.js';
import { LEVELS } from '../../src/game/levels.js';
import { canShare, packReplay, quantize, recordStep, unpackReplay } from '../../src/game/replay.js';
import { scoreGame } from '../../src/game/score.js';
import { createGame, stepGame } from '../../src/game/simulation.js';
import { playRoute } from '../../scripts/racer.js';

const routes = JSON.parse(await readFile(new URL('../../scripts/best-routes.json', import.meta.url), 'utf8'));
const levelNamed = (name) => LEVELS.find(({ nombre }) => nombre === name);

function watch(level, samples) {
  const game = createGame(level);
  for (const input of samples) stepGame(game, input, 1 / 120);
  return game;
}

test('la repetición da la misma partida tras pasar por el enlace', async () => {
  // Con uno y con varios coches
  for (const name of ['Primeras maniobras', 'Dos de una vez']) {
    const level = levelNamed(name);
    const samples = [];
    const original = playRoute(level, routes[name], (input, game) => recordStep(samples, input, game));
    const { total } = scoreGame(original);
    assert.ok(original.won);

    const link = await addReplay(await encodeLevel(JSON.stringify(level)), { samples, total });
    const { code, challenge, replay } = splitLink(link);
    assert.equal(code, link.split('.')[0]);
    assert.equal(challenge, null); // no es un reto
    const decoded = await decodeReplay(replay);
    assert.equal(decoded.total, total);
    const game = watch(level, decoded.samples);
    assert.deepEqual([game.won, scoreGame(game)], [true, scoreGame(original)]);
    assert.deepEqual(game.car, original.car);
  }
});

test('repite también los choques y los conos caídos', () => {
  const level = levelNamed('Campo de conos');
  const original = createGame(level);
  const samples = [];
  for (let i = 0; i < 1500; i++) {
    const input = quantize({ steer: Math.sin(i / 90), speed: i % 700 < 500 ? 0.83 : -0.61 });
    recordStep(samples, input, original);
    stepGame(original, input, 1 / 120);
  }
  assert.ok(original.crashes && original.fallenCones.size);
  const game = watch(level, unpackReplay(packReplay({ samples, total: 1 })).samples);
  assert.deepEqual([game.car, game.crashes, game.fallenCones], [original.car, original.crashes, original.fallenCones]);
});

test('antes de arrancar solo se graba el volante, y no lo que se haya esperado', () => {
  const samples = [];
  const game = { started: false, car: { steer: 0 } };
  for (let i = 0; i < 5000; i++) recordStep(samples, { steer: 0, speed: 0 }, game);
  assert.equal(samples.length, 1);
  for (let i = 0; i < 5000; i++) recordStep(samples, { steer: 1, speed: 0 }, game);
  assert.equal(samples.length, 240);
});

test('una partida demasiado larga no se comparte', () => {
  const samples = [];
  assert.ok(!canShare(samples));
  const game = { started: true, car: { steer: 0 } };
  recordStep(samples, { steer: 0, speed: 1 }, game);
  assert.ok(canShare(samples));
  for (let i = 0; i < 30_000; i++) recordStep(samples, { steer: 0, speed: 1 }, game);
  assert.ok(!canShare(samples));
});

test('rechaza repeticiones dañadas', async () => {
  const bad = [null, {}, [], [10], [10, 5, 0], [10, 1.5, 0, 0], [10, 0, 1, 1], [10, 5, 100, 0], [10, 1e9, 0, 0], [-1, 5, 0, 0]];
  for (const numbers of bad) assert.throws(() => unpackReplay(numbers), { key: 'errReplay' }, JSON.stringify(numbers));
  await assert.rejects(decodeReplay('abc'), { key: 'errReplay' });
  assert.equal(splitLink('n1-abc.v').replay, null);
});
