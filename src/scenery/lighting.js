/* Iluminación del entorno ya dibujado. De día solo hay sol. De noche se prepara un mapa de luz, con la
   de la luna y la de cada farola, y se multiplica por el dibujo: así cada superficie se aclara con su
   propio color, y donde alumbra una farola se borran las sombras de la luna. */
import { LIGHT } from '../ui/drawing.js';
import { lampLight, paintShadows, sunLight } from './shadows.js';

const REACH = 230;
const LAMP_HEIGHT = 24; // más que un árbol y menos que una casa
const BRIGHTNESS = 0.62;
const DETAIL = 1 / 3; // el mapa es más pequeño: al ampliarlo, los bordes de las sombras quedan suaves

function layer(width, height) {
  return Object.assign(document.createElement('canvas'), { width, height }).getContext('2d');
}

/** La luz cae deprisa cerca de la farola y se apaga poco a poco hasta su alcance. */
function lampGradient(ctx, { x, y }, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, REACH);
  for (let i = 0; i <= 10; i++) {
    const distance = i / 10;
    const strength = (1 - distance ** 2) ** 2 / (1 + 6 * distance ** 2);
    gradient.addColorStop(distance, `rgba(${color},${(BRIGHTNESS * strength).toFixed(3)})`);
  }
  return gradient;
}

/** Sombras de la luz lejana, del color indicado. */
function skyShadows(width, height, view, volumes, color) {
  const mask = layer(width, height);
  mask.setTransform(...view);
  paintShadows(mask, volumes, sunLight(LIGHT));
  mask.setTransform(1, 0, 0, 1, 0, 0);
  mask.globalCompositeOperation = 'source-in';
  mask.fillStyle = color;
  mask.fillRect(0, 0, width, height);
  return mask.canvas;
}

const isNear = ({ x, y }, { outline }) =>
  outline.some(([px, py]) => Math.hypot(px - x, py - y) < REACH * 1.5);

/** Suma al mapa la luz de una farola, sin lo que le tapan los volúmenes de alrededor. */
function addLamp(map, scale, [left, top], lamp, volumes, color) {
  const size = Math.ceil(REACH * 2 * scale);
  const corner = [lamp.x * scale + left - size / 2, lamp.y * scale + top - size / 2].map(Math.round);
  if (corner[0] > map.canvas.width || corner[1] > map.canvas.height || corner.some((at) => at < -size)) return;
  const view = [scale, 0, 0, scale, left - corner[0], top - corner[1]];
  const beam = layer(size, size);
  beam.setTransform(...view);
  beam.fillStyle = lampGradient(beam, lamp, color);
  beam.fillRect(lamp.x - REACH, lamp.y - REACH, REACH * 2, REACH * 2);

  const mask = layer(size, size);
  mask.setTransform(...view);
  paintShadows(mask, volumes.filter((volume) => isNear(lamp, volume)), lampLight(lamp, LAMP_HEIGHT));
  beam.setTransform(1, 0, 0, 1, 0, 0);
  beam.globalCompositeOperation = 'destination-out';
  beam.drawImage(mask.canvas, 0, 0);
  map.drawImage(beam.canvas, ...corner);
}

/**
 * @param view transformación del nivel a píxeles de "target"
 * @param volumes todo lo que da sombra (véase shadows.js)
 * @param colors { shadow, night }; sin "night" es de día
 */
export function paintLighting(target, view, { volumes, lamps }, { shadow, night }) {
  const { width, height } = target.canvas;
  target.save();
  target.setTransform(1, 0, 0, 1, 0, 0);
  if (!night) {
    target.drawImage(skyShadows(width, height, view, volumes, shadow), 0, 0);
    target.restore();
    return;
  }
  const [w, h] = [Math.ceil(width * DETAIL), Math.ceil(height * DETAIL)];
  const [scale, , , , left, top] = view.map((value) => value * DETAIL);
  const map = layer(w, h);
  map.fillStyle = night.ambient;
  map.fillRect(0, 0, w, h);
  map.drawImage(skyShadows(w, h, [scale, 0, 0, scale, left, top], volumes, shadow), 0, 0);
  map.globalCompositeOperation = 'lighter';
  for (const lamp of lamps) addLamp(map, scale, [left, top], lamp, volumes, night.lamp);
  target.globalCompositeOperation = 'multiply';
  target.drawImage(map.canvas, 0, 0, w / DETAIL, h / DETAIL);
  target.restore();
}
