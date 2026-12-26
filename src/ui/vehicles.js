/* Dibujo de los vehículos vistos desde arriba, con el morro hacia la derecha. */
import { sizeOf } from '../game/car.js';
import { fillRoundRect } from './drawing.js';

const TYRE = '#171a20';
const GLASS = '#7fa6c2'; // claro, para que destaque también en los coches oscuros
const CARGO = '#eceff3';
const SEAM = '#00000024'; // juntas y molduras

/** Parabrisas rectangular: cuanto más vertical es el cristal, menos fondo se ve desde arriba. */
const drawWindscreen = (ctx, x, depth, width) =>
  fillRoundRect(ctx, x, -width / 2, depth, width, 1.5, GLASS);

/** Altura de cada tipo, para su sombra. */
export const VEHICLE_HEIGHT = { coche: 10, furgoneta: 16, camion: 22 };

const BODIES = {
  coche(ctx, { length, width, cornerRadius }, color) {
    fillRoundRect(ctx, -length / 2, -width / 2, length, width, cornerRadius, color);
    drawWindscreen(ctx, 5, 13, 30);
  },
  /** Techo largo con nervios y el parabrisas muy adelantado */
  furgoneta(ctx, { length, width, cornerRadius }, color) {
    fillRoundRect(ctx, -length / 2, -width / 2, length, width, cornerRadius, color);
    drawWindscreen(ctx, 40, 7, 37);
    for (const y of [-12, 0, 12]) fillRoundRect(ctx, -46, y - 1.5, 76, 3, 1.5, SEAM);
    fillRoundRect(ctx, -length / 2 + 4, -width / 2 + 4, 2, width - 8, 1, SEAM); // puertas traseras
  },
  /** Cabina de color unida a la caja de carga, más clara */
  camion(ctx, { length, width, cornerRadius }, color) {
    const cab = 40;
    const box = length - cab;
    // La cabina se mete debajo de la caja, para que no quede hueco entre las dos
    fillRoundRect(ctx, length / 2 - cab - 10, -width / 2, cab + 10, width, cornerRadius, color);
    drawWindscreen(ctx, 81.5, 4, 44);
    fillRoundRect(ctx, -length / 2, -width / 2, box, width, [cornerRadius, 2, 2, cornerRadius], CARGO);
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
      fillRoundRect(ctx, -9, -4, 18, 8, 2, TYRE);
      ctx.restore();
    }
  }
  BODIES[tipo](ctx, sizeOf({ tipo }), color);
  ctx.restore();
}
