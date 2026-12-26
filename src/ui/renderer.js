/* Dibuja una partida en un lienzo. */
import { CAR, carCenter, carOutline, parkedOutline } from '../game/car.js';
import { bounds, toRadians } from '../game/geometry.js';
import { CONE_RADIUS, isParked } from '../game/simulation.js';
import { LIGHT, tracePolygon } from './drawing.js';
import { CAR_COLORS, PLAYER_COLOR } from './palette.js';

const MARGIN = 8;
const HEIGHT = { wall: 13, car: 10, cone: 18, fallenCone: 5 };
const SHADOW_OPACITY = 0.22;
const DARK = '#171a20';
const GOAL_COLOR = '#00ff7b';
const WAVE_TIME = 0.8;
const CONE_COLOR = '#ff7a1a';

// Las sombras se pintan opacas en una capa aparte, así los solapes no se oscurecen
const shadowLayer = document.createElement('canvas');
const shadows = shadowLayer.getContext('2d');

function fillPolygon(ctx, polygon) {
  tracePolygon(ctx, polygon);
  ctx.fill();
}

function fillRoundRect(ctx, x, y, w, h, radius, color) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = color;
  ctx.fill();
}

function fillCircle(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 7);
  ctx.fillStyle = color;
  ctx.fill();
}

/** Sombra proyectada: el área que barre la base al desplazarse según la altura. */
function castShadow(polygon, height, solid = true) {
  const [dx, dy] = [LIGHT.x * height, LIGHT.y * height];
  const moved = polygon.map(([x, y]) => [x + dx, y + dy]);
  if (solid) {
    fillPolygon(shadows, polygon);
    fillPolygon(shadows, moved);
  }
  polygon.forEach((a, i) => {
    const j = (i + 1) % polygon.length;
    fillPolygon(shadows, [a, polygon[j], moved[j], moved[i]]);
  });
}

/** Silueta de un cono tumbado. */
function fallenOutline({ x, y, angle }) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const points = [[-8, -8], [13, -2], [13, 2], [-8, 8]];
  return points.map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
}

function castConeShadow([x, y]) {
  shadows.beginPath();
  shadows.arc(x, y, CONE_RADIUS, 0, 7);
  shadows.fill();
  // Base redonda que termina en punta
  const height = HEIGHT.cone;
  const angle = Math.atan2(LIGHT.y, LIGHT.x);
  const spread = Math.acos(Math.min(1, CONE_RADIUS / height));
  const edge = (a) => [x + Math.cos(a) * CONE_RADIUS, y + Math.sin(a) * CONE_RADIUS];
  fillPolygon(shadows, [
    edge(angle - spread),
    [x + LIGHT.x * height, y + LIGHT.y * height],
    edge(angle + spread),
  ]);
}

function drawShadows(game, view, effects) {
  const { level, car, fallenCones } = game;
  const { x, y, angle } = carCenter(car);
  shadows.setTransform(1, 0, 0, 1, 0, 0);
  shadows.clearRect(0, 0, shadowLayer.width, shadowLayer.height);
  shadows.setTransform(...view);
  shadows.fillStyle = '#0b0e16';
  castShadow(level.limites, HEIGHT.wall, false); // el borde solo proyecta hacia dentro
  level.paredes.forEach((wall) => castShadow(wall, HEIGHT.wall));
  level.coches.forEach((other) => castShadow(parkedOutline(other), HEIGHT.car));
  castShadow(carOutline(x, y, angle), HEIGHT.car);
  level.conos.forEach((cone, i) => {
    if (fallenCones.has(i)) castShadow(fallenOutline(fallenCone(cone, i, effects)), HEIGHT.fallenCone);
    else castConeShadow(cone);
  });
}

/** "steer" solo se indica en el coche del jugador, el único con ruedas visibles. */
function drawCar(ctx, { x, y, angle }, color, steer) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (steer !== undefined) {
    for (const wheelY of [-20, 20]) {
      ctx.save();
      ctx.translate(25, wheelY);
      ctx.rotate(steer);
      fillRoundRect(ctx, -9, -4, 18, 8, 2, DARK);
      ctx.restore();
    }
  }
  const { length, width, cornerRadius } = CAR;
  fillRoundRect(ctx, -length / 2, -width / 2, length, width, cornerRadius, color);
  fillRoundRect(ctx, 6, -15, 12, 30, 3, DARK);
  ctx.restore();
}

function drawCone(ctx, [x, y]) {
  fillCircle(ctx, x, y, CONE_RADIUS, CONE_COLOR);
  fillCircle(ctx, x, y, 3, '#fff');
}

/** Dónde ha ido a parar un cono caído. Sin efectos, se queda en su sitio. */
const fallenCone = ([x, y], index, effects) => effects?.cones.get(index) ?? { x, y, angle: 0 };

function drawFallenCone(ctx, cone) {
  ctx.save();
  ctx.fillStyle = CONE_COLOR;
  ctx.strokeStyle = CONE_COLOR;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  tracePolygon(ctx, fallenOutline(cone));
  ctx.fill();
  ctx.stroke();
  ctx.translate(cone.x, cone.y);
  ctx.rotate(cone.angle);
  ctx.fillStyle = '#fff'; // la franja
  fillPolygon(ctx, [[0, -6], [5, -4.5], [5, 4.5], [0, 6]]);
  ctx.restore();
}

