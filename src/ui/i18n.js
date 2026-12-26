/* Idioma activo. En el HTML, data-t traduce el texto, data-aria la etiqueta accesible y
   data-medal la etiqueta del tiempo de una medalla. */
import ca from '../i18n/ca.js';
import en from '../i18n/en.js';
import es from '../i18n/es.js';
import { LevelError } from '../game/level.js';
import { $ } from './dom.js';
import { storage } from './storage.js';

const LANGUAGES = { es, en, ca };
let current = 'es';

export const t = (key) => LANGUAGES[current][key];

/** Texto para el jugador de un error al leer un nivel. */
export const errorText = (error) =>
  error instanceof LevelError ? t(error.key) + error.detail : error.message;

function setLanguage(code) {
  current = Object.hasOwn(LANGUAGES, code) ? code : 'en';
  document.documentElement.lang = current;
  document.title = t('title');
  $('lang').value = current;
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  for (const e of document.querySelectorAll('[data-aria]')) {
    e.setAttribute('aria-label', t(e.dataset.aria));
    if (e.matches('button')) e.title = t(e.dataset.aria); // los botones con solo un icono
  }
  for (const e of document.querySelectorAll('[data-medal]')) {
    e.setAttribute('aria-label', `${t('medals')[e.dataset.medal][0]} (s)`);
  }
}

export function initLanguage() {
  setLanguage(storage.getLanguage() || navigator.language.slice(0, 2));
  $('lang').onchange = () => {
    setLanguage($('lang').value);
    storage.setLanguage(current);
  };
}
