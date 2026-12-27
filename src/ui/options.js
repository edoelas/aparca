/* Ventana de opciones: idioma, tema, fondo, cámara, animaciones, fantasma y contador de FPS. Cada cambio se aplica y se guarda al momento. */
import { hasScenery, setScenery } from './background.js';
import { hasTurningCamera, setTurningCamera } from './camera.js';
import { $ } from './dom.js';
import { hasFps, setFps } from './fps.js';
import { hasGhost, setGhost } from './ghost.js';
import { currentLanguage, setLanguage } from './i18n.js';
import { hasMotion, setMotion } from './motion.js';
import { setTheme, themeName } from './theme.js';

const GROUPS = {
  optLanguage: { get: currentLanguage, set: setLanguage },
  optTheme: { get: themeName, set: setTheme },
  optScenery: { get: () => (hasScenery() ? 'on' : 'off'), set: (value) => setScenery(value === 'on') },
  optCamera: {
    get: () => (hasTurningCamera() ? 'on' : 'off'),
    set: (value) => setTurningCamera(value === 'on'),
  },
  optMotion: { get: () => (hasMotion() ? 'on' : 'off'), set: (value) => setMotion(value === 'on') },
  optGhost: { get: () => (hasGhost() ? 'on' : 'off'), set: (value) => setGhost(value === 'on') },
  optFps: { get: () => (hasFps() ? 'on' : 'off'), set: (value) => setFps(value === 'on') },
};

function refresh() {
  for (const [id, { get }] of Object.entries(GROUPS)) {
    for (const button of $(id).children) {
      button.setAttribute('aria-pressed', button.dataset.value === get());
    }
  }
}

export const isOptionsOpen = () => !$('options').hidden;
export const closeOptions = () => ($('options').hidden = true);

export function openOptions() {
  refresh();
  $('options').hidden = false;
}

export function initOptions() {
  for (const [id, { set }] of Object.entries(GROUPS)) {
    for (const button of $(id).children) {
      button.onclick = () => {
        set(button.dataset.value);
        refresh();
      };
    }
  }
  $('closeOptions').onclick = closeOptions;
  // También se cierra al tocar fuera de la ventana
  $('options').onclick = (e) => {
    if (e.target === $('options')) closeOptions();
  };
}
