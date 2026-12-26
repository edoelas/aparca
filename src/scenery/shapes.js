/* Lo que comparten los dibujos del entorno. */
import { tracePolygon } from '../ui/drawing.js';

/** Elemento de una lista según un valor de 0 a 1. */
export const pickFrom = (list, value) => list[Math.floor(value * list.length)];

/** Valor de 0 a 1 que depende de una pieza y de un número: detalles al azar, pero siempre iguales. */
export const variation = (color, index) => (color * 97 + index * 0.618) % 1;

export function fillCircle(ctx, x, y, radius, fill) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 7);
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Rectángulo por su centro. */
export function fillBox(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
}

export function fillPolygon(ctx, polygon, fill) {
  tracePolygon(ctx, polygon);
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Rectángulo por su centro, con las esquinas cortadas "cut" unidades; 0 las deja rectas. */
export function boxOutline({ x, y, w, h }, cut = 0) {
  const [left, top, right, bottom] = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
  if (!cut) return [[left, top], [right, top], [right, bottom], [left, bottom]];
  return [
    [left + cut, top], [right - cut, top], [right, top + cut], [right, bottom - cut],
    [right - cut, bottom], [left + cut, bottom], [left, bottom - cut], [left, top + cut],
  ];
}
