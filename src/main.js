/* Punto de entrada: une la partida, los paneles y el bucle de dibujo. */
import { CarCamera } from './game/camera.js';
import { blendCars, carCenter } from './game/car.js';
import { LevelError, formatLevel, parseLevel } from './game/level.js';
import { decodeLevel, decodeReplay, isLevelCode, splitLink } from './game/level-link.js';
import { LEVELS, cityOf } from './game/levels.js';
import { isProgressCode } from './game/progress.js';
import { quantize } from './game/replay.js';
import { medalInReach, scoreGame } from './game/score.js';
import { createGame, startIsBlocked, stepGame } from './game/simulation.js';
import { Scenery, drawCity } from './scenery/scenery.js';
import { hasScenery, initBackground } from './ui/background.js';
import { hasTurningCamera, initCamera } from './ui/camera.js';
import {
  centerControls, initControls, input, releaseControls, renderControls, updateControls,
} from './ui/controls.js';
import { initCreator } from './ui/creator.js';
import { $, setText } from './ui/dom.js';
import { Effects } from './ui/effects.js';
import { countFrame, initFps } from './ui/fps.js';
import { currentGhost, finishGhost, initGhost, recordGhost, startGhost } from './ui/ghost.js';
import { initLanguage, levelName, ownName, t } from './ui/i18n.js';
import { closePicker, initPicker, isPickerOpen } from './ui/level-picker.js';
import { hasMotion, initMotion } from './ui/motion.js';
import { closeOptions, initOptions, isOptionsOpen, openOptions } from './ui/options.js';
import { MEDAL_COLORS, NO_MEDAL_COLOR } from './ui/palette.js';
import { clearHash, startApp } from './ui/platform.js';
import {
  describeReward, initProgress, isOpen, renderPoints, restoreProgress, winMedal,
} from './ui/progress.js';
import { drawGame } from './ui/renderer.js';
import {
  initReplay, isWatching, matchesOriginal, nextInput, prepareReplay, recordInput, resetReplay, setWatched,
} from './ui/replay.js';
import { hideResult, initResult, isResultOpen, showResult } from './ui/result-dialog.js';
import { copyLink, initShare, prepareShare } from './ui/share.js';
import { library, openLevel, storage } from './ui/storage.js';
import { showToast } from './ui/toast.js';
import { initTheme, themeColors, themeName } from './ui/theme.js';

const STEP = 1 / 120; // la física avanza a pasos fijos, sea cual sea la pantalla
const MAX_FRAME = 0.05;
const CELEBRATION_TIME = 1.1; // segundos que se ve antes de mostrar el resultado

const effects = new Effects({ isStill: () => !hasMotion() });
const scenery = new Scenery();
const camera = new CarCamera();

let game;
let previousCar; // el coche un paso antes, para dibujarlo en el punto exacto entre los dos
let score = null; // se rellena al aparcar, hasta que se muestra el resultado
let reward = []; // puntos y niveles conseguidos con ese resultado
let levelIndex = 0;
let isCustom = false;
let customId = null; // su id en "Mis niveles"
let challenge = null; // segundos que hay que mejorar, si el nivel viene de un reto
let lastTotal = null; // resultado del último intento terminado
let isDraft = false; // nivel propio que se está probando desde el editor

/* ---------- Partida ---------- */

/** Con qué se guarda el fantasma: el número de un nivel propio o el nombre de uno del juego. */
const ghostId = () => (isCustom ? customId : game.level.nombre);

function play(level) {
  game = createGame(level);
  previousCar = { ...game.car };
  prepareShare(level);
  resetReplay();
  startGhost(ghostId(), level);
  effects.reset();
  camera.reset();
  score = null;
  centerControls();
  hideResult();
}

/** Mientras se prueba un borrador, el botón de niveles lleva de vuelta al editor. */
function setDraftMode(active) {
  isDraft = active;
  $('edit').dataset.t = active ? 'backToEditor' : 'levels';
  $('edit').textContent = t($('edit').dataset.t);
}

/** Apunta el nivel y el reto abiertos, para volver a ellos si se recarga la página. */
function rememberLevel() {
  openLevel.set({ ...(isCustom ? { id: customId } : { name: game.level.nombre }), challenge });
}

function playBuiltin(index) {
  const city = cityOf(LEVELS[index]);
  if (game && city !== cityOf(game.level)) showToast(t('cities')[city].join(' · '));
  levelIndex = index;
  isCustom = false;
  challenge = null;
  setWatched(null);
  setDraftMode(false);
  play(LEVELS[index]);
  rememberLevel();
  closePanels();
}

function playCustom(level, id, fromEditor = false) {
  isCustom = true;
  challenge = null;
  setWatched(null);
  customId = id;
  setDraftMode(fromEditor);
  play(level);
  rememberLevel();
  closePanels();
}

/** Vuelve a empezar la partida o, si se está viendo una, la repetición. */
const restart = () => play(game.level);

/** Deja de ver la repetición y pasa a jugar el nivel. */
function takeOver() {
  setWatched(null);
  restart();
}

