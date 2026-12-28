/* Vista de dibujo del creador: herramientas, lienzo y campos de ajustes. */
import { centerOf, dimensionsOf, getElement, isGoalType } from '../editor/elements.js';
import { findProblem } from '../editor/level-check.js';
import { CITIES } from '../game/cities.js';
import { bounds, corners, toRadians } from '../game/geometry.js';
import { goalsOf } from '../game/goals.js';
import { CONE_RADIUS, createGame } from '../game/simulation.js';
import { $ } from './dom.js';
import { t } from './i18n.js';
import { tracePolygon } from './drawing.js';
import { drawGame } from './renderer.js';
import { themeColors } from './theme.js';

const ROTATION = 15;
const GRID_LINES = 40;
const HINTS = { inicio: 'hintStart', meta: 'hintGoal', plazas: 'hintGoals', coches: 'hintCar', conos: 'hintCone', paredes: 'hintWall' };
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Cuadrícula tenue, para alinear los elementos a ojo. */
function drawGrid(ctx, limits, unit) {
  const { x, y, w, h } = bounds(limits);
  ctx.save();
  tracePolygon(ctx, limits);
  ctx.clip();
  ctx.beginPath();
  for (let i = GRID_LINES; i < w; i += GRID_LINES) {
    ctx.moveTo(x + i, y);
    ctx.lineTo(x + i, y + h);
  }
  for (let j = GRID_LINES; j < h; j += GRID_LINES) {
    ctx.moveTo(x, y + j);
    ctx.lineTo(x + w, y + j);
  }
  ctx.strokeStyle = '#ffffff30';
  ctx.lineWidth = unit;
  ctx.stroke();
  ctx.restore();
}

function strokeSelection(ctx, editor) {
  const { selection, selectedPose: pose, level } = editor;
  if (pose) {
    const { largo, ancho } = dimensionsOf(selection.type, pose);
    tracePolygon(ctx, corners(pose.x, pose.y, toRadians(pose.dir), largo + 8, ancho + 8));
    ctx.stroke();
  } else if (selection?.type === 'paredes') {
    tracePolygon(ctx, level.paredes[selection.index]);
    ctx.stroke();
  } else if (selection?.type === 'conos') {
    ctx.beginPath();
    ctx.arc(...level.conos[selection.index], CONE_RADIUS + 5, 0, 7);
    ctx.stroke();
  }
}

/** Tirador redondo, del mismo tamaño en cualquier pantalla: una flecha curva o una doble. */
function drawHandle(ctx, { kind, point }, center, unit) {
  ctx.save();
  ctx.translate(...point);
  ctx.scale(unit, unit);
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, 7);
  ctx.fillStyle = '#ffd400';
  ctx.fill();
  ctx.strokeStyle = '#171a20';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  if (kind === 'rotate') {
    ctx.arc(0, 0, 5, -0.4, 4.4);
    ctx.moveTo(1.5, -3.5);
    ctx.lineTo(5, -2);
    ctx.lineTo(6.5, -5.5);
  } else {
    // Doble flecha en la diagonal de la esquina
    ctx.scale(Math.sign((point[0] - center[0]) * (point[1] - center[1])) || 1, 1);
    ctx.moveTo(-5, -0.5);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-0.5, -5);
    ctx.moveTo(5, 0.5);
    ctx.lineTo(5, 5);
    ctx.lineTo(0.5, 5);
    ctx.moveTo(-5, -5);
    ctx.lineTo(5, 5);
  }
  ctx.stroke();
  ctx.restore();
}

