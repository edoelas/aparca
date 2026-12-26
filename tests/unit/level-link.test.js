import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatLevel, parseLevel } from '../../src/game/level.js';
import { decodeLevel, encodeLevel, isLevelCode } from '../../src/game/level-link.js';
import { LEVELS } from '../../src/game/levels.js';

test('codificar y descodificar devuelve el mismo nivel', async () => {
  for (const level of LEVELS) {
    const code = await encodeLevel(formatLevel({ ...level, nombre: 'Añil ☀' }));
    assert.match(code, /^n1-[0-9A-Za-z]+$/);
    assert.deepEqual(parseLevel(await decodeLevel(code)), { ...level, nombre: 'Añil ☀' });
  }
});

test('un enlace ya compartido se sigue leyendo', async () => {
  // Generado con la primera versión publicada del juego. Si falla, se rompen los enlaces existentes.
  const level = parseLevel(await decodeLevel('n1-466Q2eQe8kRch6kI2m8igLimXzCIll276si0I7Lu0phZItdHlVTue9YpAWxJuchOJKaAO9CqcZxOeQKrbQnITBIL08dQ9ZZkPzBViBzlzPE3bNKWpDb6y3xDwqNsau1pd4GgF3CXfQIStOj68ZTsvIZ2S5OdGErongIKGuLIL2O2smpEHgFcWAP6sGCkBmvHAvYbVVADyzjEQOwrfGnVyBBz5fItOxojQrcw58Yq6sOU05GLUNM7EyJtzdeFJfQc4C0RuUoHM8RemQcbAYXlWYxSJnyUJyM7KfYcUi3d9txiz7fBHXCeyEEo4Q79BMDEF5pBFVrWVuSw1opO57gssh'));
  assert.deepEqual(level, LEVELS.find(({ nombre }) => nombre === 'Maniobras'));
});

test('rechaza códigos dañados', async () => {
  assert.ok(!isLevelCode('otra-cosa'));
  await assert.rejects(decodeLevel('n1-'), { key: 'errLinkBroken' });
  await assert.rejects(decodeLevel('n1-abc$'), { key: 'errLinkBroken' });
  await assert.rejects(decodeLevel('n1-abc'));
});
