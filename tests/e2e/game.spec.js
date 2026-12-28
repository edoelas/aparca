import { expect, test as base } from '@playwright/test';
import { formatLevel, normalizeLevel } from '../../src/game/level.js';
import { addReplay, encodeLevel } from '../../src/game/level-link.js';
import { encodeProgress } from '../../src/game/progress.js';
import { LEVELS } from '../../src/game/levels.js';
import { rect } from '../../src/game/geometry.js';

/** Los niveles se cargan justo después que la página: hasta entonces, los botones no responden. */
const test = base.extend({
  medals: [Object.fromEntries(LEVELS.map(({ nombre }) => [nombre, 'oro'])), { option: true }], // todo abierto
  page: async ({ page, medals }, use) => {
    await page.addInitScript((text) => {
      if (location.protocol === 'about:') return; // sin almacenamiento
      if (!localStorage.getItem('medallas')) localStorage.setItem('medallas', text);
    }, JSON.stringify(medals));
    for (const method of ['goto', 'reload']) {
      const load = page[method].bind(page);
      page[method] = async (...args) => {
        await load(...args);
        if (page.url() !== 'about:blank') await page.locator('#levelTitle:not(:empty)').waitFor();
      };
    }
    await use(page);
  },
});

let errors;
test.beforeEach(({ page }) => {
  errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

/** Nivel que se gana solo, porque el coche sale ya aparcado. */
const solved = normalizeLevel({
  nombre: 'Resuelto',
  limites: rect(0, 0, 320, 480),
  inicio: { x: 160, y: 240, dir: 0 },
  meta: { x: 160, y: 240, dir: 0, ancho: 60, largo: 104 },
});

async function openCreator(page) {
  await page.goto('');
  await page.locator('#edit').click();
  await page.locator('#openCreator').click();
}

test('se conduce con el teclado y se reinicia', async ({ page }) => {
  await page.goto('');
  await expect(page.locator('#hud')).toHaveText('0.0 s');
  await page.keyboard.down('ArrowUp');
  await expect(page.locator('#hud')).not.toHaveText(/^0\.0 s/);
  await page.keyboard.up('ArrowUp');
  await page.locator('#reset').click();
  await expect(page.locator('#hud')).toHaveText('0.0 s');
});

test('el entorno ocupa toda la pantalla, sin tapar los controles', async ({ page }) => {
  await page.goto('');
  const { width, height } = page.viewportSize();
  expect(await page.locator('#c').boundingBox()).toEqual({ x: 0, y: 0, width, height });
  // En las franjas de arriba y de abajo también hay dibujo
  await expect
    .poll(() =>
      page.evaluate(() => {
        const canvas = document.querySelector('#c');
        const ctx = canvas.getContext('2d');
        const hasPaint = (y) => ctx.getImageData(0, y, canvas.width, 10).data.some((v) => v > 0);
        return hasPaint(0) && hasPaint(canvas.height - 10);
      }),
    )
    .toBe(true);
  await page.locator('#edit').click();
  await expect(page.locator('#levels')).toBeVisible();
});

test.describe('en un móvil', () => {
  test.use({ hasTouch: true, isMobile: true });

  test('se conduce arrastrando el deslizador', async ({ page }) => {
    await page.goto('');
    const box = await page.locator('#speed').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y);
    await expect(page.locator('#hud')).not.toHaveText(/^0\.0 s/);
    await page.mouse.up();
    await expect(page.locator('#speed')).not.toHaveClass(/on/);
  });
});

test('en un ordenador no se muestran los deslizadores hasta tocar la pantalla', async ({ page }) => {
  await page.goto('');
  await expect(page.locator('#speed')).toBeHidden();
  await expect(page.locator('#keys')).toBeVisible();
  await page.evaluate(() => dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' })));
  await expect(page.locator('#speed')).toBeVisible();
  await expect(page.locator('#keys')).toBeHidden();
});

test('recuerda el idioma y el tema', async ({ page }) => {
  await page.goto('');
  await page.locator('#openOptions').click();
  await page.getByRole('button', { name: 'Català' }).click();
  await page.locator('#optTheme [data-value=light]').click();
  await page.locator('#closeOptions').click();
  await page.reload();
  await expect(page).toHaveTitle('Aparca el cotxe');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('el título del nivel va encima del tiempo, en el idioma elegido', async ({ page }) => {
  await page.goto('');
  const title = page.locator('#levelTitle');
  await expect(title).toHaveText('1. Todo recto');
  const [name, time] = [await title.boundingBox(), await page.locator('#hud').boundingBox()];
  expect(time.y).toBeGreaterThanOrEqual(name.y + name.height);
  await page.locator('#openOptions').click();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(title).toHaveText('1. Straight ahead');
});

test('se elige otro nivel de la lista', async ({ page }) => {
  await page.goto('');
  await page.locator('#edit').click();
  await expect(page.locator('#cities .lvl')).toHaveCount(LEVELS.length);
  await page.locator('#cities .lvl').nth(2).click();
  await expect(page.locator('#levels')).toBeHidden();
  await expect(page.locator('#levelTitle')).toHaveText('3. Primera batería');
});

test('los niveles de cada ciudad van sobre su fondo, sin barra de desplazamiento', async ({ page }) => {
  /** ¿Tiene dibujo el fondo de la ciudad? */
  const isPainted = (city) =>
    city.locator('.backdrop').evaluate((canvas) => {
      const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, 20);
      return data.some((value) => value > 0);
    });
  await page.goto('');
  await page.locator('#edit').click();
  for (const city of await page.locator('.city').all()) {
    await city.locator('.lvl').first().scrollIntoViewIfNeeded(); // se dibuja cuando se va a ver
    await expect.poll(() => isPainted(city)).toBe(true);
  }
  expect(await page.locator('#lists').evaluate((list) => list.offsetWidth - list.clientWidth)).toBe(0);
});

test('la lista se abre por el nivel que se está jugando', async ({ page }) => {
  await page.goto('');
  await page.locator('#edit').click();
  await page.locator('#cities .lvl').last().click();
  await page.locator('#edit').click();
  await expect(page.locator('#cities .lvl').last()).toBeInViewport();
});

test('los botones de la derecha llevan a cada ciudad', async ({ page }) => {
  await page.goto('');
  await page.locator('#edit').click();
  const nav = page.getByRole('navigation', { name: 'Ir a una ciudad' });
  const barcelona = page.locator('.city').nth(2);
  await expect(barcelona.locator('.lvl').first()).not.toBeInViewport();
  await nav.getByRole('button', { name: 'Barcelona' }).click();
  await expect(barcelona.locator('.lvl').first()).toBeInViewport();
  await expect(page.locator('.city').first().locator('.lvl').first()).not.toBeInViewport();
  await nav.getByRole('button', { name: 'Castellón' }).click();
  await expect(page.locator('.city').first().locator('.lvl').first()).toBeInViewport();
});

test('los niveles van por ciudades, y al entrar en una nueva se anuncia', async ({ page }) => {
  await page.goto('');
  await page.locator('#edit').click();
  await expect(page.locator('.city .label')).toHaveText([/^Castellón/, /^Valencia/, /^Barcelona/, /^Teruel/, /^Madrid/]);
  await page.locator('#cities .lvl').nth(1).click();
  await expect(page.locator('#toast')).toBeHidden();
  await page.locator('#edit').click();
  await page.locator('.city').nth(1).locator('.lvl').first().click();
  await expect(page.locator('#toast')).toHaveText('Valencia · Novedad: conos');
  await page.locator('#edit').click();
  await page.locator('.city').nth(2).locator('.lvl').first().click();
  await expect(page.locator('#toast')).toHaveText('Barcelona · Novedad: furgonetas y plazas con dirección');
});

test('se elige la ciudad de un nivel propio', async ({ page }) => {
  await openCreator(page);
  await page.locator('#settings summary').click();
  await page.getByLabel('Ciudad', { exact: true }).selectOption('Barcelona');
  // Los ajustes caben en un móvil
  await page.setViewportSize({ width: 390, height: 800 });
  expect(await page.locator('#settings').evaluate((panel) => panel.scrollWidth - panel.clientWidth)).toBeLessThanOrEqual(0);
  expect((await readDraft(page)).ciudad).toBe('barcelona');
});

test('un enlace carga su nivel, muestra el resultado y lleva a la lista', async ({ page }) => {
  await page.goto(`#${await encodeLevel(formatLevel(solved))}`);
  await expect(page.locator('#levelTitle')).toHaveText('Resuelto');
  await expect(page.locator('#win h2')).toHaveText('¡Medalla de oro!');
  await page.locator('#next').click();
  await expect(page.locator('#win')).toBeHidden();
  await page.locator('#cities .lvl').first().click();
  await expect(page.locator('#levelTitle')).toHaveText('1. Todo recto');
});

/** Copia el enlace de la partida abierta y lo abre como si fuera otra visita. */
async function shareAndOpen(page) {
  await expect(async () => {
    await page.locator('#share').click();
    await expect(page.locator('#toast')).toHaveText('Enlace del nivel copiado', { timeout: 200 });
  }).toPass();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await page.goto('about:blank');
  await page.goto(new URL(link).hash);
}

test('el enlace de un nivel del juego lo abre sin copiarlo en los propios', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('');
  await page.locator('#edit').click();
  await page.locator('#cities .lvl').nth(2).click();
  await shareAndOpen(page);
  await expect(page.locator('#levelTitle')).toHaveText('3. Primera batería');
  await expect(page.locator('#toast')).toBeHidden();
  await page.locator('#edit').click();
  await expect(page.locator('#ownGrid .lvl')).toHaveCount(0);
});

test('un nivel propio se comparte, y su código desaparece de la dirección', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const hash = `#${await encodeLevel(formatLevel({ ...solved, inicio: { x: 160, y: 420, dir: 0 } }))}`;
  await page.goto(hash);
  await expect(page.locator('#levelTitle')).toHaveText('Resuelto');
  await expect.poll(() => new URL(page.url()).hash).toBe('');
  await page.locator('#edit').click();
  await page.locator('#cities .lvl').first().click();
  await expect(page.locator('#levelTitle')).toHaveText('1. Todo recto');
  // El mismo enlace vuelve a funcionar en la página ya abierta
  await page.evaluate((code) => (location.hash = code), hash);
  await expect(page.locator('#levelTitle')).toHaveText('Resuelto');
  await shareAndOpen(page);
  await expect(page.locator('#levelTitle')).toHaveText('Resuelto');
});

test('un reto muestra el tiempo que hay que superar y dice si se consigue', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(`#${await encodeLevel(formatLevel(solved))}.r52`);
  await expect(page.locator('#rival')).toHaveText('Reto: 5.2 s');
  await expect(page.locator('#win .challenge')).toHaveText('¡Reto superado!');
  await page.locator('#challenge').click();
  await expect(page.locator('#toast')).toHaveText('Enlace copiado con tu tiempo: 0.0 s');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/#n1-\w+\.r0$/);

  // Al cambiar de nivel, el reto se olvida
  await page.locator('#next').click();
  await page.locator('#cities .lvl').first().click();
  await expect(page.locator('#rival')).toBeHidden();
});

