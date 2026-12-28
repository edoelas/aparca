/* Cada nivel incluido se puede superar sin choques ni conos: se conduce entero con la física real,
   siguiendo las soluciones que encuentra "npm run solve". */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { HIDDEN_LEVELS, LEVELS } from '../../src/game/levels.js';
import { followSolution } from './driver.js';

const file = new URL('../fixtures/solutions.json', import.meta.url);
const solutions = JSON.parse(await readFile(file, 'utf8'));

for (const level of [...LEVELS, ...HIDDEN_LEVELS]) {
  test(`"${level.nombre}" tiene solución`, () => {
    const solution = solutions[level.nombre];
    assert.ok(solution, 'falta la solución: ejecuta "npm run solve"');
    const game = followSolution(level, solution);
    assert.deepEqual([game.won, game.crashes, game.fallenCones.size], [true, 0, 0]);
  });
}
