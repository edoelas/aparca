import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findProblem } from '../../src/editor/level-check.js';
import { blankLevel } from '../../src/editor/level-editor.js';
import { HIDDEN_LEVELS, LEVELS } from '../../src/game/levels.js';
import { makeLevel } from './helpers.js';

const inicio = { x: 300, y: 400, dir: 0 };
const meta = { x: 60, y: 80, dir: 0, ancho: 60, largo: 104 };

test('los niveles incluidos y el nivel vacío no tienen avisos', () => {
  for (const level of [...LEVELS, ...HIDDEN_LEVELS, blankLevel()]) assert.equal(findProblem(level), null);
});

test('avisa de la salida bloqueada, la plaza ocupada y el nivel ya resuelto', () => {
  const key = (changes) => findProblem(makeLevel(changes)).key;
  assert.equal(key({ coches: [inicio] }), 'warnStart');
  assert.equal(key({ coches: [{ x: 60, y: 80, dir: 90 }] }), 'warnGoal');
  assert.equal(key({ inicio, meta: { ...meta, ...inicio } }), 'warnSolved');
});
