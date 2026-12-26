/* Iluminación nocturna del entorno. Se prepara un mapa de luz (la luz ambiente más la de cada farola,
   sin lo que tapan casas y árboles) y se multiplica por el dibujo: así cada superficie se aclara con
   su propio color. */
import { tracePolygon } from '../ui/drawing.js';

const REACH = 230;
const BRIGHTNESS = 0.62;
const DETAIL = 1 / 3; // el mapa es más pequeño: al ampliarlo, los bordes de las sombras quedan suaves

function layer(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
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

/** Quita la luz que queda detrás del segmento de "a" a "b", visto desde la farola. */
function blockLight(ctx, lamp, a, b) {
  const away = ([x, y]) => {
    const distance = Math.hypot(x - lamp.x, y - lamp.y) || 1;
    const stretch = (REACH * 4) / distance;
    return [x + (x - lamp.x) * stretch, y + (y - lamp.y) * stretch];
  };
  tracePolygon(ctx, [a, b, away(b), away(a)]);
  ctx.fill();
}

function castShadows(ctx, lamp, houses, plants) {
  for (const { x, y, w, h } of houses) {
    if (Math.hypot(x - lamp.x, y - lamp.y) > REACH + Math.hypot(w, h) / 2) continue;
    const [left, top, right, bottom] = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
    const corners = [[left, top], [right, top], [right, bottom], [left, bottom]];
    corners.forEach((corner, i) => blockLight(ctx, lamp, corner, corners[(i + 1) % 4]));
  }
  for (const { x, y, radius, kind } of plants) {
    const distance = Math.hypot(x - lamp.x, y - lamp.y);
    if (kind !== 'tree' || distance > REACH + radius) continue;
    // Por el centro de la copa: la mitad que mira a la farola queda iluminada
    const [nx, ny] = [(-(y - lamp.y) / distance) * radius, ((x - lamp.x) / distance) * radius];
    blockLight(ctx, lamp, [x + nx, y + ny], [x - nx, y - ny]);
  }
}

/** @param view transformación del nivel a píxeles de "target" */
export function paintLight(target, view, { lamps, houses, plants }, { ambient, lamp: color }) {
  const { width, height } = target.canvas;
  const [w, h] = [Math.ceil(width * DETAIL), Math.ceil(height * DETAIL)];
  const map = layer(w, h);
  const beam = layer(w, h); // la luz de una sola farola
  map.fillStyle = ambient;
  map.fillRect(0, 0, w, h);
  map.globalCompositeOperation = 'lighter';
  const smallView = view.map((value) => value * DETAIL);

  for (const lamp of lamps) {
    beam.setTransform(1, 0, 0, 1, 0, 0);
    beam.clearRect(0, 0, w, h);
    beam.setTransform(...smallView);
    beam.fillStyle = lampGradient(beam, lamp, color);
    beam.fillRect(lamp.x - REACH, lamp.y - REACH, REACH * 2, REACH * 2);
    beam.globalCompositeOperation = 'destination-out';
    beam.fillStyle = '#000';
    castShadows(beam, lamp, houses, plants);
    beam.globalCompositeOperation = 'source-over';
    map.drawImage(beam.canvas, 0, 0);
  }

  target.save();
  target.setTransform(1, 0, 0, 1, 0, 0);
  target.globalCompositeOperation = 'multiply';
  target.drawImage(map.canvas, 0, 0, w / DETAIL, h / DETAIL);
  target.restore();
}