test('al compartir un nivel con récord, el enlace reta con ese tiempo', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('');
  await page.evaluate(() => localStorage.setItem('mejor:Todo recto', '8.3'));
  await expect(async () => {
    await page.locator('#share').click();
    await expect(page.locator('#toast')).toHaveText('Enlace copiado con tu tiempo: 8.3 s', { timeout: 200 });
  }).toPass();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await page.goto('about:blank');
  await page.goto(new URL(link).hash);
  await expect(page.locator('#rival')).toHaveText('Reto: 8.3 s');
  await expect(page.locator('#levelTitle')).toHaveText('1. Todo recto');
});

/** La plaza llega hasta la salida: basta con avanzar un poco. */
const nearGoal = { ...solved, inicio: { x: 160, y: 400, dir: 0 }, meta: { ...solved.meta, y: 200, largo: 300 } };

test('al repetir un nivel sale el fantasma del mejor intento, y se puede ocultar', async ({ page }) => {
  await page.goto(`#${await encodeLevel(formatLevel(nearGoal))}`);
  await expect(page.locator('#levelTitle')).toHaveText('Resuelto');
  await page.keyboard.down('ArrowUp');
  // Con el reloj de la partida, que en un equipo cargado va más lento que el real
  await expect
    .poll(async () => parseFloat(await page.locator('#hud').textContent()), { timeout: 15_000, intervals: [30] })
    .toBeGreaterThan(1.5);
  await page.keyboard.up('ArrowUp');
  await expect(page.locator('#win')).toBeVisible();
  const ghosts = () => page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('fantasma')));
  expect(await ghosts()).toEqual(['fantasmaPropio:1']);

  // El coche se queda en la salida, con el volante girado, y el fantasma aparece en la plaza
  await page.keyboard.press('r');
  /** ¿Hay rojo, aunque sea a medias, en el centro de la plaza? */
  const isGhostParked = () =>
    page.locator('#c').evaluate((canvas) => {
      const box = canvas.parentElement.getBoundingClientRect();
      const [x, y] = [box.x + box.width / 2, box.y + box.height * 0.5].map((at) => Math.round(at * devicePixelRatio));
      const { data } = canvas.getContext('2d').getImageData(x - 4, y - 90, 8, 180);
      for (let i = 0; i < data.length; i += 4) if (data[i] > data[i + 1] + 25) return true;
      return false;
    });
  await expect.poll(isGhostParked).toBe(false); // hasta el siguiente fotograma se ve el final de la partida
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(100);
  await page.keyboard.up('ArrowDown');
  await expect.poll(isGhostParked).toBe(true);
  await page.locator('#openOptions').click();
  await page.locator('#optGhost [data-value=off]').click();
  await expect.poll(isGhostParked).toBe(false);
});

