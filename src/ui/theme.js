import { $ } from './dom.js';
import { THEMES } from './palette.js';
import { storage } from './storage.js';

let current = 'dark';

/** Colores del lienzo para el tema activo. */
export const themeColors = () => THEMES[current];

function setTheme(name) {
  current = Object.hasOwn(THEMES, name) ? name : 'dark';
  document.documentElement.dataset.theme = current;
  $('theme').textContent = current === 'dark' ? '☀' : '☾';
  storage.setTheme(current);
}

export function initTheme() {
  setTheme(storage.getTheme() ?? 'dark');
  $('theme').onclick = () => setTheme(current === 'dark' ? 'light' : 'dark');
}
