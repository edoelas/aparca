/* Compartir la partida abierta, con el tiempo que hay que superar si ya se ha aparcado. El enlace se prepara al empezar el nivel, porque los navegadores solo
   dejan copiar en el mismo toque y comprimir el nivel lleva un instante. */
import { formatLevel } from '../game/level.js';
import { addChallenge, encodeLevel } from '../game/level-link.js';
import { $ } from './dom.js';
import { t } from './i18n.js';
import { showToast } from './toast.js';

export const SHARE_URL = 'https://edoelas.github.io/aparca/'; // dónde se sirve el juego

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

export async function copyText(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(message);
  } catch {
    prompt(t('copyLink'), text); // sin permiso para copiar: al menos se puede hacer a mano
  }
}

/** @param seconds tiempo con el que se reta a quien abra el enlace, o null */
export async function copyLink(seconds = null) {
  if (!link) return;
  const hasTime = seconds !== null;
  const text = hasTime ? addChallenge(link, seconds) : link;
  await copyText(text, hasTime ? t('sharedTime').replace('{n}', seconds.toFixed(1)) : t('shared'));
}

/** @param getBest devuelve el mejor tiempo en el nivel abierto, o null */
export function initShare({ getBest }) {
  $('share').onclick = () => copyLink(getBest());
}
