/* Punto de entrada: une la partida, los paneles y el bucle de dibujo. */
import { LevelError, formatLevel, parseLevel } from './game/level.js';
import { decodeLevel, isLevelCode } from './game/level-link.js';
import { LEVELS } from './game/levels.js';
import { scoreGame } from './game/score.js';
import { createGame, startIsBlocked, stepGame } from './game/simulation.js';
import {
  centerControls, initControls, input, releaseControls, renderControls, updateControls,
} from './ui/controls.js';
import { initCreator } from './ui/creator.js';
import { $ } from './ui/dom.js';
import { initLanguage, t } from './ui/i18n.js';
import { closePicker, initPicker, isPickerOpen, openPicker } from './ui/level-picker.js';
import { startApp } from './ui/platform.js';
import { drawGame } from './ui/renderer.js';
import { hideResult, initResult, showResult } from './ui/result-dialog.js';
import { storage } from './ui/storage.js';
import { initTheme, themeColors } from './ui/theme.js';

const STEP = 1 / 120; // la física avanza a pasos fijos, sea cual sea la pantalla
const MAX_FRAME = 0.05;

let game;
let levelIndex = 0;
let isCustom = false;

/* ---------- Partida ---------- */

function play(level) {
  game = createGame(level);
  centerControls();
  hideResult();
}

function playBuiltin(index) {
  levelIndex = index;
  isCustom = false;
  play(LEVELS[index]);
  closePanels();
}

function playCustom(level) {
  isCustom = true;
  play(level);
  closePanels();
}

const restart = () => play(game.level);

function finish() {
  const score = scoreGame(game);
  if (!isCustom) storage.recordTime(game.level.nombre, score.total);
  centerControls();
  const isLast = levelIndex === LEVELS.length - 1;
  const nextLabel = isCustom ? 'levels' : isLast ? 'toStart' : 'next';
  showResult(score, game.level.tiempos, t(nextLabel));
}

/* ---------- Paneles ---------- */

const creator = initCreator({ onPlay: playCustom, onClose: showLevels });
const isPanelOpen = () => creator.isOpen() || isPickerOpen();

function closePanels() {
  creator.close();
  closePicker();
}

/** El resultado taparía los paneles: si la partida ha terminado, se deja lista para repetir. */
function leaveGame() {
  if (game.won) restart();
  releaseControls();
}

function showLevels() {
  leaveGame();
  creator.close();
  openPicker(isCustom ? null : levelIndex, playBuiltin);
}

function showCreator(error) {
  leaveGame();
  closePicker();
  if (error) creator.openWithError(error);
  else creator.open();
}

/** Carga el nivel que venga en la dirección de la página, si lo hay. */
async function playFromHash() {
  const code = location.hash.slice(1);
  if (!isLevelCode(code)) return;
  try {
    const level = parseLevel(await decodeLevel(code));
    if (startIsBlocked(level)) throw new LevelError('errStartHit');
    playCustom(level);
  } catch (error) {
    showCreator(error instanceof LevelError ? error : new LevelError('errLinkRead'));
  }
}

/* ---------- Bucle ---------- */

function update(dt) {
  updateControls(dt);
  const { crashed, cones, won } = stepGame(game, input, dt);
  if (crashed) navigator.vibrate?.(80);
  if (cones) navigator.vibrate?.(40);
  if (won) finish();
}

function renderHud() {
  const name = isCustom ? game.level.nombre || t('custom') : `${t('level')} ${levelIndex + 1}`;
  const penalty = game.penalty ? ` +${game.penalty} s` : '';
  $('hud').textContent = `${name} · ${game.time.toFixed(1)} s${penalty}`;
}

function startLoop() {
  let last = performance.now();
  let pending = 0;
  requestAnimationFrame(function frame(now) {
    pending += Math.min(MAX_FRAME, Math.max(0, now - last) / 1000);
    last = now;
    for (; pending >= STEP; pending -= STEP) {
      if (!game.won && !isPanelOpen()) update(STEP);
    }
    renderHud();
    renderControls();
    drawGame($('c'), game, themeColors());
    requestAnimationFrame(frame);
  });
}

/* ---------- Arranque ---------- */

function init() {
  initTheme();
  initLanguage();
  initControls({ isActive: () => !isPanelOpen(), onRestart: restart });
  initPicker({ onClose: closePanels, onCreate: () => showCreator() });
  initResult({
    onAgain: restart,
    onNext: () => (isCustom ? showLevels() : playBuiltin((levelIndex + 1) % LEVELS.length)),
  });
  $('edit').onclick = showLevels;
  $('reset').onclick = () => {
    restart();
    closePanels();
  };
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePanels();
  });
  addEventListener('contextmenu', (e) => {
    if (e.target !== $('json')) e.preventDefault();
  });
  addEventListener('hashchange', playFromHash);
}

function start({ nivel = 0, custom }) {
  playBuiltin(nivel);
  if (custom) {
    try {
      playCustom(parseLevel(custom));
    } catch {
      // El estado guardado ya no es válido: se queda en el nivel incluido
    }
  }
  startLoop();
  playFromHash(); // el nivel del enlace tiene prioridad
}

init();
startApp(
  () => ({ nivel: levelIndex, custom: isCustom ? formatLevel(game.level) : null }),
  start,
);
