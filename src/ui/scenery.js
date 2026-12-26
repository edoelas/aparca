/* Dibuja el entorno del nivel: acera, casas y vegetación. Se pinta una sola vez en un lienzo aparte
   y se reutiliza hasta que cambia el nivel, el tamaño o el tema. */
import { LIGHT, tracePolygon } from './drawing.js';
import { layoutScenery, seedFrom } from './scenery-layout.js';

const PAVEMENT = 9;
const HEIGHT = { house: 26, tree: 16, bush: 5 };
const CHIMNEY = 16;
const pickFrom = (list, value) => list[Math.floor(value * list.length)];

function drawHouse(ctx, { x, y, w, h, color }, colors) {
  const [left, top] = [x - w / 2, y - h / 2];
  const [light, dark] = pickFrom(colors.roofs, color);
  const isWide = w > h;
  ctx.fillStyle = light;
  ctx.fillRect(left, top, w, h);
  ctx.fillStyle = dark; // la vertiente que no mira a la luz
  if (isWide) ctx.fillRect(left, y, w, h / 2);
  else ctx.fillRect(x, top, w / 2, h);
  ctx.fillStyle = colors.chimney;
  if (isWide) ctx.fillRect(left + w * 0.2, y - h * 0.32, CHIMNEY, CHIMNEY);
  else ctx.fillRect(x - w * 0.32, top + h * 0.2, CHIMNEY, CHIMNEY);
}

function drawPlant(ctx, { x, y, radius, color }, colors) {
  const [dark, light] = pickFrom(colors.leaves, color);
  const circle = (cx, cy, r, fill) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 7);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  circle(x, y, radius, dark);
  circle(x - radius * 0.22, y - radius * 0.28, radius * 0.62, light); // copa, hacia la luz
}

/** Área que barre el tejado al desplazarse en la dirección de la luz. */
function drawHouseShadow(ctx, { x, y, w, h }) {
  const [left, top, right, bottom] = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
  const [dx, dy] = [LIGHT.x * HEIGHT.house, LIGHT.y * HEIGHT.house];
  tracePolygon(ctx, [
    [left, top], [right, top], [right + dx, top + dy],
    [right + dx, bottom + dy], [left + dx, bottom + dy], [left, bottom],
  ]);
  ctx.fill();
}

/** Un trazo grueso de extremos redondos es justo lo que barre un círculo. */
function drawPlantShadow(ctx, { x, y, radius, isBush }) {
  const height = isBush ? HEIGHT.bush : HEIGHT.tree;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + LIGHT.x * height, y + LIGHT.y * height);
  ctx.lineWidth = radius * 2;
  ctx.stroke();
}

export class Scenery {
  #canvas = document.createElement('canvas');
  #key = null;

  /** Lienzo con el entorno, del mismo tamaño que el del juego. */
  paint(level, width, height, view, colors) {
    const key = [level, width, height, colors];
    if (!this.#key?.every((value, i) => value === key[i])) {
      this.#key = key;
      this.#canvas.width = width;
      this.#canvas.height = height;
      this.#draw(level, width, height, view, colors);
    }
    return this.#canvas;
  }

  #draw(level, width, height, view, colors) {
    const ctx = this.#canvas.getContext('2d');
    const [scale, , , , left, top] = view;
    const area = { x: -left / scale, y: -top / scale, w: width / scale, h: height / scale };
    const { houses, plants } = layoutScenery(level.limites, area, seedFrom(level.nombre));
    ctx.setTransform(...view);

    ctx.fillStyle = ctx.strokeStyle = colors.shadow;
    ctx.lineCap = 'round';
    for (const house of houses) drawHouseShadow(ctx, house);
    for (const plant of plants) drawPlantShadow(ctx, plant);
    for (const house of houses) drawHouse(ctx, house, colors);
    for (const plant of plants) drawPlant(ctx, plant, colors);

    // Acera: la mitad interior del trazo queda debajo del suelo
    tracePolygon(ctx, level.limites);
    ctx.lineJoin = 'round';
    ctx.lineWidth = PAVEMENT * 2;
    ctx.strokeStyle = colors.pavement;
    ctx.stroke();
  }
}