test('la repetición se comparte aparte del reto, y se ve igual al abrirla', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(`#${await encodeLevel(formatLevel(nearGoal))}`);
  await expect(page.locator('#levelTitle')).toHaveText('Resuelto');
  await expect(page.locator('#takeOver')).toBeHidden();
  await page.keyboard.down('ArrowUp');
  await expect
    .poll(async () => parseFloat(await page.locator('#hud').textContent()), { timeout: 15_000, intervals: [30] })
    .toBeGreaterThan(1.5);
  await page.keyboard.up('ArrowUp');
  await expect(page.locator('#win')).toBeVisible();
  const total = await page.locator('#total').textContent();
  const copied = () => page.evaluate(() => navigator.clipboard.readText());
  await page.locator('#challenge').click();
  await expect.poll(copied).toMatch(/\.r\d+$/); // el reto no lleva la repetición
  await page.locator('#shareReplay').click();
  await expect(page.locator('#toast')).toHaveText('Enlace copiado con tu repetición');
  const link = await copied();
  expect(link).toMatch(/#n1-\w+\.v\w+$/);

  await page.goto('about:blank');
  await page.goto(new URL(link).hash);
  await expect(page.locator('#takeOver')).toBeVisible();
  await expect(page.locator('#win h2')).toHaveText('Repetición', { timeout: 15_000 });
  await expect(page.locator('#total')).toHaveText(total);
  await expect(page.locator('#challenge')).toBeHidden();
  await expect(page.locator('#shareReplay')).toBeHidden();

  // Se puede ver otra vez, o jugar el nivel
  await page.locator('#again').click();
  await expect(page.locator('#hud')).not.toHaveText(/^0\.0 s/);
  await page.locator('#takeOver').click();
  await expect(page.locator('#takeOver')).toBeHidden();
  await expect(page.locator('#hud')).toHaveText('0.0 s');
  await page.waitForTimeout(300);
  await expect(page.locator('#hud')).toHaveText('0.0 s');
});

test('una repetición dañada lo explica, y una que ya no encaja deja jugar', async ({ page }) => {
  const code = await encodeLevel(formatLevel(nearGoal));
  await page.goto(`#${code}.vabc`);
  await expect(page.locator('#err')).toHaveText('La repetición del enlace está incompleta o dañada');
  await page.goto('about:blank');
  const samples = Array(30).fill({ steer: 0, speed: 0.5 }); // se queda a medias
  await page.goto(`#${await addReplay(code, { samples, total: 5 })}`);
  await expect(page.locator('#toast')).toHaveText('La repetición no coincide: el juego ha cambiado');
  await expect(page.locator('#takeOver')).toBeHidden();
});

