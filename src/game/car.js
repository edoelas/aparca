import { toRadians } from './geometry.js';

/** Medidas del coche del jugador, en unidades del nivel. */
export const CAR = { length: 80, width: 40, wheelbase: 50, cornerRadius: 9, maxSteer: 0.62 };

/** Vehículos que puede haber aparcados. Las claves forman parte del formato de los niveles. */
export const VEHICLES = {
  coche: { length: CAR.length, width: CAR.width, cornerRadius: CAR.cornerRadius },
  furgoneta: { length: 112, width: 46, cornerRadius: 8 },
  camion: { length: 180, width: 52, cornerRadius: 6 },
};

/** Medidas de un vehículo aparcado; sin "tipo", es un coche. */
export const sizeOf = ({ tipo = 'coche' }) => VEHICLES[tipo];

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

const JUMP = 30; // más distancia en un paso no es conducir: ha salido otro coche

/** El coche entre dos pasos seguidos de la física, para dibujarlo; "t" va de 0 (antes) a 1 (después). */
export function blendCars(before, after, t) {
  if (Math.hypot(after.x - before.x, after.y - before.y) > JUMP) return after;
  const mix = (key) => before[key] + (after[key] - before[key]) * t;
  return { ...after, x: mix('x'), y: mix('y'), angle: mix('angle'), steer: mix('steer') };
}

export const carCenter = (car) => ({
  x: car.x + (Math.cos(car.angle) * CAR.wheelbase) / 2,
  y: car.y + (Math.sin(car.angle) * CAR.wheelbase) / 2,
  angle: car.angle,
});

/**
 * Contorno exacto de la carrocería, con las esquinas redondeadas (las ruedas no cuentan).
 * "grow" lo agranda por cada lado y "size" son sus medidas.
 */
export function carOutline(x, y, angle, grow = 0, size = CAR) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const radius = size.cornerRadius + grow;
  const hx = size.length / 2 - size.cornerRadius;
  const hy = size.width / 2 - size.cornerRadius;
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

/** Contorno de un vehículo aparcado, tal como aparece en el nivel. */
export const parkedOutline = (pose, grow = 0) =>
  carOutline(pose.x, pose.y, toRadians(pose.dir), grow, sizeOf(pose));
