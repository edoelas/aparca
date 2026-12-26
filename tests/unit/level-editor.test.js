import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { pickElement } from '../../src/editor/elements.js';
import { LevelEditor, blankLevel } from '../../src/editor/level-editor.js';
import { bounds, isInside, rect } from '../../src/game/geometry.js';
import { obstaclesHit, startIsBlocked } from '../../src/game/simulation.js';
import { placeCar } from '../../src/game/car.js';

let editor;
let changes;
beforeEach(() => {
  changes = 0;
  editor = new LevelEditor(blankLevel(), () => changes++);
});

function dragFrom(from, to) {
  editor.press(from);
  editor.drag(to);
  editor.release();
}

test('lo que se añade queda seleccionado y no pisa nada', () => {
  for (const type of ['coches', 'coches', 'conos', 'paredes', 'coches', 'conos']) editor.add(type);
  assert.deepEqual(editor.selection, { type: 'conos', index: 1 });
  assert.equal(changes, 6);
  assert.ok(!startIsBlocked(editor.level));
  editor.level.coches.forEach((car, i) => {
    const others = { ...editor.level, coches: editor.level.coches.toSpliced(i, 1) };
    assert.deepEqual(obstaclesHit(others, placeCar(car)), []);
  });
});

test('se puede seguir añadiendo aunque no quede sitio', () => {
  editor.resize(120, 120);
  editor.add('coches');
  assert.equal(editor.level.coches.length, 1);
  assert.ok(isInside([editor.level.coches[0].x, editor.level.coches[0].y], editor.level.limites));
});

test('duplicar pone la copia al lado, con la misma orientación', () => {
  editor.add('coches');
  const [first] = editor.level.coches;
  editor.duplicate();
  assert.deepEqual(editor.level.coches[1], { ...first, x: first.x + 60 });
  assert.equal(editor.selection.index, 1);
});

test('la salida y la meta no se duplican ni se borran', () => {
  for (const point of [[160, 400], [160, 80]]) {
    editor.press(point);
    editor.release();
    editor.remove();
    editor.duplicate();
  }
  assert.equal(changes, 0);
  assert.ok(editor.level.inicio && editor.level.meta);
});

test('arrastrar mueve ajustando a la cuadrícula, y es un solo paso de deshacer', () => {
  editor.press([160, 400]);
  for (let x = 160; x <= 203; x++) editor.drag([x, 391]);
  editor.release();
  assert.deepEqual([editor.level.inicio.x, editor.level.inicio.y], [205, 390]);
  editor.undo();
  assert.equal(editor.level.inicio.x, 160);
  assert.ok(!editor.canUndo);
});

test('un toque con algo de temblor selecciona sin mover', () => {
  dragFrom([160, 400], [163, 401]);
  assert.equal(editor.selection.type, 'inicio');
  assert.equal(changes, 0);
});

test('tocar el suelo quita la selección', () => {
  editor.press([160, 400]);
  editor.release();
  editor.press([10, 10]);
  assert.equal(editor.selection, null);
});

test('nada se puede sacar del nivel', () => {
  dragFrom([160, 400], [9999, -9999]);
  assert.deepEqual([editor.level.inicio.x, editor.level.inicio.y], [320, 0]);
  editor.add('paredes');
  const { x, y, w, h } = bounds(editor.level.paredes[0]);
  dragFrom([x + w / 2, y + h / 2], [-9999, 9999]);
  assert.deepEqual(bounds(editor.level.paredes[0]), { x: 0, y: 480 - h, w, h });
});

test('las flechas mueven un paso y se deshacen juntas', () => {
  editor.press([160, 400]);
  editor.release();
  editor.nudge(1, 0);
  editor.nudge(1, 0);
  assert.equal(editor.level.inicio.x, 170);
  editor.undo();
  assert.equal(editor.level.inicio.x, 160);
});

test('borra y se puede recuperar', () => {
  editor.add('conos');
  editor.remove();
  assert.deepEqual(editor.level.conos, []);
  editor.undo();
  assert.equal(editor.level.conos.length, 1);
});

test('gira solo lo que tiene orientación', () => {
  editor.add('coches');
  editor.rotate(-15);
  assert.equal(editor.level.coches[0].dir, 345);
  editor.add('conos');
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

test('al encoger el nivel, los elementos se quedan dentro', () => {
  editor.add('conos');
  editor.resize(120, 200);
  assert.deepEqual([editor.level.inicio.x, editor.level.inicio.y], [120, 200]);
  assert.deepEqual(editor.level.conos, [[120, 200]]);
});

test('ordena los tiempos de las medallas', () => {
  editor.setTimes(['40', '', '20']);
  assert.deepEqual(editor.level.tiempos, { oro: 1, plata: 20, bronce: 40 });
});

test('se elige el tipo de vehículo, se duplica con él y se puede deshacer', () => {
  editor.setVehicle('camion'); // sin nada seleccionado, no hace nada
  editor.add('coches');
  assert.equal(editor.vehicle, 'coche');
  editor.setVehicle('camion');
  assert.equal(editor.level.coches[0].tipo, 'camion');
  editor.duplicate();
  assert.equal(editor.vehicle, 'camion');
  editor.setVehicle('coche');
  assert.ok(!('tipo' in editor.level.coches[1]));
  editor.undo();
  assert.equal(editor.level.coches[1].tipo, 'camion');
});

test('se elige la ciudad y se puede deshacer', () => {
  assert.equal(editor.city, 'valencia');
  editor.setCity('barcelona');
  assert.equal(editor.level.ciudad, 'barcelona');
  editor.setCity('valencia');
  assert.ok(!('ciudad' in editor.level));
  editor.undo();
  assert.equal(editor.city, 'barcelona');
});
