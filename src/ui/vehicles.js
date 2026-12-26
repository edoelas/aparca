/* Dibujo de los vehículos vistos desde arriba, con el morro hacia la derecha. */
import { sizeOf } from '../game/car.js';
import { fillRoundRect } from './drawing.js';

const DARK = '#171a20';
const CARGO = '#eceff3';
const SEAM = '#00000024'; // juntas y molduras

/** Altura de cada tipo, para su sombra. */
export const VEHICLE_HEIGHT = { coche: 10, furgoneta: 16, camion: 22 };

const BODIES = {
  coche(ctx, { length, width, cornerRadius }, color) {
    fillRoundRect(ctx, -length / 2, -width / 2, length, width, cornerRadius, color);
    fillRoundRect(ctx, 6, -15, 12, 30, 3, DARK);
  },
  /** Techo largo con nervios y el parabrisas muy adelantado */
  furgoneta(ctx, { length, width, cornerRadius }, color) {
    fillRoundRect(ctx, -length / 2, -width / 2, length, width, cornerRadius, color);
    fillRoundRect(ctx, 28, -18, 12, 36, 3, DARK);
    for (const y of [-12, 0, 12]) fillRoundRect(ctx, -46, y - 1.5, 64, 3, 1.5, SEAM);
    fillRoundRect(ctx, -length / 2 + 4, -width / 2 + 4, 2, width - 8, 1, SEAM); // puertas traseras
  },
  /** Cabina de color y caja de carga clara, separadas */
  camion(ctx, { length, width, cornerRadius }, color) {
    const cab = 40;
    const box = length - cab - 5;
    fillRoundRect(ctx, length / 2 - cab - 8, -8, 12, 16, 0, DARK); // enganche
    fillRoundRect(ctx, length / 2 - cab, -width / 2 + 2, cab, width - 4, cornerRadius, color);
    fillRoundRect(ctx, length / 2 - 18, -20, 11, 40, 3, DARK);
    fillRoundRect(ctx, -length / 2, -width / 2, box, width, cornerRadius, CARGO);
    for (let x = 16; x < box - 8; x += 16) {
      fillRoundRect(ctx, -length / 2 + x, -width / 2 + 3, 1.5, width - 6, 0, SEAM);
    }
  },
};

/** "steer" solo se indica en el coche del jugador, el único con ruedas visibles. */
export function drawVehicle(ctx, { x, y, angle, tipo = 'coche' }, color, steer) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (steer !== undefined) {
    for (const wheelY of [-20, 20]) {
      ctx.save();
      ctx.translate(25, wheelY);
      ctx.rotate(steer);
      fillRoundRect(ctx, -9, -4, 18, 8, 2, DARK);
      ctx.restore();
    }
  }
  BODIES[tipo](ctx, sizeOf({ tipo }), color);
  ctx.restore();
}