test('en un nivel con dos plazas se aparcan dos coches', async ({ page }) => {
  const goal = (y) => ({ ...solved.meta, y, largo: 180 });
  const valet = { ...solved, inicio: { x: 160, y: 420, dir: 0 }, meta: goal(90), plazas: [goal(270)] };
  /** Avanza hasta que el coche ha recorrido unos segundos de partida. */
  const drive = async (seconds) => {
    const time = async () => parseFloat(await page.locator('#hud').textContent());
    const start = await time();
    await page.keyboard.down('ArrowUp');
    await expect.poll(async () => (await time()) - start, { timeout: 15_000, intervals: [30] }).toBeGreaterThan(seconds);
    await page.keyboard.up('ArrowUp');
  };
  await page.goto(`#${await encodeLevel(formatLevel(valet))}`);
  const turn = page.locator('#turn');
  await expect(turn).toHaveText('Coche 1 de 2');
  await drive(4); // hasta el fondo
  await expect(turn).toHaveText('Coche 2 de 2');
  await expect(page.locator('#win')).toBeHidden();
  await drive(1.5);
  await expect(page.locator('#win')).toBeVisible();
  await page.keyboard.press('r');
  await expect(turn).toHaveText('Coche 1 de 2');
});

test('al recargar la página se sigue en el nivel del enlace, con su reto', async ({ page }) => {
  await page.goto(`#${await encodeLevel(formatLevel(solved))}.r124`);
  const title = page.locator('#levelTitle');
  await expect(title).toHaveText('Resuelto');
  await page.reload();
  await expect(title).toHaveText('Resuelto');
  await expect(page.locator('#rival')).toHaveText('Reto: 12.4 s');

  // También con los niveles del juego, que ya no llevan el reto
  await page.locator('#edit').click();
  await page.locator('#cities .lvl').nth(2).click();
  await page.reload();
  await expect(title).toHaveText('3. Primera batería');
  await expect(page.locator('#rival')).toBeHidden();
});

test('los botones de una tarjeta o ventana se distinguen de ella, en los dos temas', async ({ page }) => {
  await openCreator(page);
  await page.locator('[data-add=coches]').click(); // con algo dibujado, se guarda en "Mis niveles"
  await page.locator('#close').click();
  const backgroundOf = (selector) =>
    page.locator(selector).first().evaluate((element) => getComputedStyle(element).backgroundColor);
  for (const theme of ['dark', 'light']) {
    await page.evaluate((name) => (document.documentElement.dataset.theme = name), theme);
    for (const [button, panel] of [
      ['.lvl .actions button', '.lvl'],
      ['#again', '#win .card'],
      ['#closeOptions', '#options .card'],
      ['#openCreator', '#levels'],
    ]) {
      expect(await backgroundOf(button), `${button} en ${theme}`).not.toBe(await backgroundOf(panel));
    }
  }
});

test('un nivel propio sin nombre lleva su número', async ({ page }) => {
  await page.goto(`#${await encodeLevel(formatLevel({ ...solved, nombre: '' }))}`);
  await expect(page.locator('#levelTitle')).toHaveText('Mi nivel 1');
  await page.locator('#next').click();
  await expect(page.locator('#ownGrid .name')).toHaveText('Mi nivel 1');
});

test('en un móvil, los botones de las barras son cómodos de tocar y caben', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await openCreator(page);
  const measure = async (selector) => {
    for (const button of await page.locator(selector).all()) {
      const { x, width, height } = await button.boundingBox();
      expect(Math.min(width, height), selector).toBeGreaterThanOrEqual(44);
      expect(x + width, selector).toBeLessThanOrEqual(360);
    }
  };
  await measure('#creator .bar button');
  await page.locator('#close').click();
  await measure('#levels .bar button');
  await page.locator('#shut').click();
  await measure('header > button');
});

test.describe('al empezar de cero', () => {
  test.use({ medals: {} });

  test('los niveles se abren al ganar medallas, y no se pierden al recargar', async ({ page }) => {
    // El primer nivel se gana solo, con oro
    const first = { ...solved, nombre: LEVELS[0].nombre };
    await page.route('**/levels/todo-recto.json', (route) => route.fulfill({ json: JSON.parse(formatLevel(first)) }));
    await page.goto('');
    await expect(page.locator('#win .reward')).toHaveText(['+3 ★ · Tienes 3 ★', '¡Desbloqueas 2 niveles!']);
    await page.locator('#next').click();
    await expect(page.locator('#levelTitle')).toHaveText('2. Primera plaza');
    await page.reload();
    await expect(page.locator('#points')).toHaveText('★ 3');
    await page.locator('#edit').click();
    const cards = page.locator('#cities .lvl');
    await expect(cards.nth(2)).not.toHaveClass(/locked/);
    await cards.nth(3).click({ force: true });
    await expect(page.locator('#toast')).toHaveText('Necesitas 5 ★ en Castellón y tienes 3');
    await expect(page.locator('#levels')).toBeVisible();
  });

  test('sin puntos para el siguiente nivel, se vuelve a la lista', async ({ page }) => {
    // Sin medalla posible: ya aparcado, pero con un cono encima
    const first = { ...solved, nombre: LEVELS[0].nombre, conos: [[160, 240]], tiempos: { oro: 1, plata: 1, bronce: 1 } };
    await page.route('**/levels/todo-recto.json', (route) => route.fulfill({ json: JSON.parse(formatLevel(first)) }));
    await page.goto('');
    await expect(page.locator('#win .reward')).toHaveText(['«2. Primera plaza» se abre con 1 ★ en Castellón']);
    await expect(page.locator('#next')).toContainText('Niveles');
    await page.keyboard.press('Space');
    await expect(page.locator('#levels')).toBeVisible();
  });

  test('el enlace de progreso recupera las medallas', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const medals = Object.fromEntries(LEVELS.slice(0, 6).map(({ nombre }) => [nombre, 'oro']));
    await page.goto(`#${encodeProgress(medals)}`);
    await expect(page.locator('#toast')).toHaveText('Progreso recuperado: 18 ★');
    await expect.poll(() => new URL(page.url()).hash).toBe('');
    await page.locator('#points').click();
    await expect(page.locator('#toast')).toHaveText('Enlace copiado con tus 18 ★');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(`#${encodeProgress(medals)}`);
    await page.locator('#edit').click();
    await page.locator('.city').nth(1).locator('.lvl').first().click();
    await expect(page.locator('#levelTitle')).toContainText('El callejón');
    // Con puntos de sobra, el resto de la ciudad se abre según se avanza en ella
    await page.locator('#edit').click();
    const valencia = page.locator('.city').nth(1);
    await expect(valencia.locator('.label .mark')).toHaveText('0 de 51 ★');
    await expect(valencia.locator('.lvl').nth(1)).toHaveClass(/locked/);
    await expect(valencia.locator('.lvl').nth(1).locator('.mark')).toHaveText('1 ★ en Valencia');
    await expect(page.locator('.city').nth(2).locator('.label .mark')).toHaveText('44 ★');
    await page.evaluate(() => (location.hash = 'p1-zz'));
    await expect(page.locator('#toast')).toHaveText('El código de progreso está dañado');
    await expect(page.locator('#points')).toHaveText('★ 18');
  });

  test('los récords anteriores a los puntos también cuentan', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('mejor:Todo recto', '1'));
    await page.goto('');
    await expect(page.locator('#points')).toHaveText('★ 3');
  });

  test('un nivel bloqueado se puede jugar si llega en un enlace', async ({ page }) => {
    await page.goto(`#${await encodeLevel(formatLevel(LEVELS.at(-1)))}`);
    await expect(page.locator('#levelTitle')).toContainText(LEVELS.at(-1).nombre);
    await expect(page.locator('#points')).toHaveText('★ 0');
  });
});

