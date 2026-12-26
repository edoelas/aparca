/* Contador de fotogramas por segundo, debajo del tiempo. Es una opción y empieza oculto. */
import { $ } from './dom.js';
import { storage } from './storage.js';

const PERIOD = 500; // milisegundos entre lecturas, para que se pueda leer

let frames = 0;
let since = 0;

export const hasFps = () => !$('fps').hidden;

function apply(visible) {
  $('fps').hidden = !visible;
  $('fps').textContent = '– FPS';
  frames = since = 0;
}

export function setFps(visible) {
  apply(visible);
  storage.setFps(visible);
}

export function initFps() {
  apply(storage.getFps() ?? false);
}

/** Se llama en cada fotograma, con su instante en milisegundos. */
export function countFrame(now) {
  if (!hasFps()) return;
  if (!since) {
    since = now;
    return;
  }
  frames++;
  if (now - since < PERIOD) return;
  $('fps').textContent = `${Math.round((frames * 1000) / (now - since))} FPS`;
  frames = 0;
  since = now;
}
