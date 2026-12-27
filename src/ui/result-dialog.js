import { MEDALS } from '../game/score.js';
import { $ } from './dom.js';
import { t } from './i18n.js';
import { MEDAL_COLORS, NO_MEDAL_COLOR } from './palette.js';

const STAR =
  'M44 47l4.400 9.900 10.800 1.100-8.100 7.200 2.300 10.600L44 70.400l-9.400 5.400 2.300-10.600-8.100-7.200 10.800-1.100z';
const DASH = 'M32 60h24v5H32z';

const medalImage = (medal) => `
<svg class="medal" viewBox="0 0 88 100" aria-hidden="true">
  <path d="M18 0h20l14 38H34zM70 0H50L36 38h18z" fill="#e5484d"/>
  <circle cx="47" cy="66" r="30" fill="#0004"/>
  <circle cx="44" cy="62" r="30" fill="${MEDAL_COLORS[medal] ?? NO_MEDAL_COLOR}"/>
  <circle cx="44" cy="62" r="22" fill="none" stroke="#fff8" stroke-width="3"/>
  <path d="${medal ? STAR : DASH}" fill="#fff"/>
</svg>`;

const goal = (medal, seconds, won) => `
<div style="--m:${MEDAL_COLORS[medal]}" class="${won ? 'won' : ''}">
  <i style="background:${MEDAL_COLORS[medal]}"></i>${t('medals')[medal][0]}<b>≤ ${seconds} s</b>
</div>`;

/** Si se ha superado el reto o cuánto falta. Hay que mejorar el tiempo: igualarlo no basta. */
function challengeText(total, challenge) {
  if (challenge === null) return '';
  const left = Math.max(0.1, total - challenge + 0.1);
  const text = total < challenge ? t('challengeWon') : t('challengeLost').replace('{n}', left.toFixed(1));
  return `<p class="challenge">${text}</p>`;
}

/** Todo lo que se inserta son números ya validados o textos propios, nunca texto del nivel. */
export function showResult(score, times, { nextLabel, challenge = null, reward = [], isReplay = false }) {
  $('msg').innerHTML = `${medalImage(score.medal)}
<h2>${isReplay ? t('replay') : score.medal ? t('medals')[score.medal][1] : t('noMedal')}</h2>
<div id="total">${score.total.toFixed(1)} s</div>
${challengeText(score.total, challenge)}
${reward.map((line) => `<p class="reward">${line}</p>`).join('')}
<table>
  <tr><td>${t('driving')}</td><td>${score.driving.toFixed(1)} s</td></tr>
  <tr><td>${t('cones')} × ${score.cones}</td><td>+${score.conePenalty} s</td></tr>
  <tr><td>${t('crashes')} × ${score.crashes}</td><td>+${score.crashPenalty} s</td></tr>
</table>
<div class="goals">${MEDALS.map((m) => goal(m, times[m], m === score.medal)).join('')}</div>`;
  $('next').firstElementChild.textContent = nextLabel;
  const again = $('again').firstElementChild;
  again.dataset.t = isReplay ? 'watchAgain' : 'again';
  again.textContent = t(again.dataset.t);
  $('challenge').hidden = isReplay;
  $('win').hidden = false;
}

export const isResultOpen = () => !$('win').hidden;
export const hideResult = () => ($('win').hidden = true);

export function initResult({ onAgain, onNext, onChallenge }) {
  $('challenge').onclick = onChallenge;
  $('again').onclick = onAgain;
  $('next').onclick = onNext;
}