/** Quien abre el enlace no ha hecho esa partida: no cuenta para sus récords ni sus medallas. */
function finishReplay() {
  if (!matchesOriginal(score.total)) showToast(t('replayDiffers'));
  reward = [];
}

function finish(goal) {
  score = scoreGame(game);
  lastTotal = score.total;
  if (isWatching()) finishReplay();
  else saveResult();
  centerControls();
  effects.celebrate(goal, [MEDAL_COLORS[score.medal] ?? NO_MEDAL_COLOR, '#fff', '#00ff7b']);
}

function saveResult() {
  finishGhost(ghostId(), game.level, score.total);
  prepareReplay(score.total);
  if (isCustom) {
    library.recordTime(customId, score.total);
    reward = [];
  } else {
    storage.recordTime(game.level.nombre, score.total);
    reward = describeReward(winMedal(game.level, score.medal), nextIndex());
  }
}

/** Mejor tiempo en el nivel abierto, o null. */
const getBest = () =>
  isCustom ? (library.get(customId)?.best ?? null) : storage.getBest(game.level.nombre);

const nextIndex = () => (levelIndex + 1) % LEVELS.length;
/** Tras un nivel propio, o si el siguiente está bloqueado, se vuelve al lugar desde el que se eligió. */
const hasNext = () => !isCustom && isOpen(nextIndex());

function showScore() {
  const isReplay = isWatching();
  const next = nextIndex() ? 'next' : 'toStart';
  const label = isReplay ? 'takeOver' : hasNext() ? next : $('edit').dataset.t;
  showResult(score, game.level.tiempos, { nextLabel: t(label), challenge: isReplay ? null : challenge, reward, isReplay });
  score = null;
}

/* ---------- Paneles ---------- */

const creator = initCreator({
  onPlay: (level, id) => playCustom(level, id, true),
  onClose: showLevels,
});
const openPicker = initPicker({
  drawCity(canvas, city) {
    if (hasScenery()) drawCity(canvas, city, themeName());
  },
  onSelect: playBuiltin,
  onSelectOwn: (id) => playCustom(library.get(id).level, id),
  onEdit(id) {
    closePicker();
    creator.openLevel(id);
  },
  onDelete(id) {
    creator.remove(id);
    storage.removeGhost(id);
  },
  onClose: closePanels,
  onCreate: () => showCreator(),
});
const isPanelOpen = () => creator.isOpen() || isPickerOpen() || isOptionsOpen();

function closePanels() {
  creator.close();
  closePicker();
  closeOptions();
}

/** El resultado taparía los paneles: si la partida ha terminado, se deja lista para repetir. */
function leaveGame() {
  if (game.won) restart();
  releaseControls();
}

function showLevels() {
  leaveGame();
  creator.close();
  openPicker(isCustom ? { id: customId } : { index: levelIndex });
}

function showCreator(error) {
  leaveGame();
  closePicker();
  if (error) creator.openWithError(error);
  else creator.open();
}

/** Vuelve al lugar desde el que se eligió el nivel. */
const goBack = () => (isDraft ? showCreator() : showLevels());

function playNext() {
  if (isWatching()) takeOver();
  else if (hasNext()) playBuiltin(nextIndex());
  else goBack();
}

/** ¿Es el mismo nivel? Los tiempos de las medallas pueden haber cambiado desde que se compartió. */
const isSameLevel = (level, other) => formatLevel({ ...level, tiempos: other.tiempos }) === formatLevel(other);

/** Carga el nivel o recupera el progreso que venga en la dirección de la página, si lo hay. */
async function playFromHash() {
  const text = location.hash.slice(1);
  if (isProgressCode(text)) {
    restoreProgress(text);
    clearHash();
    if (isPickerOpen()) showLevels();
    return;
  }
  const { code, challenge: rivalTime, replay: replayCode } = splitLink(text);
  if (!isLevelCode(code)) return;
  try {
    const level = parseLevel(await decodeLevel(code));
    if (startIsBlocked(level)) throw new LevelError('errStartHit');
    const replay = replayCode && (await decodeReplay(replayCode));
    // Los niveles del juego se abren como tales, sin copiarlos en "Mis niveles"
    const builtin = LEVELS.findIndex((other) => isSameLevel(level, other));
    if (builtin >= 0) playBuiltin(builtin);
    else playCustom(level, library.add(level));
    if (rivalTime) {
      challenge = rivalTime;
      rememberLevel();
      showToast(`${t('challengeTime')}: ${rivalTime.toFixed(1)} s`);
    }
    if (replay) {
      setWatched(replay);
      restart();
      showToast(`${t('replay')}: ${replay.total.toFixed(1)} s`);
    }
    clearHash();
  } catch (error) {
    showCreator(error instanceof LevelError ? error : new LevelError('errLinkRead'));
  }
}

/* ---------- Bucle ---------- */

/** Los mandos de este paso: los del jugador, que se graban, o los de la repetición. */
function readInput(dt) {
  if (!isWatching()) {
    updateControls(dt);
    const controls = quantize(input);
    recordInput(game, controls);
    return controls;
  }
  const controls = nextInput();
  if (controls) return Object.assign(input, controls); // también se ven en los deslizadores
  // Se han acabado los mandos y no ha aparcado: es de una versión con otra física
  showToast(t('replayDiffers'));
  takeOver();
  return input;
}

