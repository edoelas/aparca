import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { LevelEditor, blankLevel } from '../../src/editor/level-editor.js';
import { bounds, rect } from '../../src/game/geometry.js';
import { normalizeLevel } from '../../src/game/level.js';

let editor;
beforeEach(() => (editor = new LevelEditor(blankLevel())));

const select = (point) => {
  editor.press(point);
  editor.release();
};
const handle = (kind) => editor.handles.find((h) => h.kind === kind);

/** Arrastra un tirador una distancia. */
function pull(kind, dx, dy) {
  const [x, y] = handle(kind).point;
  editor.press([x, y]);
  editor.drag([x + dx, y + dy]);
  editor.release();
}

test('cada elemento tiene los tiradores que le corresponden', () => {
  const kinds = () => editor.handles.map((h) => h.kind);
  assert.deepEqual(kinds(), []);
  select([160, 400]);
  assert.deepEqual(kinds(), ['rotate']);
  select([160, 80]);
  assert.deepEqual(kinds(), ['rotate', 'resize']);
  editor.add('conos');
  assert.deepEqual(kinds(), []);
  editor.add('paredes');
  assert.deepEqual(kinds(), ['resize']);
});

test('girar sigue al dedo en pasos de 15 grados', () => {
  select([160, 400]);
  const { x, y } = editor.level.inicio;
  editor.press(handle('rotate').point);
  editor.drag([x + 100, y + 3]);
  assert.equal(editor.level.inicio.dir, 90);
  editor.drag([x - 100, y - 100]);
  assert.equal(editor.level.inicio.dir, 315);
  editor.release();
  assert.deepEqual([editor.level.inicio.x, editor.level.inicio.y], [x, y]);
  editor.undo();
  assert.equal(editor.level.inicio.dir, 0);
});

test('el tirador de giro pasa al otro lado si no cabe, y gira igual', () => {
  select([160, 400]);
  editor.nudge(0, -80); // ahora toca el borde superior
  assert.equal(handle('rotate').side, 180);
  const { x, y } = editor.level.inicio;
  editor.press(handle('rotate').point);
  editor.drag([x + 100, y]); // la trasera a la derecha: el morro, a la izquierda
  assert.equal(editor.level.inicio.dir, 270);
});

test('estira una pared sin mover la esquina contraria', () => {
  editor.add('paredes');
  const before = bounds(editor.level.paredes[0]);
  pull('resize', 30, 40);
  const after = bounds(editor.level.paredes[0]);
  assert.deepEqual(after, { ...before, w: before.w + 30, h: before.h + 40 });
});

test('una pared no se da la vuelta ni sale del nivel', () => {
  editor.add('paredes');
  pull('resize', -9999, -9999);
  let wall = bounds(editor.level.paredes[0]);
  assert.deepEqual([wall.w, wall.h], [10, 10]);
  pull('resize', 9999, 9999);
  wall = bounds(editor.level.paredes[0]);
  assert.deepEqual([wall.x + wall.w, wall.y + wall.h], [320, 480]);
});

test('una pared pegada a la esquina se estira desde otro lado', () => {
  editor.level.paredes.push(rect(280, 440, 40, 40));
  select([300, 460]);
  assert.deepEqual(handle('resize').side, [-1, -1]);
  pull('resize', -20, -10);
  assert.deepEqual(editor.level.paredes[0], rect(260, 430, 60, 50));
});

test('la meta crece desde el centro y siempre cabe un coche', () => {
  select([160, 80]);
  pull('resize', 10, 0);
  assert.deepEqual([editor.level.meta.x, editor.level.meta.ancho], [160, 80]);
  pull('resize', -500, 500); // hacia dentro: el tirador está arriba a la derecha
  assert.deepEqual([editor.level.meta.ancho, editor.level.meta.largo], [50, 90]);
  normalizeLevel(editor.level); // sigue siendo un nivel válido
});

test('los tiradores se adaptan a la escala de la pantalla', () => {
  select([160, 400]);
  const near = handle('rotate').point[1];
  editor.unit = 2;
  assert.ok(handle('rotate').point[1] < near);
});
