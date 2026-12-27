import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { CITIES } from '../../src/game/cities.js';
import { LEVELS } from '../../src/game/levels.js';
import { MEDALS } from '../../src/game/score.js';
import ca from '../../src/i18n/ca.js';
import en from '../../src/i18n/en.js';
import es from '../../src/i18n/es.js';
import levelNames from '../../src/i18n/level-names.json' with { type: 'json' };

const root = new URL('../../', import.meta.url);

test('cada nivel tiene su nombre en inglés y en catalán', () => {
  assert.deepEqual(Object.keys(levelNames).sort(), LEVELS.map((level) => level.nombre).sort());
  for (const [name, { en: english, ca: catalan }] of Object.entries(levelNames)) assert.ok(english && catalan, name);
});

for (const [code, texts] of Object.entries({ ca, en, es })) {
  test(`"${code}" tiene todos los textos`, () => {
    assert.deepEqual(Object.keys(texts).sort(), Object.keys(es).sort());
    assert.deepEqual(Object.keys(texts.cities), CITIES);
    assert.equal(texts.valet.length, 2);
    for (const medal of MEDALS) assert.equal(texts.medals[medal].length, 2);
  });
}

test('existen todos los iconos que usa el HTML', async () => {
  const html = await readFile(new URL('index.html', root), 'utf8');
  const sprite = await readFile(new URL('styles/icons.svg', root), 'utf8');
  const used = [...html.matchAll(/icons\.svg#(\w+)"/g)].map((m) => m[1]);
  assert.ok(used.length > 10);
  assert.deepEqual(used.filter((id) => !sprite.includes(`id="${id}"`)), []);
});

test('existen todos los textos que piden el HTML y el código', async () => {
  const html = await readFile(new URL('index.html', root), 'utf8');
  const keys = [...html.matchAll(/data-(?:t|aria)="(\w+)"/g)].map((m) => m[1]);
  const files = (await readdir(new URL('src/', root), { recursive: true })).filter((f) => f.endsWith('.js'));
  for (const file of files) {
    const code = await readFile(new URL(`src/${file.replaceAll('\\', '/')}`, root), 'utf8');
    keys.push(...[...code.matchAll(/\bt\('(\w+)'\)|'((?:err|hint|warn)[A-Z]\w+)'/g)].map((m) => m[1] ?? m[2]));
  }
  assert.ok(keys.length > 40);
  assert.deepEqual(keys.filter((key) => !(key in es)), []);
});