test('un enlace dañado abre el creador con el error', async ({ page }) => {
  await page.goto('#n1-abc');
  await expect(page.locator('#err')).toHaveText('No se pudo leer el nivel del enlace');
  await expect(page.locator('#draft')).toBeVisible();
});

test('se crea un nivel, se guarda el borrador, se descarga y se prueba', async ({ page }) => {
  await openCreator(page);
  await page.locator('[data-add=coches]').click();
  await page.keyboard.press('r');
  await page.locator('#settings summary').click();
  await page.locator('#fName').fill('Mi nivel');

  await page.reload();
  await page.locator('#edit').click();
  await page.locator('#openCreator').click();
  await page.locator('#toggleJson').click();
  const level = JSON.parse(await page.locator('#json').inputValue());
  expect(level.nombre).toBe('Mi nivel');
  expect(level.coches).toHaveLength(1);
  expect(level.coches[0].dir).toBe(15);

  const download = page.waitForEvent('download');
  await page.locator('#download').click();
  expect((await download).suggestedFilename()).toBe('Mi-nivel.json');

  await page.locator('#apply').click();
  await expect(page.locator('#creator')).toBeHidden();
  await expect(page.locator('#levelTitle')).toHaveText('Mi nivel');
});

test('un JSON incorrecto avisa y no deja probar ni volver al dibujo', async ({ page }) => {
  await openCreator(page);
  await page.locator('#toggleJson').click();
  await page.locator('#json').fill('{');
  await expect(page.locator('#err')).toHaveText(/^El texto no es JSON válido/);
  await page.locator('#apply').click();
  await page.locator('#toggleJson').click();
  await expect(page.locator('#json')).toBeVisible();
});

test('copia un enlace que abre el mismo nivel', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openCreator(page);
  await page.locator('#settings summary').click();
  await page.locator('#fName').fill('Compartido');
  await expect(async () => {
    await page.locator('#link').click();
    await expect(page.locator('#err')).toHaveText(/^Enlace copiado/, { timeout: 200 });
  }).toPass();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await page.goto('about:blank');
  await page.goto(new URL(link).hash);
  await expect(page.locator('#levelTitle')).toHaveText('Compartido');
});

test('deshace y rehace con los botones y el teclado', async ({ page }) => {
  await openCreator(page);
  await expect(page.locator('#undo')).toBeDisabled();
  await page.locator('[data-add=conos]').click();
  await page.locator('#undo').click();
  expect((await readDraft(page)).conos).toHaveLength(0);
  await page.keyboard.press('Control+y');
  expect((await readDraft(page)).conos).toHaveLength(1);
  await page.keyboard.press('Control+z');
  expect((await readDraft(page)).conos).toHaveLength(0);
});

/** Lee el borrador guardado, que se actualiza con cada cambio. */
const readDraft = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('borrador')));

test('añade, arrastra, duplica y borra sin elegir modos', async ({ page }) => {
  await openCreator(page);
  await page.getByRole('button', { name: 'Añadir cono' }).click();
  await expect(page.locator('#duplicate')).toBeVisible();
  const box = await page.locator('#draft').boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const [before] = (await readDraft(page)).conos;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 30, { steps: 4 });
  await page.mouse.up();
  const [after] = (await readDraft(page)).conos;
  expect(after[0]).toBeGreaterThan(before[0]);
  expect(after[1]).toBeGreaterThan(before[1]);

  await page.locator('#duplicate').click();
  expect((await readDraft(page)).conos).toHaveLength(2);
  await page.keyboard.press('Delete');
  expect((await readDraft(page)).conos).toHaveLength(1);
  await expect(page.locator('#remove')).toBeHidden();
});

