/* Lo que comparten los módulos que pintan en un lienzo. */

/** Dirección en la que caen las sombras, por unidad de altura. */
export const LIGHT = { x: 0.55, y: 0.83 };

export function tracePolygon(ctx, polygon) {
  ctx.beginPath();
  polygon.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}
