/* Compartir la partida abierta. El enlace se prepara al empezar el nivel, porque los navegadores solo
   dejan copiar en el mismo toque y comprimir el nivel lleva un instante. */
import { formatLevel } from '../game/level.js';
import { encodeLevel } from '../game/level-link.js';
import { $ } from './dom.js';
import { t } from './i18n.js';
import { showToast } from './toast.js';

const SHARE_URL = 'https://edoelas.github.io/aparca/'; // dónde se sirve el juego

let current = null; // nivel del que es el enlace
let link = '';

export const linkTo = async (level) => `${SHARE_URL}#${await encodeLevel(formatLevel(level))}`;

export async function prepareShare(level) {
  if (level === current) return; // solo se ha reiniciado
  current = level;
  link = '';
  const ready = await linkTo(level);
  if (level === current) link = ready;
}

async function copy() {
  if (!link) return;
  try {
    await navigator.clipboard.writeText(link);
    showToast(t('shared'));
  } catch {
    prompt(t('copyLink'), link); // sin permiso para copiar: al menos se puede hacer a mano
  }
}

export function initShare() {
  $('share').onclick = copy;
}
