/* Dibujo de cada especie, vista desde arriba y con la luz arriba a la izquierda. */
import { fillCircle, pickFrom } from './shapes.js';

const TURN = Math.PI * 2;

/** Llama a "draw" una vez por hoja, con el lienzo girado hacia ella. */
function around(ctx, { x, y, color }, count, draw) {
  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((i / count + color) * TURN);
    draw(i);
    ctx.restore();
  }
}

function leaf(ctx, length, width, fill) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(length * 0.55, -width, length, 0);
  ctx.quadraticCurveTo(length * 0.55, width, 0, 0);
  ctx.fillStyle = fill;
  ctx.fill();
}

const SPECIES = {
  /** Copa de borde irregular */
  tree(ctx, plant, [dark, light]) {
    const { x, y, radius } = plant;
    fillCircle(ctx, x, y, radius * 0.8, dark);
    around(ctx, plant, 9, () => fillCircle(ctx, radius * 0.68, 0, radius * 0.32, dark));
    const top = { ...plant, x: x - radius * 0.16, y: y - radius * 0.2 };
    fillCircle(ctx, top.x, top.y, radius * 0.42, light);
    around(ctx, top, 7, () => fillCircle(ctx, radius * 0.36, 0, radius * 0.2, light));
  },
  /** Arbusto recortado en bola */
  bush(ctx, { x, y, radius }, [dark, light]) {
    fillCircle(ctx, x, y, radius, dark);
    fillCircle(ctx, x - radius * 0.22, y - radius * 0.28, radius * 0.62, light);
  },
  /** Hojas finas, como una yuca */
  spiky(ctx, plant, [dark, light]) {
    around(ctx, plant, 15, (i) => leaf(ctx, plant.radius * 1.15, plant.radius * 0.11, i % 2 ? dark : light));
  },
  /** Hojas anchas, como una hosta */
  leafy(ctx, plant, [dark, light]) {
    around(ctx, plant, 8, () => leaf(ctx, plant.radius * 1.1, plant.radius * 0.42, dark));
    around(ctx, { ...plant, color: plant.color + 0.06 }, 6, () =>
      leaf(ctx, plant.radius * 0.7, plant.radius * 0.28, light),
    );
  },
  /** Mata con flores */
  flowery(ctx, plant, [dark], colors) {
    const { x, y, radius, color } = plant;
    const flower = pickFrom(colors.flowers, (color * 7) % 1);
    fillCircle(ctx, x, y, radius, dark);
    around(ctx, plant, 6, () => fillCircle(ctx, radius * 0.62, 0, radius * 0.2, flower));
    fillCircle(ctx, x, y, radius * 0.2, flower);
  },
};

export function drawPlant(ctx, plant, colors) {
  SPECIES[plant.kind](ctx, plant, pickFrom(colors.leaves, plant.color), colors);
}
