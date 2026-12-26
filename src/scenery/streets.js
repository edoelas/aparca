/* Dibujo de los caminos y, en las ciudades con "isRoad", de las calles con sus marcas. */
import { fillPolygon } from './shapes.js';

const CORNER = 60; // lo que se abre un cruce en las esquinas
const STRIPE = 9;

function strokeLine(ctx, from, to, width, color, dash = []) {
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.lineTo(...to);
  ctx.setLineDash(dash);
  ctx.lineCap = dash.length ? 'butt' : 'square'; // para que los cruces no queden mellados
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Línea discontinua y un paso de peatones antes de cada cruce. */
function drawMarks(ctx, { from, to, width }, color) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [dx, dy] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const at = (along, across = 0) => [from[0] + dx * along - dy * across, from[1] + dy * along + dx * across];
  const crossing = width / 2 + CORNER + 6;
  if (length < crossing * 2 + 80) return;
  strokeLine(ctx, at(crossing + 40), at(length - crossing - 40), 3, color, [18, 16]);
  for (const start of [crossing, length - crossing - 26]) {
    for (let across = -width / 2 + STRIPE; across <= width / 2 - STRIPE; across += STRIPE * 1.9) {
      strokeLine(ctx, at(start, across), at(start + 26, across), STRIPE, color, [26, 1]);
    }
  }
}

export function drawStreets(ctx, { paths, crossings }, { width, isRoad }, colors) {
  for (const path of paths) strokeLine(ctx, path.from, path.to, path.width, colors.path);
  if (!isRoad) return;
  const reach = width / 2 + CORNER;
  for (const [x, y] of crossings) {
    fillPolygon(ctx, [[x, y - reach], [x + reach, y], [x, y + reach], [x - reach, y]], colors.path);
  }
  for (const path of paths) if (path.isMain) drawMarks(ctx, path, colors.marks);
}
