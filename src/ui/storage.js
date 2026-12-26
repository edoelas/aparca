/* Datos guardados en el navegador. Puede estar bloqueado: entonces se juega igual, sin guardar.
   Las claves no se deben cambiar o los jugadores perderían sus récords. */
import { LevelLibrary } from '../game/level-library.js';

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Sin almacenamiento disponible
  }
}

/** true o false, o null si no se ha elegido. */
const readFlag = (key) => ({ si: true, no: false })[read(key)] ?? null;
const writeFlag = (key, enabled) => write(key, enabled ? 'si' : 'no');

const bestKey = (levelName) => `mejor:${levelName}`;

export const storage = {
  getTheme: () => read('tema'),
  setTheme: (theme) => write('tema', theme),
  getLanguage: () => read('idioma'),
  setLanguage: (code) => write('idioma', code),
  getMotion: () => readFlag('animaciones'),
  setMotion: (enabled) => writeFlag('animaciones', enabled),
  /** El entorno decorado alrededor del circuito. */
  getScenery: () => readFlag('fondo'),
  setScenery: (enabled) => writeFlag('fondo', enabled),
  /** El contador de fotogramas por segundo. */
  getFps: () => readFlag('fps'),
  setFps: (enabled) => writeFlag('fps', enabled),
  getDraft: () => read('borrador'),
  setDraft: (text) => write('borrador', text),
  /** Id en "Mis niveles" del borrador abierto, o null si aún no está guardado. */
  getDraftId: () => Number(read('borradorId')) || null,
  setDraftId: (id) => write('borradorId', id ?? ''),
  /** Mejor tiempo de un nivel incluido, o null. */
  getBest: (levelName) => Number(read(bestKey(levelName))) || null,
  /** Guarda el tiempo solo si mejora el anterior. */
  recordTime(levelName, seconds) {
    const best = storage.getBest(levelName);
    if (!best || seconds < best) write(bestKey(levelName), seconds);
  },
};

/** Niveles creados o abiertos desde un enlace. */
export const library = new LevelLibrary(
  () => read('misNiveles'),
  (text) => write('misNiveles', text),
);