test('un coche se convierte en furgoneta o camión', async ({ page }) => {
  await openCreator(page);
  await expect(page.locator('#vehicle')).toBeHidden();
  await page.locator('[data-add=coches]').click();
  await expect(page.getByRole('button', { name: 'Coche', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Camión' }).click();
  await expect(page.getByRole('button', { name: 'Camión' })).toHaveAttribute('aria-pressed', 'true');
  expect((await readDraft(page)).coches[0].tipo).toBe('camion');
});

test('avisa mientras se edita si la salida queda bloqueada', async ({ page }) => {
  const blocked = { ...solved, inicio: { x: 5, y: 240, dir: 0 } };
  await page.goto('');
  await page.evaluate((text) => localStorage.setItem('borrador', text), formatLevel(blocked));
  await page.reload();
  await openCreator(page);
  await expect(page.locator('#hint')).toHaveText('⚠ Tu coche empieza chocando: sepáralo.');
  await page.locator('#apply').click();
  await expect(page.locator('#creator')).toBeVisible();
  await expect(page.locator('#err')).not.toBeEmpty();
});

test('tras probar un borrador se vuelve al editor', async ({ page }) => {
  await page.goto('');
  await page.evaluate((text) => localStorage.setItem('borrador', text), formatLevel(solved));
  await page.reload();
  await openCreator(page);
  await page.locator('#apply').click();
  await expect(page.locator('#edit')).toHaveText('Volver al editor');
  await expect(page.locator('#next')).toContainText('Volver al editor');
  await page.locator('#next').click();
  await expect(page.locator('#creator')).toBeVisible();
  await expect(page.locator('#win')).toBeHidden();

  // Al elegir un nivel incluido, el botón vuelve a llevar a la lista
  await page.locator('#close').click();
  await page.locator('#cities .lvl').first().click();
  await expect(page.locator('#edit')).toHaveText('Niveles');
});

test('el editor siempre se abre por el dibujo, y el JSON va y vuelve', async ({ page }) => {
  await openCreator(page);
  await page.locator('#toggleJson').click();
  await page.locator('#json').fill(formatLevel(solved));
  await page.locator('#toggleJson').click();
  await expect(page.locator('#fName')).toHaveValue('Resuelto');
  await page.locator('#toggleJson').click();
  await page.locator('#close').click();
  await page.locator('#openCreator').click();
  await expect(page.locator('#draft')).toBeVisible();
});

test('el dibujo no se deforma cuando cambia el espacio disponible', async ({ page }) => {
  await openCreator(page);
  const distortion = () =>
    page.locator('#draft').evaluate((canvas) => {
      const box = canvas.getBoundingClientRect();
      return Math.abs(canvas.width / box.width - canvas.height / box.height);
    });
  const height = () => page.locator('#draft').evaluate((canvas) => canvas.clientHeight);
  await page.locator('[data-add=conos]').click();
  const before = await height();
  await page.locator('#newDraft').click(); // muestra un mensaje, que quita sitio al dibujo
  expect(await height()).toBeLessThan(before);
  await expect.poll(distortion).toBeLessThan(0.01);
  await page.locator('#settings summary').click();
  await expect.poll(distortion).toBeLessThan(0.01);
});

test('los ajustes cambian el tamaño y las medallas', async ({ page }) => {
  await openCreator(page);
  await expect(page.locator('#settingsInfo')).toHaveText('320 × 480');
  await page.locator('#settings summary').click();
  await page.getByRole('button', { name: 'Más ancho' }).click();
  await page.getByRole('button', { name: 'Más corto' }).click();
  await expect(page.locator('#settingsInfo')).toHaveText('340 × 460');
  await page.getByLabel('Oro (s)').fill('12');
  await page.keyboard.press('Tab');
  const draft = await readDraft(page);
  expect(draft.tiempos.oro).toBe(12);
});

test('un nivel abierto desde un enlace se guarda una vez, con su récord', async ({ page }) => {
  const hash = `#${await encodeLevel(formatLevel(solved))}`;
  for (let i = 0; i < 2; i++) {
    await page.goto('about:blank');
    await page.goto(hash);
    await expect(page.locator('#win')).toBeVisible();
  }
  await page.goto('about:blank');
  await page.goto('');
  await page.locator('#edit').click();
  const card = page.locator('#ownGrid .lvl');
  await expect(card).toHaveCount(1);
  await expect(card).toContainText('Resuelto');
  await expect(card).toContainText('Oro conseguido');
  await card.locator('.open').click();
  await expect(page.locator('#levelTitle')).toHaveText('Resuelto');
});

test('los niveles creados se guardan, se editan y se borran', async ({ page }) => {
  await page.goto('');
  await page.locator('#edit').click();
  await expect(page.locator('#own')).toBeHidden();
  await page.locator('#openCreator').click();
  await page.locator('#settings summary').click();
  for (const name of ['Uno', 'Dos <b>']) {
    await page.locator('#newDraft').click();
    await page.locator('#fName').fill(name);
  }
  await page.locator('#close').click();
  await expect(page.locator('#ownGrid .name')).toHaveText(['Dos <b>', 'Uno']);

  await page.locator('#ownGrid .lvl').nth(1).getByRole('button', { name: 'Editar' }).click();
  await expect(page.locator('#fName')).toHaveValue('Uno');
  await expect(page.locator('#undo')).toBeDisabled();
  await page.locator('#fName').fill('Uno cambiado');
  await page.locator('#close').click();
  await expect(page.locator('#ownGrid .name')).toHaveText(['Dos <b>', 'Uno cambiado']);

  const remove = page.locator('#ownGrid .lvl').nth(1).locator('.actions button').nth(1);
  await remove.click();
  await expect(remove).toHaveText('¿Borrar?');
  await remove.click();
  await expect(page.locator('#ownGrid .name')).toHaveText(['Dos <b>']);
  await page.reload();
  await openCreator(page);
  await expect(page.locator('#fName')).toHaveValue(''); // se borró el que estaba en el editor
});

test('las opciones pausan la partida y se cierran con Escape o tocando fuera', async ({ page }) => {
  await page.goto('');
  await page.keyboard.down('ArrowUp');
  await expect(page.locator('#hud')).not.toHaveText(/^0\.0 s/);
  await page.locator('#openOptions').click();
  await page.keyboard.up('ArrowUp');
  const paused = await page.locator('#hud').textContent();
  await page.waitForTimeout(300);
  await expect(page.locator('#hud')).toHaveText(paused);
  await page.keyboard.press('Escape');
  await expect(page.locator('#options')).toBeHidden();
  await page.locator('#openOptions').click();
  await page.mouse.click(5, 300);
  await expect(page.locator('#options')).toBeHidden();
});

test('el fondo se puede dejar liso, y se recuerda', async ({ page }) => {
  /** ¿Hay algo pintado en la franja superior, fuera del circuito? */
  const isDecorated = () =>
    page.locator('#c').evaluate((canvas) => {
      const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, 10);
      return data.some((value) => value > 0);
    });
  await page.goto('');
  await expect.poll(isDecorated).toBe(true);
  await page.locator('#openOptions').click();
  await page.getByRole('button', { name: 'Liso' }).click();
  await expect.poll(isDecorated).toBe(false);
  await page.reload();
  await expect(page.locator('#hud')).toHaveText('0.0 s');
  await expect.poll(isDecorated).toBe(false);
  await page.locator('#openOptions').click();
  await page.getByRole('button', { name: 'Ciudad' }).click();
  await expect.poll(isDecorated).toBe(true);
});

test('las paredes forman parte de la ciudad, y con el fondo liso son lisas', async ({ page }) => {
  /** Cuántos colores hay en el centro del circuito, que en este nivel es una pared. */
  const wallColors = () =>
    page.locator('#c').evaluate((canvas) => {
      const main = canvas.parentElement.getBoundingClientRect();
      const [x, y] = [main.x + main.width / 2, main.y + main.height / 2].map((at) => Math.round(at * devicePixelRatio));
      const { data } = canvas.getContext('2d').getImageData(x - 30, y - 30, 60, 60);
      return new Set(new Uint32Array(data.buffer)).size;
    });
  const level = { ...solved, inicio: { x: 40, y: 420, dir: 0 }, paredes: [rect(100, 180, 120, 120)] };
  await page.goto(`#${await encodeLevel(formatLevel({ ...level, meta: { ...level.meta, x: 60, y: 60 } }))}`);
  await expect(page.locator('#levelTitle')).toHaveText('Resuelto');
  await expect.poll(wallColors).toBeGreaterThan(1);
  await page.locator('#openOptions').click();
  await page.getByRole('button', { name: 'Liso' }).click();
  await expect.poll(wallColors).toBe(1);
});

test('la cámara puede girar con el coche, y se recuerda', async ({ page }) => {
  /** ¿Se ve el coche del jugador más alto que ancho? */
  const isUpright = () =>
    page.locator('#c').evaluate(async (canvas) => {
      const { PLAYER_COLOR } = await import('/src/ui/palette.js');
      const [r, g, b] = PLAYER_COLOR.match(/\w\w/g).map((hex) => parseInt(hex, 16));
      const { width, height } = canvas;
      const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
      const [xs, ys] = [[], []];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] !== r || data[i + 1] !== g || data[i + 2] !== b) continue;
        xs.push((i / 4) % width);
        ys.push(Math.floor(i / 4 / width));
      }
      const spread = (list) => list.reduce((max, n) => Math.max(max, n), 0) - list.reduce((min, n) => Math.min(min, n), 1e9);
      return spread(ys) > spread(xs);
    });
  await page.addInitScript(() => localStorage.setItem('fondo', 'no'));
  const level = { ...solved, inicio: { x: 150, y: 240, dir: 90 } }; // tumbado
  await page.goto(`#${await encodeLevel(formatLevel(level))}`);
  await expect(page.locator('#levelTitle')).toHaveText('Resuelto');
  await expect.poll(isUpright).toBe(false);
  await page.locator('#openOptions').click();
  await page.getByRole('button', { name: 'Gira con el coche' }).click();
  await expect.poll(isUpright).toBe(true);
  await page.reload();
  await expect(page.locator('#levelTitle')).toHaveText('Resuelto');
  await expect.poll(isUpright).toBe(true);
});

