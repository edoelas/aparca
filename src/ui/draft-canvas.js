/* Pestaña gráfica del creador: herramientas, lienzo y campos de ajustes. */
import { CAR } from '../game/car.js';
import { bounds, corners, toRadians } from '../game/geometry.js';
import { CONE_RADIUS, createGame } from '../game/simulation.js';
import { $ } from './dom.js';
import { t } from './i18n.js';
import { drawGame, tracePolygon } from './renderer.js';
import { themeColors } from './theme.js';

const ROTATION = 15;
const toolButtons = () => [...$('tools').children];

function strokeSelection(ctx, editor) {
  const { selection, selectedPose: pose, level, pendingWall } = editor;
  if (pose) {
    const { largo, ancho } =
      selection.type === 'meta' ? pose : { largo: CAR.length, ancho: CAR.width };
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
  if (pendingWall) {
    tracePolygon(ctx, pendingWall);
    ctx.stroke();
  }
}

export function initDraftCanvas(editor) {
  const canvas = $('draft');
  let view = null;

  function render() {
    if (!canvas.offsetParent) return; // la pestaña no está a la vista
    view = drawGame(canvas, createGame(editor.level), themeColors());
    const ctx = canvas.getContext('2d');
    ctx.setTransform(...view);
    ctx.strokeStyle = '#ffd400';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    strokeSelection(ctx, editor);
    ctx.setLineDash([]);

    const { tool, selectedPose, selection, level } = editor;
    $('rotL').hidden = $('rotR').hidden = !selectedPose;
    $('oneWay').hidden = selection?.type !== 'meta';
    $('oneWay').setAttribute('aria-pressed', Boolean(level.meta.unSentido));
    $('hint').textContent = t(`hint${tool[0].toUpperCase()}${tool.slice(1)}`);
    for (const b of toolButtons()) b.setAttribute('aria-pressed', b.dataset.tool === tool);
  }

  function fillFields() {
    const { nombre, limites, tiempos } = editor.level;
    const { w, h } = bounds(limites);
    $('fName').value = nombre;
    $('fW').value = w;
    $('fH').value = h;
    $('fW').disabled = $('fH').disabled = !editor.resizable;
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
  for (const b of toolButtons()) b.onclick = act(() => editor.setTool(b.dataset.tool));
  $('rotL').onclick = act(() => editor.rotate(-ROTATION));
  $('rotR').onclick = act(() => editor.rotate(ROTATION));
  $('oneWay').onclick = act(() => editor.toggleOneWay());

  $('fName').oninput = () => editor.rename($('fName').value);
  for (const id of ['fW', 'fH']) {
    $(id).onchange = act(() => {
      editor.resize($('fW').value, $('fH').value);
      fillFields();
    });
  }
  const timeFields = ['fGold', 'fSilver', 'fBronze'];
  for (const id of timeFields) {
    $(id).onchange = () => {
      editor.setTimes(timeFields.map((field) => $(field).value));
      fillFields();
    };
  }
  $('settings').addEventListener('toggle', render);
  addEventListener('resize', render);

  return {
    refresh() {
      fillFields();
      render();
    },
  };
}
