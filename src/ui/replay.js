/* Repetición de una partida: graba los mandos mientras se juega, los comparte en un enlace y los vuelve a
   aplicar cuando se abre uno. */
import { addReplay } from '../game/level-link.js';
import { canShare, recordStep } from '../game/replay.js';
import { $ } from './dom.js';
import { t } from './i18n.js';
import { copyText, currentLink } from './share.js';

let watched = null; // la repetición que se está viendo
let position = 0;
let samples = []; // mandos de la partida actual
let link = '';

export const isWatching = () => watched !== null;

/** Al abrir un enlace con repetición, o con null, al ponerse a jugar. */
export function setWatched(replay) {
  watched = replay;
  $('takeOver').hidden = !replay;
}

/** Al empezar o reiniciar la partida. */
export function resetReplay() {
  position = 0;
  samples = [];
  link = '';
  $('shareReplay').hidden = true;
}

export const recordInput = (game, input) => recordStep(samples, input, game);

/** Los mandos del siguiente paso, o null si ya no quedan. */
export function nextInput() {
  // Un momento más, en reposo, para que el juego dé por aparcado el coche
  if (position > watched.samples.length + 120) return null;
  return watched.samples[position++] ?? { steer: 0, speed: 0 };
}

/** ¿Ha acabado la repetición con el mismo tiempo que la partida original? */
export const matchesOriginal = (total) => Math.abs(total - watched.total) < 0.05;

/** Prepara el enlace al terminar, porque los navegadores solo dejan copiar en el mismo toque. */
export async function prepareReplay(total) {
  const recorded = samples;
  if (!canShare(recorded)) return;
  const ready = await addReplay(currentLink(), { samples: recorded, total });
  if (recorded !== samples) return; // ya se ha empezado otra partida
  link = ready;
  $('shareReplay').hidden = false;
}

export function initReplay({ onTakeOver }) {
  $('shareReplay').onclick = () => copyText(link, t('replayCopied'));
  $('takeOver').onclick = onTakeOver;
}
