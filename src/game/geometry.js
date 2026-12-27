/* Geometría plana. Un punto es [x, y] (la "y" crece hacia abajo) y un polígono, una lista de puntos. */

export const clamp = (value, min = -1, max = 1) => Math.max(min, Math.min(max, value));

/** Convierte los grados de un nivel (0 = arriba, 90 = derecha) en radianes de lienzo. */
export const toRadians = (degrees) => ((degrees - 90) * Math.PI) / 180;
export const toDegrees = (angle) => (angle * 180) / Math.PI + 90;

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

/** Envolvente convexa de unos puntos, sin los que quedan en mitad de un lado. */
export function convexHull(points) {
  const sorted = points.toSorted((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => {
    const chain = [];
    for (const point of list) {
      while (chain.length > 1 && side(chain.at(-2), chain.at(-1), point) <= 0) chain.pop();
      chain.push(point);
    }
    return chain.slice(0, -1); // el último es el primero de la otra mitad
  };
  return [...half(sorted), ...half(sorted.toReversed())];
}

/** ¿Es un rectángulo alineado con los ejes? */
export const isRect = (polygon) =>
  polygon.length === 4 &&
  new Set(polygon.map((p) => p[0])).size === 2 &&
  new Set(polygon.map((p) => p[1])).size === 2;

export function isInside([x, y], polygon) {
  // Se llama miles de veces por segundo: con índices es bastante más rápido que desestructurando
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) {
      result = !result;
    }
  }
  return result;
}

/** Caja que encierra un polígono, para descartar deprisa lo que está lejos. */
function boxOf(polygon) {
  const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (let i = 0; i < polygon.length; i++) {
    const x = polygon[i][0];
    const y = polygon[i][1];
    if (x < box.minX) box.minX = x;
    if (x > box.maxX) box.maxX = x;
    if (y < box.minY) box.minY = y;
    if (y > box.maxY) box.maxY = y;
  }
  return box;
}

const side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const segmentsCross = (a, b, c, d) =>
  side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;

/** ¿Se cruzan los bordes? Antes de comparar lados, descarta los que están lejos del otro polígono. */
export function edgesCross(A, B) {
  const { minX, minY, maxX, maxY } = boxOf(A);
  for (let j = 0; j < B.length; j++) {
    const c = B[j];
    const d = B[(j + 1) % B.length];
    if ((c[0] < minX && d[0] < minX) || (c[0] > maxX && d[0] > maxX)) continue;
    if ((c[1] < minY && d[1] < minY) || (c[1] > maxY && d[1] > maxY)) continue;
    for (let i = 0; i < A.length; i++) {
      if (segmentsCross(A[i], A[(i + 1) % A.length], c, d)) return true;
    }
  }
  return false;
}

export function polygonsTouch(A, B) {
  const a = boxOf(A);
  const b = boxOf(B);
  if (a.maxX < b.minX || b.maxX < a.minX || a.maxY < b.minY || b.maxY < a.minY) return false;
  return edgesCross(A, B) || A.some((p) => isInside(p, B)) || B.some((p) => isInside(p, A));
}

/** Coordenadas de un punto vistas desde un objeto girado. */
export function toLocal([x, y], origin, angle) {
  const dx = x - origin.x;
  const dy = y - origin.y;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [dx * c + dy * s, dy * c - dx * s];
}