test('al girar la cámara no se vuelve a pintar el entorno', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('camara', 'si');
    window.resizes = 0;
    const width = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width');
    Object.defineProperty(HTMLCanvasElement.prototype, 'width', {
      ...width,
      set(value) {
        window.resizes++;
        width.set.call(this, value);
      },
    });
  });
  await page.goto(`#${await encodeLevel(formatLevel(solved))}`);
  await expect(page.locator('#levelTitle')).toHaveText('Resuelto');
  await page.keyboard.down('ArrowUp');
  await page.keyboard.down('ArrowRight');
  await expect(page.locator('#hud')).toHaveText(/^0\.[3-9]/);
  const before = await page.evaluate(() => window.resizes);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.resizes)).toBe(before);
});

test('una penalización no cambia el tamaño del circuito', async ({ page }) => {
  // Marcha atrás contra el borde: el tiempo pasa a llevar "+5 s"
  await page.setViewportSize({ width: 390, height: 800 });
  const level = { ...solved, inicio: { x: 160, y: 430, dir: 0 }, meta: { ...solved.meta, y: 80 } };
  await page.goto(`#${await encodeLevel(formatLevel(level))}`);
  await expect(page.locator('#levelTitle')).toHaveText('Resuelto');
  const before = await page.locator('main').boundingBox();
  await page.keyboard.down('ArrowDown');
  await expect(page.locator('#hud')).toHaveText(/\+\d+ s$/);
  expect(await page.locator('main').boundingBox()).toEqual(before);
});

