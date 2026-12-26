import { THEMES } from './palette.js';
import { storage } from './storage.js';

let current = 'dark';

/** Nombre del tema activo: "dark" o "light". */
export const themeName = () => current;

/** Colores del lienzo para el tema activo. */
export const themeColors = () => THEMES[current];

export function setTheme(name) {
  current = Object.hasOwn(THEMES, name) ? name : 'dark';
  document.documentElement.dataset.theme = current;
  storage.setTheme(current);
}

export function initTheme() {
  setTheme(storage.getTheme() ?? 'dark');
}
