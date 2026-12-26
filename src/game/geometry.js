/* Geometría plana. Un punto es [x, y] (la "y" crece hacia abajo) y un polígono, una lista de puntos. */

export const clamp = (value, min = -1, max = 1) => Math.max(min, Math.min(max, value));

/** Convierte los grados de un nivel (0 = arriba, 90 = derecha) en radianes de lienzo. */
export const toRadians = (degrees) => ((degrees - 90) * Math.PI) / 180;

export const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

/** Esquinas de un rectángulo girado y centrado en (x, y). */
export function corners(x, y, angle, length, width) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => [
    x + (c * i * length) / 2 - (s * j * width) / 2,
    y + (s * i * length) / 2 + (c * j * width) / 2,
  ]);
}

export function bounds(polygon) {
  const xs = polygon.map((p) => p[0]);
  const ys = polygon.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** ¿Es un rectángulo alineado con los ejes? */
export const isRect = (polygon) =>
  polygon.length === 4 &&
  new Set(polygon.map((p) => p[0])).size === 2 &&
  new Set(polygon.map((p) => p[1])).size === 2;

export function isInside([x, y], polygon) {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, ay] = polygon[i];
    const [bx, by] = polygon[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) result = !result;
  }
  return result;
}

const side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const segmentsCross = (a, b, c, d) =>
  side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;

export const edgesCross = (A, B) =>
  A.some((a, i) =>
    B.some((b, j) => segmentsCross(a, A[(i + 1) % A.length], b, B[(j + 1) % B.length])),
  );

export const polygonsTouch = (A, B) =>
  edgesCross(A, B) || A.some((p) => isInside(p, B)) || B.some((p) => isInside(p, A));

/** Coordenadas de un punto vistas desde un objeto girado. */
export function toLocal([x, y], origin, angle) {
  const dx = x - origin.x;
  const dy = y - origin.y;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [dx * c + dy * s, dy * c - dx * s];
}
