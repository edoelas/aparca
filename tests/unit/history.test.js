import assert from 'node:assert/strict';
import { test } from 'node:test';
import { History } from '../../src/editor/history.js';

test('deshace y rehace en orden', () => {
  const history = new History(1);
  history.record(2);
  history.record(3);
  assert.equal(history.undo(), 2);
  assert.equal(history.undo(), 1);
  assert.equal(history.undo(), 1); // ya no hay más
  assert.ok(!history.canUndo);
  assert.equal(history.redo(), 2);
  assert.equal(history.redo(), 3);
  assert.ok(!history.canRedo);
});

test('un cambio nuevo descarta lo que se podía rehacer', () => {
  const history = new History(1);
  history.record(2);
  history.undo();
  history.record(5);
  assert.ok(!history.canRedo);
  assert.equal(history.undo(), 1);
});

test('agrupa los cambios seguidos con la misma clave', () => {
  const history = new History('');
  history.record('a', 'nombre');
  history.record('ab', 'nombre');
  history.record('x');
  assert.equal(history.undo(), 'ab');
  assert.equal(history.undo(), '');
});

test('ignora los cambios que dejan todo igual', () => {
  const history = new History({ a: 1 });
  assert.equal(history.record({ a: 1 }), false);
  assert.ok(!history.canUndo);
});