test('en el editor se ordenan las plazas, y los botones caben en móvil', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await openCreator(page);
  await page.locator('[data-add=plazas]').click();
  await expect(page.locator('#turnOrder')).toBeHidden();
  await page.locator('#inOrder').click();
  await expect(page.locator('#turnNumber')).toHaveText('2 / 2');
  await expect(page.locator('[data-turn="1"]')).toBeDisabled();
  await page.locator('[data-turn="-1"]').click();
  await expect(page.locator('#turnNumber')).toHaveText('1 / 2');
  for (const button of await page.locator('.context button:visible').all()) {
    const { x, width } = await button.boundingBox();
    expect(x + width).toBeLessThanOrEqual(390);
  }
  await page.locator('#toggleJson').click();
  await expect(page.locator('#json')).toHaveValue(/"enOrden": true/);
});

test('por turnos se puede repetir sitio: el coche anterior se marcha y se gana', async ({ page }) => {
  // Dos turnos en la misma plaza, delante de la salida
  const level = {
    ...solved,
    inicio: { x: 160, y: 400, dir: 0 },
    meta: { ...solved.meta, y: 220, largo: 200 },
    plazas: [{ ...solved.meta, y: 220, largo: 200 }],
    enOrden: true,
  };
  await page.goto(`#${await encodeLevel(formatLevel(level))}`);
  await expect(page.locator('#turn')).toHaveText('Coche 1 de 2');
  const advance = async (done) => {
    await page.keyboard.down('ArrowUp');
    await page.waitForFunction((from) => parseFloat(document.querySelector('#hud').textContent) > from + 1.75,
      parseFloat(await page.locator('#hud').textContent()));
    await page.keyboard.up('ArrowUp');
    await done();
  };
  await advance(() => expect(page.locator('#turn')).toHaveText('Coche 2 de 2'));
  await advance(() => expect(page.locator('#win')).toBeVisible());
  await expect(page.locator('#hud')).not.toContainText('+'); // no ha chocado con el primero
});

test('el contador de FPS está oculto hasta que se activa, y se recuerda', async ({ page }) => {
  await page.goto('');
  await expect(page.locator('#hud')).toHaveText('0.0 s');
  await expect(page.locator('#fps')).toBeHidden();
  await page.locator('#openOptions').click();
  await page.locator('#optFps [data-value=on]').click();
  await expect(page.locator('#fps')).toHaveText(/^[1-9]\d* FPS$/);
  await page.reload();
  await expect(page.locator('#fps')).toHaveText(/^[1-9]\d* FPS$/);
  const [time, fps] = [await page.locator('#hud').boundingBox(), await page.locator('#fps').boundingBox()];
  expect(fps.y).toBeGreaterThanOrEqual(time.y + time.height);
});

test.describe('si el sistema pide menos movimiento', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('no hay celebración hasta que se activan las animaciones', async ({ page }) => {
    const url = `#${await encodeLevel(formatLevel(solved))}`;
    await page.goto(url);
    await expect(page.locator('#win')).toBeVisible({ timeout: 1400 });
    await page.goto('about:blank');

    await page.goto('');
    await page.locator('#openOptions').click();
    await expect(page.locator('#optMotion [data-value=off]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#optMotion [data-value=on]').click();
    await page.reload(); // se recuerda
    await page.goto(url);
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.motion)).toBe('on');
    await page.waitForTimeout(900);
    await expect(page.locator('#win')).toBeHidden(); // aún se ve la celebración
    await expect(page.locator('#win')).toBeVisible();
  });
});

test('al cambiar de nivel durante la celebración, no aparece el resultado', async ({ page }) => {
  await page.goto(`#${await encodeLevel(formatLevel(solved))}`);
  await page.waitForTimeout(900); // se gana a los 0,6 s y el resultado sale 1,1 s después
  await expect(page.locator('#win')).toBeHidden();
  await page.locator('#edit').click();
  await page.locator('#cities .lvl').first().click();
  await page.waitForTimeout(1500);
  await expect(page.locator('#win')).toBeHidden();
  await expect(page.locator('#hud')).toHaveText('0.0 s');
});

test('tras ganar, R repite y espacio sigue, aunque otro botón tenga el foco', async ({ page }) => {
  await page.goto('');
  await page.evaluate((text) => localStorage.setItem('borrador', text), formatLevel(solved));
  await page.reload();
  await openCreator(page);
  await page.locator('#apply').click();
  await expect(page.locator('#win')).toBeVisible();
  await page.keyboard.press('R');
  await expect(page.locator('#win')).toBeHidden();
  await expect(page.locator('#levelTitle')).toHaveText('Resuelto');
  await expect(page.locator('#win')).toBeVisible();
  await page.locator('#edit').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#creator')).toBeVisible(); // un borrador vuelve al editor
});

test('muestra la medalla que se puede conseguir y el tiempo que queda', async ({ page }) => {
  await page.goto('');
  const { oro } = LEVELS[0].tiempos;
  const medal = page.locator('#medal');
  await expect(medal).toHaveText(`Oro · ${oro}.0 s`);
  await page.keyboard.down('ArrowUp');
  await expect(medal).toHaveText(new RegExp(`^Oro · [${oro - 2}${oro - 1}]\\.\\d s$`));
});
