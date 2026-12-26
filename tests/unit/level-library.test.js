import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { LevelLibrary } from '../../src/game/level-library.js';
import { makeLevel } from './helpers.js';

let text;
let library;
beforeEach(() => {
  text = null;
  library = new LevelLibrary(() => text, (value) => (text = value));
});

test('guarda, actualiza y borra, con el más nuevo primero', () => {
  const a = library.save(null, makeLevel({ nombre: 'A' }));
  const b = library.save(null, makeLevel({ nombre: 'B' }));
  assert.equal(library.save(a, makeLevel({ nombre: 'A2' })), a);
  assert.deepEqual(library.list().map((e) => e.level.nombre), ['B', 'A2']);
  library.remove(b);
  assert.deepEqual(library.list().map((e) => e.id), [a]);
  assert.equal(library.get(b), null);
});

test('add no repite un nivel idéntico', () => {
  const id = library.add(makeLevel({ nombre: 'A' }));
  assert.equal(library.add(makeLevel({ nombre: 'A' })), id);
  assert.notEqual(library.add(makeLevel({ nombre: 'B' })), id);
  assert.equal(library.list().length, 2);
});

test('conserva el mejor tiempo hasta que el nivel cambia', () => {
  const id = library.save(null, makeLevel());
  library.recordTime(id, 20);
  library.recordTime(id, 25);
  library.save(id, makeLevel());
  assert.equal(library.get(id).best, 20);
  library.save(id, makeLevel({ conos: [[50, 50]] }));
  assert.equal(library.get(id).best, null);
});

test('soporta datos dañados sin perder los niveles buenos', () => {
  library.save(null, makeLevel({ nombre: 'Bueno' }));
  text = JSON.stringify([{ id: 9, nivel: { roto: true } }, ...JSON.parse(text)]);
  assert.deepEqual(library.list().map((e) => e.level.nombre), ['Bueno']);
  text = 'no es JSON';
  assert.deepEqual(library.list(), []);
});
