/* Mandos: dos deslizadores táctiles y el teclado, que mueve esos mismos deslizadores. */
import { clamp } from '../game/geometry.js';
import { pressKey } from '../game/keys.js';
import { $ } from './dom.js';

const KEYS = {
  ArrowUp: 'forward', ArrowDown: 'reverse', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'forward', s: 'reverse', a: 'left', d: 'right',
};
/** También con las mayúsculas activadas. */
const actionOf = ({ key }) => KEYS[key] ?? KEYS[key.toLowerCase()];
const SLIDER_NOTCHES = 60; // con más detalle no se nota, y el enlace de la repetición sería más largo
const THUMB = 60; // píxeles que ocupa el tirador, con sus márgenes

const pressed = { forward: 0, reverse: 0, left: 0, right: 0 };
const keyDriven = { steer: false, speed: false };

/** Posición de los mandos, de -1 a 1. */
export const input = { steer: 0, speed: 0 };

export function centerControls() {
  input.steer = 0;
  input.speed = 0;
}

export function releaseControls() {
  for (const key in pressed) pressed[key] = 0;
  centerControls();
}

function applyKeys(axis, direction, dt) {
  if (direction) {
    input[axis] = pressKey(axis, input[axis], direction, dt);
    keyDriven[axis] = true;
  } else if (keyDriven[axis]) {
    input[axis] = 0; // al soltar, vuelve a neutro
    keyDriven[axis] = false;
  }
}

/** Aplica las teclas pulsadas durante "dt" segundos. */
export function updateControls(dt) {
  applyKeys('steer', pressed.right - pressed.left, dt);
  applyKeys('speed', pressed.forward - pressed.reverse, dt);
}

export function renderControls() {
  const position = (value) => `calc(${THUMB / 2}px + ${(value + 1) / 2} * (100% - ${THUMB}px))`;
  $('steer').firstElementChild.style.left = position(input.steer);
  $('speed').firstElementChild.style.top = position(-input.speed);
}

/** Arrastre relativo al punto de toque; al soltar, vuelta a neutro. */
function initSlider(axis, vertical) {
  const element = $(axis);
  const coordinate = (e) => (vertical ? -e.clientY : e.clientX);
  let drag = null;
  element.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    element.setPointerCapture(e.pointerId);
    element.classList.add('on');
    const travel = ((vertical ? element.clientHeight : element.clientWidth) - THUMB) / 2;
    drag = { id: e.pointerId, from: coordinate(e), travel: Math.max(travel, 60) };
  });
  element.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return;
    const value = clamp((coordinate(e) - drag.from) / drag.travel);
    input[axis] = Math.round(value * SLIDER_NOTCHES) / SLIDER_NOTCHES;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    element.addEventListener(type, (e) => {
      if (drag?.id !== e.pointerId) return;
      drag = null;
      element.classList.remove('on');
      input[axis] = 0;
    });
  }
}

/** @param isActive indica si el teclado conduce (no hay ningún panel abierto) */
export function initControls({ isActive, onRestart }) {
  initSlider('steer', false);
  initSlider('speed', true);
  // Portátiles con pantalla táctil: muestra los deslizadores en cuanto se toca
  addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') document.documentElement.classList.add('touch');
  });
  addEventListener('keydown', (e) => {
    if (!isActive()) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return; // atajos del navegador, como Ctrl+R
    const action = actionOf(e);
    if (action) {
      e.preventDefault();
      pressed[action] = 1;
    }
    if (e.key.toLowerCase() === 'r') onRestart();
  });
  addEventListener('keyup', (e) => {
    const action = actionOf(e);
    if (action) pressed[action] = 0;
  });
  addEventListener('blur', () => {
    for (const key in pressed) pressed[key] = 0;
  });
}