function update(dt) {
  const { crashed, cones, parked, gone, won } = stepGame(game, readInput(dt), dt);
  if (!isWatching()) recordGhost(game);
  effects.leave(gone);
  if (crashed) navigator.vibrate?.(80);
  if (cones) navigator.vibrate?.(40);
  if (won) finish(parked);
  else if (parked) {
    effects.park(parked);
    centerControls(); // el coche siguiente sale con todo en reposo
  }
}

function renderHud() {
  renderPoints();
  const builtinTitle = `${levelIndex + 1}. ${levelName(LEVELS[levelIndex])}`;
  setText($('levelTitle'), isCustom ? ownName(game.level, customId) : builtinTitle);
  const penalty = game.penalty ? ` +${game.penalty} s` : '';
  setText($('hud'), `${game.time.toFixed(1)} s${penalty}`);

  const total = game.goals.length;
  $('turn').hidden = total === 1;
  const turn = Math.min(game.taken.size + 1, total);
  setText($('turn'), t('carTurn').replace('{n}', turn).replace('{total}', total));

  $('rival').hidden = challenge === null;
  if (challenge !== null) setText($('rival'), `${t('challengeTime')}: ${challenge.toFixed(1)} s`);

  const { medal, left } = medalInReach(game);
  const [disc, text] = $('medal').children;
  disc.style.background = MEDAL_COLORS[medal] ?? NO_MEDAL_COLOR;
  setText(text, medal ? `${t('medals')[medal][0]} · ${left.toFixed(1)} s` : t('outOfTime'));
}

function startLoop() {
  let last = performance.now();
  let pending = 0;
  const drawScenery = (ctx, view, reach) =>
    scenery.draw(ctx, game.level, view, themeName(), cityOf(game.level), reach);
  requestAnimationFrame(function frame(now) {
    const elapsed = Math.min(MAX_FRAME, Math.max(0, now - last) / 1000);
    pending += elapsed;
    last = now;
    for (; pending >= STEP; pending -= STEP) {
      previousCar = { ...game.car };
      if (!game.won && !isPanelOpen()) update(STEP);
    }
    if (!isPanelOpen()) {
      effects.update(game, elapsed);
      if (score && (!hasMotion() || effects.celebration > CELEBRATION_TIME)) showScore();
    }
    countFrame(now);
    renderHud();
    renderControls();
    // La pantalla casi nunca coincide con un paso de la física: se dibuja lo que toca entre los dos últimos.
    // Sin esto, el coche iría a tirones en las pantallas que no son de 60 o 120 Hz.
    const car = blendCars(previousCar, game.car, pending / STEP);
    drawGame($('c'), game, themeColors(), {
      car,
      effects,
      ghost: isWatching() ? null : currentGhost(game, STEP - pending),
      camera: hasTurningCamera() ? camera.follow(carCenter(car), elapsed, !hasMotion()) : null,
      frame: $('c').parentElement,
      drawBackground: hasScenery() ? drawScenery : null,
    });
    requestAnimationFrame(frame);
  });
}

/* ---------- Arranque ---------- */

function init() {
  initTheme();
  initMotion();
  initBackground();
  initCamera();
  initFps();
  initGhost();
  initLanguage();
  initOptions();
  initShare({ getBest });
  initProgress();
  initReplay({ onTakeOver: takeOver });
  initControls({ isActive: () => !isPanelOpen(), onRestart: restart });
  initResult({
    onAgain: restart,
    onNext: playNext,
    onChallenge: () => copyLink(lastTotal),
  });
  $('edit').onclick = goBack;
  $('openOptions').onclick = () => {
    releaseControls();
    openOptions(); // la partida queda en pausa
  };
  $('reset').onclick = () => {
    restart();
    closePanels();
  };
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePanels();
    // Con un botón del resultado enfocado, espacio lo pulsa, como en cualquier página
    if (e.key === ' ' && isResultOpen() && !e.target.closest('#win button')) {
      e.preventDefault();
      if (!e.repeat) playNext();
    }
  });
  addEventListener('contextmenu', (e) => {
    if (e.target !== $('json')) e.preventDefault();
  });
  addEventListener('hashchange', playFromHash);
}

/** Sigue en el nivel que estaba abierto antes de recargar o, si no lo hay, empieza por el primero. */
function resumeLevel() {
  const last = openLevel.get();
  const own = last?.id && library.get(last.id);
  if (own) playCustom(own.level, own.id);
  else playBuiltin(Math.max(0, LEVELS.findIndex(({ nombre }) => nombre === last?.name)));
  if (Number.isFinite(last?.challenge) && (own || last.name)) {
    challenge = last.challenge;
    rememberLevel();
  }
}

function start({ nivel, custom }) {
  if (nivel === undefined) resumeLevel();
  else playBuiltin(nivel);
  if (custom) {
    try {
      const level = parseLevel(custom);
      playCustom(level, library.add(level));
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