function drawGoal(ctx, meta, parked) {
  const { x, y, dir, largo, ancho, unSentido } = meta;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(toRadians(dir));
  const fill = `rgba(0,255,120,${parked ? 0.6 : 0.25})`;
  fillRoundRect(ctx, -largo / 2 + 4, -ancho / 2 + 4, largo - 8, ancho - 8, 8, fill);
  ctx.setLineDash([9, 6]);
  ctx.strokeStyle = GOAL_COLOR;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);
  if (unSentido) {
    // Flecha: hacia dónde va el morro
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(2, -12);
    ctx.lineTo(16, 0);
    ctx.lineTo(2, 12);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLines(ctx, lines) {
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const [x1, y1, x2, y2] of lines) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
}

/** Ondas verdes que salen de la plaza y confeti por encima de todo. */
function drawCelebration(ctx, meta, { celebration, confetti }) {
  ctx.save();
  ctx.translate(meta.x, meta.y);
  ctx.rotate(toRadians(meta.dir));
  ctx.strokeStyle = GOAL_COLOR;
  for (const delay of [0, 0.25, 0.5]) {
    const progress = (celebration - delay) / WAVE_TIME;
    if (progress <= 0 || progress >= 1) continue;
    const grow = 50 * progress;
    const [w, h] = [meta.largo + grow * 2, meta.ancho + grow * 2];
    ctx.globalAlpha = 1 - progress;
    ctx.lineWidth = 6 * (1 - progress) + 1;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 8 + grow);
    ctx.stroke();
  }
  ctx.restore();

  for (const { x, y, angle, size, color, life } of confetti) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, life * 2);
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.fillRect(-size / 2, -size / 4, size, size / 2);
    ctx.restore();
  }
}

/** Ajusta los lienzos a su tamaño en pantalla y devuelve la transformación que encaja el nivel. */
function fitView(canvas, level, frame) {
  const box = canvas.getBoundingClientRect();
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const width = Math.round(box.width * ratio);
  const height = Math.round(box.height * ratio);
  for (const target of [canvas, shadowLayer]) {
    if (target.width !== width || target.height !== height) {
      target.width = width;
      target.height = height;
    }
  }
  const inner = frame.getBoundingClientRect();
  const area = bounds(level.limites);
  const [x, y] = [area.x - MARGIN, area.y - MARGIN];
  const [w, h] = [area.w + MARGIN * 2, area.h + MARGIN * 2];
  const scale = Math.min(inner.width / w, inner.height / h) * ratio;
  return [
    scale, 0, 0, scale,
    (inner.left - box.left + inner.width / 2) * ratio - (x + w / 2) * scale,
    (inner.top - box.top + inner.height / 2) * ratio - (y + h / 2) * scale,
  ];
}

/**
 * Dibuja la partida y devuelve la transformación usada (nivel → píxeles del lienzo).
 * @param colors uno de los THEMES
 * @param effects animaciones de la partida; no hacen falta para un dibujo fijo
 * @param frame elemento en cuyo hueco se encaja el nivel, si el lienzo es más grande
 * @param scenery entorno del nivel; sin él, el fondo queda liso
 */
export function drawGame(
  canvas,
  game,
  colors,
  { effects = null, scenery = null, frame = canvas } = {},
) {
  const ctx = canvas.getContext('2d');
  const { level, car, fallenCones, flash } = game;
  const view = fitView(canvas, level, frame);
  drawShadows(game, view, effects);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (scenery) ctx.drawImage(scenery.paint(level, canvas.width, canvas.height, view, colors), 0, 0);
  ctx.setTransform(...view);
  ctx.fillStyle = colors.floor;
  fillPolygon(ctx, level.limites);

  // Pintura del suelo y sombras, recortadas al interior
  ctx.save();
  tracePolygon(ctx, level.limites);
  ctx.clip();
  drawGoal(ctx, level.meta, isParked(game));
  drawLines(ctx, level.lineas);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = SHADOW_OPACITY;
  ctx.drawImage(shadowLayer, 0, 0);
  ctx.restore();

  // Las paredes tienen el color del fondo
  ctx.fillStyle = colors.background;
  level.paredes.forEach((wall) => fillPolygon(ctx, wall));
  level.conos.forEach((cone, i) => {
    if (fallenCones.has(i)) drawFallenCone(ctx, fallenCone(cone, i, effects));
    else drawCone(ctx, cone);
  });
  level.coches.forEach((other, i) => {
    const color = other.color ?? CAR_COLORS[i % CAR_COLORS.length];
    drawCar(ctx, { x: other.x, y: other.y, angle: toRadians(other.dir) }, color);
  });
  drawCar(ctx, carCenter(car), PLAYER_COLOR, car.steer);

  if (flash > 0) {
    // Aviso de choque
    ctx.globalAlpha = Math.min(1, flash * 2);
    tracePolygon(ctx, level.limites);
    ctx.strokeStyle = '#ff4d4f';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (effects?.celebration != null) drawCelebration(ctx, level.meta, effects);
  return view;
}
