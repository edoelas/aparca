/* Dibujo de los vehículos vistos desde arriba, con el morro hacia la derecha. */
import { sizeOf } from '../game/car.js';
import { fillRoundRect } from './drawing.js';

const TYRE = '#171a20';
const GLASS = '#7fa6c2'; // claro, para que destaque también en los coches oscuros
const CARGO = '#eceff3';
const SEAM = '#00000024'; // juntas y molduras

/**
 * Parabrisas visto desde arriba: cuanto más tumbado, más fondo se ve. El borde del techo es más
 * estrecho que el del capó, que además se curva hacia delante.
 * @param shape { roof, hood, roofWidth, hoodWidth, curve }: posición y ancho de cada borde
 */
function drawWindscreen(ctx, { roof, hood, roofWidth, hoodWidth, curve }) {
  ctx.beginPath();
  ctx.moveTo(roof, -roofWidth / 2);
  ctx.lineTo(hood, -hoodWidth / 2);
  ctx.quadraticCurveTo(hood + curve * 2, 0, hood, hoodWidth / 2);
  ctx.lineTo(roof, roofWidth / 2);
  ctx.closePath();
  ctx.fillStyle = ctx.strokeStyle = GLASS;
  ctx.lineWidth = 2; // redondea las esquinas
  ctx.lineJoin = 'round';
  ctx.fill();
  ctx.stroke();
}

/** Altura de cada tipo, para su sombra. */
export const VEHICLE_HEIGHT = { coche: 10, furgoneta: 16, camion: 22 };

const BODIES = {
  coche(ctx, { length, width, cornerRadius }, color) {
    fillRoundRect(ctx, -length / 2, -width / 2, length, width, cornerRadius, color);
    drawWindscreen(ctx, { roof: 5, hood: 16, roofWidth: 24, hoodWidth: 31, curve: 2.5 });
  },
  /** Techo largo con nervios y el parabrisas muy adelantado */
  furgoneta(ctx, { length, width, cornerRadius }, color) {
    fillRoundRect(ctx, -length / 2, -width / 2, length, width, cornerRadius, color);
    drawWindscreen(ctx, { roof: 40, hood: 45, roofWidth: 34, hoodWidth: 37, curve: 1.5 });
    for (const y of [-12, 0, 12]) fillRoundRect(ctx, -46, y - 1.5, 76, 3, 1.5, SEAM);
    fillRoundRect(ctx, -length / 2 + 4, -width / 2 + 4, 2, width - 8, 1, SEAM); // puertas traseras
  },
  /** Cabina de color unida a la caja de carga, más clara */
  camion(ctx, { length, width, cornerRadius }, color) {
    const cab = 40;
    const box = length - cab;
    // La cabina se mete debajo de la caja, para que no quede hueco entre las dos
    fillRoundRect(ctx, length / 2 - cab - 10, -width / 2, cab + 10, width, cornerRadius, color);
    drawWindscreen(ctx, { roof: 82, hood: 84.5, roofWidth: 43, hoodWidth: 43, curve: 0.5 });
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
