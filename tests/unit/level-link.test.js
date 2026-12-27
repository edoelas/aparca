import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatLevel, parseLevel } from '../../src/game/level.js';
import { addChallenge, decodeLevel, encodeLevel, isLevelCode, splitLink } from '../../src/game/level-link.js';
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
  // Las medallas del nivel incluido pueden cambiar; las del enlace son las de entonces
  const tiempos = { oro: 35, plata: 50, bronce: 75 };
  assert.deepEqual(level, { ...LEVELS.find(({ nombre }) => nombre === 'Maniobras'), tiempos });
});

test('un reto añade su tiempo al código, y los enlaces de siempre no tienen', () => {
  assert.equal(addChallenge('n1-abc', 12.4), 'n1-abc.r124');
  assert.deepEqual(splitLink('n1-abc.r124'), { code: 'n1-abc', challenge: 12.4, replay: null });
  assert.deepEqual(splitLink('n1-abc'), { code: 'n1-abc', challenge: null, replay: null });
  assert.deepEqual(splitLink('n1-abc.rx'), { code: 'n1-abc.rx', challenge: null, replay: null }); // se rechaza al leerlo
});

test('rechaza códigos dañados', async () => {
  assert.ok(!isLevelCode('otra-cosa'));
  await assert.rejects(decodeLevel('n1-'), { key: 'errLinkBroken' });
  await assert.rejects(decodeLevel('n1-abc$'), { key: 'errLinkBroken' });
  await assert.rejects(decodeLevel('n1-abc'));
});
