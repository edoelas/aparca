import { toRadians } from './geometry.js';

/** Medidas de cualquier coche, en unidades del nivel. */
export const CAR = { length: 80, width: 40, wheelbase: 50, cornerRadius: 9, maxSteer: 0.62 };

/** Coche en reposo sobre una posición de nivel. Su x, y es el eje trasero, no el centro. */
export function placeCar({ x, y, dir }) {
  const angle = toRadians(dir);
  return {
    x: x - (Math.cos(angle) * CAR.wheelbase) / 2,
    y: y - (Math.sin(angle) * CAR.wheelbase) / 2,
    angle,
    speed: 0,
    steer: 0,
  };
}

export const carCenter = (car) => ({
  x: car.x + (Math.cos(car.angle) * CAR.wheelbase) / 2,
  y: car.y + (Math.sin(car.angle) * CAR.wheelbase) / 2,
  angle: car.angle,
});

/**
 * Contorno exacto de la carrocería, con las esquinas redondeadas (las ruedas no cuentan).
 * "grow" lo agranda por cada lado.
 */
export function carOutline(x, y, angle, grow = 0) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const radius = CAR.cornerRadius + grow;
  const hx = CAR.length / 2 - CAR.cornerRadius;
  const hy = CAR.width / 2 - CAR.cornerRadius;
  const points = [];
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([i, j], quarter) => {
    for (let k = 0; k <= 8; k++) {
      const t = ((quarter + k / 8) * Math.PI) / 2;
      const u = i * hx + Math.cos(t) * radius;
      const v = j * hy + Math.sin(t) * radius;
      points.push([x + u * c - v * s, y + u * s + v * c]);
    }
  });
  return points;
}

/** Contorno de un coche aparcado, tal como aparece en el nivel. */
export const parkedOutline = ({ x, y, dir }, grow = 0) => carOutline(x, y, toRadians(dir), grow);
