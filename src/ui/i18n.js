/* Idioma activo. En el HTML, data-t traduce el texto, data-aria la etiqueta accesible y
   data-medal la etiqueta del tiempo de una medalla. */
import ca from '../i18n/ca.js';
import en from '../i18n/en.js';
import es from '../i18n/es.js';
import levelNames from '../i18n/level-names.json' with { type: 'json' };
import { LevelError } from '../game/level.js';
import { storage } from './storage.js';

const LANGUAGES = { es, en, ca };
let current = 'es';

export const currentLanguage = () => current;

export const t = (key) => LANGUAGES[current][key];

/** Nombre de un nivel propio. Si no se le ha puesto, uno con su número, para distinguirlo de los demás. */
export const ownName = ({ nombre }, id) => nombre || [t('custom'), id].filter(Boolean).join(' ');

/** Nombre traducido de un nivel del juego. En español es el del propio nivel. */
export const levelName = ({ nombre }) => levelNames[nombre]?.[current] ?? nombre;

/** Texto para el jugador de un error al leer un nivel. */
export const errorText = (error) =>
  error instanceof LevelError ? t(error.key) + error.detail : error.message;

function apply(code) {
  current = Object.hasOwn(LANGUAGES, code) ? code : 'en';
  document.documentElement.lang = current;
  document.title = t('title');
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  for (const e of document.querySelectorAll('[data-aria]')) {
    e.setAttribute('aria-label', t(e.dataset.aria));
    if (e.matches('button')) e.title = t(e.dataset.aria); // los botones con solo un icono
  }
  for (const e of document.querySelectorAll('[data-medal]')) {
    e.setAttribute('aria-label', `${t('medals')[e.dataset.medal][0]} (s)`);
  }
}

export function setLanguage(code) {
  apply(code);
  storage.setLanguage(current);
}

export function initLanguage() {
  apply(storage.getLanguage() || navigator.language.slice(0, 2));
}
