/* Lo que comparten los módulos que pintan en un lienzo. */

/** Dirección en la que caen las sombras, por unidad de altura. */
export const LIGHT = { x: 0.55, y: 0.83 };

export function fillRoundRect(ctx, x, y, w, h, radius, color) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = color;
  ctx.fill();
}

export function tracePolygon(ctx, polygon) {
  ctx.beginPath();
  polygon.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}
