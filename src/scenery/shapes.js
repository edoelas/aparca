/* Lo que comparten los dibujos del entorno. */

/** Elemento de una lista según un valor de 0 a 1. */
export const pickFrom = (list, value) => list[Math.floor(value * list.length)];

export function fillCircle(ctx, x, y, radius, fill) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 7);
  ctx.fillStyle = fill;
  ctx.fill();
}
