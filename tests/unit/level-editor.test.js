import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { LevelEditor, blankLevel, pickElement } from '../../src/editor/level-editor.js';
import { rect } from '../../src/game/geometry.js';

let editor;
let changes;
beforeEach(() => {
  changes = 0;
  editor = new LevelEditor(blankLevel(), () => changes++);
});

function gesture(tool, from, to = from) {
  editor.setTool(tool);
  editor.press(from);
  if (to !== from) editor.drag(to);
  editor.release();
}

test('coloca coches y conos ajustados a la cuadrícula', () => {
  gesture('car', [101, 203]);
  gesture('cone', [52, 48]);
  assert.deepEqual(editor.level.coches, [{ x: 100, y: 205, dir: 0 }]);
  assert.deepEqual(editor.level.conos, [[50, 50]]);
  assert.equal(changes, 2);
});

test('no deja salir los elementos del nivel', () => {
  gesture('cone', [-50, 9999]);
  assert.deepEqual(editor.level.conos, [[0, 480]]);
});

test('dibuja paredes en cualquier dirección e ignora las diminutas', () => {
  gesture('wall', [100, 200], [40, 150]);
  gesture('wall', [100, 100], [105, 200]);
  assert.deepEqual(editor.level.paredes, [rect(40, 150, 60, 50)]);
  assert.equal(editor.pendingWall, null);
});

test('mueve cada tipo de elemento', () => {
  gesture('wall', [20, 200], [60, 240]);
  gesture('cone', [250, 250]);
  gesture('move', [40, 220], [50, 240]);
  gesture('move', [250, 250], [260, 255]);
  gesture('move', [160, 400], [150, 390]);
  gesture('move', [160, 80], [170, 90]);
  assert.deepEqual(editor.level.paredes, [rect(30, 220, 40, 40)]);
  assert.deepEqual(editor.level.conos, [[260, 255]]);
  assert.equal(editor.level.inicio.x, 150);
  assert.equal(editor.level.meta.y, 90);
});

test('borra elementos, pero no la salida ni la meta', () => {
  gesture('cone', [50, 50]);
  gesture('erase', [50, 50]);
  gesture('erase', [160, 400]);
  gesture('erase', [160, 80]);
  assert.deepEqual(editor.level.conos, []);
  assert.ok(editor.level.inicio && editor.level.meta);
});

test('gira solo lo que tiene orientación', () => {
  gesture('car', [100, 200]);
  editor.rotate(-15);
  assert.equal(editor.level.coches[0].dir, 345);
  gesture('cone', [250, 250]);
  assert.equal(editor.selectedPose, null);
  editor.rotate(15); // no hace nada
});

test('pickElement elige lo que está encima', () => {
  const level = blankLevel();
  level.paredes.push(rect(100, 340, 120, 120));
  assert.deepEqual(pickElement(level, [160, 400]), { type: 'inicio' });
  level.conos.push([160, 400]);
  assert.deepEqual(pickElement(level, [160, 400]), { type: 'conos', index: 0 });
  assert.deepEqual(pickElement(level, [105, 345]), { type: 'paredes', index: 0 });
  assert.equal(pickElement(level, [10, 10]), null);
});

test('limita las medidas y conserva la actual si el valor no vale', () => {
  editor.resize('5000', '');
  assert.deepEqual(editor.level.limites, rect(0, 0, 1000, 480));
  editor.resize('10', '200');
  assert.deepEqual(editor.level.limites, rect(0, 0, 120, 200));
});

test('ordena los tiempos de las medallas', () => {
  editor.setTimes(['40', '', '20']);
  assert.deepEqual(editor.level.tiempos, { oro: 1, plata: 20, bronce: 40 });
});