export function initDraftCanvas(editor) {
  const canvas = $('draft');
  const sizeButtons = document.querySelectorAll('[data-size]');
  let view = null;

  /** Píxeles del lienzo por cada píxel de pantalla. */
  const devicePixels = () => canvas.width / canvas.getBoundingClientRect().width;

  function render() {
    if (!canvas.offsetParent) return; // el dibujo no está a la vista
    view = drawGame(canvas, createGame(editor.level), themeColors(), {
      turn: editor.turn ? editor.turn - 1 : undefined, // la elegida, aunque comparta sitio con otras
    });
    editor.unit = devicePixels() / view[0];
    const ctx = canvas.getContext('2d');
    ctx.setTransform(...view);
    drawGrid(ctx, editor.level.limites, editor.unit);
    const problem = findProblem(editor.level);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ff4d4f';
    for (const outline of problem?.outlines ?? []) {
      tracePolygon(ctx, outline);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffd400';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    strokeSelection(ctx, editor);
    ctx.setLineDash([]);
    for (const handle of editor.handles) {
      const { type } = editor.selection;
      const center = centerOf(type, getElement(editor.level, editor.selection));
      drawHandle(ctx, handle, center, editor.unit);
    }

    const { selection, canRemove } = editor;
    $('oneWay').hidden = !isGoalType(selection?.type);
    $('oneWay').setAttribute('aria-pressed', Boolean(editor.goal.unSentido));
    $('inOrder').hidden = !isGoalType(selection?.type) || !editor.canOrder;
    $('inOrder').setAttribute('aria-pressed', Boolean(editor.level.enOrden));
    $('turnOrder').hidden = !editor.turn;
    if (editor.turn) {
      const total = goalsOf(editor.level).length;
      $('turnNumber').textContent = `${editor.turn} / ${total}`;
      $('turnOrder').firstElementChild.disabled = editor.turn === 1;
      $('turnOrder').lastElementChild.disabled = editor.turn === total;
    }
    $('vehicle').hidden = !editor.vehicle;
    for (const button of $('vehicle').children) {
      button.setAttribute('aria-pressed', button.dataset.vehicle === editor.vehicle);
    }
    $('duplicate').hidden = $('remove').hidden = !canRemove;
    $('hint').textContent = problem
      ? `⚠ ${t(problem.key)}`
      : t(HINTS[selection?.type] ?? 'hintNone');
    $('hint').classList.toggle('warn', problem !== null);
  }

  function fillFields() {
    const { nombre, limites, tiempos } = editor.level;
    const { w, h } = bounds(limites);
    $('fName').value = nombre;
    $('fW').value = w;
    $('fH').value = h;
    for (const control of [$('fW'), $('fH'), ...sizeButtons]) control.disabled = !editor.resizable;
    $('fCity').replaceChildren(...CITIES.map((city) => new Option(t('cities')[city][0], city)));
    $('fCity').value = editor.city;
    $('settingsInfo').textContent = `${w} × ${h}`;
    $('fGold').value = tiempos.oro;
    $('fSilver').value = tiempos.plata;
    $('fBronze').value = tiempos.bronce;
  }

  const toLevel = (e) => {
    const box = canvas.getBoundingClientRect();
    return [
      (((e.clientX - box.left) * canvas.width) / box.width - view[4]) / view[0],
      (((e.clientY - box.top) * canvas.height) / box.height - view[5]) / view[3],
    ];
  };
  /** Ejecuta una acción del editor y redibuja. */
  const act = (action) => (e) => {
    action(e);
    render();
  };

  canvas.addEventListener('pointerdown', act((e) => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    editor.press(toLevel(e));
  }));
  const drag = act((e) => editor.drag(toLevel(e)));
  canvas.addEventListener('pointermove', (e) => {
    if (editor.isDragging) drag(e);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    canvas.addEventListener(type, act(() => editor.release()));
  }
  for (const b of $('tools').children) b.onclick = act(() => editor.add(b.dataset.add));
  $('duplicate').onclick = act(() => editor.duplicate());
  $('remove').onclick = act(() => editor.remove());
  addEventListener('keydown', (e) => {
    if (!canvas.offsetParent || e.target.matches('input, textarea, select')) return;
    if (e.key === 'Delete' || e.key === 'Backspace') editor.remove();
    else if (ARROWS[e.key] && editor.selection) editor.nudge(...ARROWS[e.key]);
    else if (e.key === 'r' && !e.ctrlKey && !e.metaKey) editor.rotate(ROTATION);
    else return;
    e.preventDefault();
    render();
  });
  for (const button of $('vehicle').children) {
    button.onclick = act(() => editor.setVehicle(button.dataset.vehicle));
  }
  $('oneWay').onclick = act(() => editor.toggleOneWay());
  $('inOrder').onclick = act(() => editor.toggleOrder());
  for (const button of $('turnOrder').querySelectorAll('button')) {
    button.onclick = act(() => editor.moveTurn(Number(button.dataset.turn)));
  }

  $('fCity').onchange = () => editor.setCity($('fCity').value);
  $('fName').oninput = () => editor.rename($('fName').value);
  /** Al cambiar cualquiera de los campos, aplica todos y muestra los valores ya corregidos. */
  function bindFields(ids, apply) {
    for (const id of ids) {
      $(id).onchange = act(() => {
        apply(...ids.map((field) => $(field).value));
        fillFields();
      });
    }
  }
  bindFields(['fW', 'fH'], (w, h) => editor.resize(w, h));
  bindFields(['fGold', 'fSilver', 'fBronze'], (...times) => editor.setTimes(times));
  for (const button of sizeButtons) {
    button.onclick = () => {
      const field = $(button.dataset.size);
      field.value = Number(field.value) + Number(button.dataset.by);
      field.onchange();
    };
  }

  // Cambia de tamaño con la ventana, los ajustes o los mensajes: sin redibujar saldría deformado
  new ResizeObserver(render).observe(canvas);

  return {
    refresh() {
      fillFields();
      render();
    },
  };
}
