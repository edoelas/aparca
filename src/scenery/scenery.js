/* Dibuja el entorno del nivel: acera, casas, jardines, caminos y farolas. Se pinta una sola vez en un lienzo aparte
   y se reutiliza hasta que cambia el nivel, el tamaño o el tema. */
import { LIGHT, tracePolygon } from '../ui/drawing.js';
import { paintLight } from './lamplight.js';
import { BED_RADIUS, LAMP_RADIUS, PATH_WIDTH, layoutScenery, seedFrom } from './layout.js';
import { SCENERY_COLORS } from './palette.js';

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

function fillCircle(ctx, x, y, radius, fill) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 7);
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawLawn(ctx, { x, y, w, h }, colors) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fillStyle = colors.lawn;
  ctx.fill();
}

function drawPath(ctx, { from, to, isMain }, colors) {
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.lineTo(...to);
  ctx.lineCap = 'square'; // para que los cruces no queden mellados
  ctx.lineWidth = isMain ? PATH_WIDTH : PATH_WIDTH * 0.6;
  ctx.strokeStyle = colors.path;
  ctx.stroke();
}

/** Parterre redondo: una flor en el centro y un anillo alrededor. */
function drawBed(ctx, { x, y, color }, colors) {
  const flower = pickFrom(colors.flowers, color);
  fillCircle(ctx, x, y, BED_RADIUS, colors.soil);
  fillCircle(ctx, x, y, 6, flower);
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2 + color;
    fillCircle(ctx, x + Math.cos(angle) * 19, y + Math.sin(angle) * 19, 5, flower);
  }
}

function drawLamp(ctx, { x, y }, { post, bulb }) {
  fillCircle(ctx, x, y, LAMP_RADIUS, post);
  fillCircle(ctx, x, y, 4.5, bulb);
}

function drawPlant(ctx, { x, y, radius, color }, colors) {
  const [dark, light] = pickFrom(colors.leaves, color);
  fillCircle(ctx, x, y, radius, dark);
  fillCircle(ctx, x - radius * 0.22, y - radius * 0.28, radius * 0.62, light); // copa, hacia la luz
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

  /**
   * Pinta el entorno de un nivel en todo el lienzo.
   * @param view transformación del nivel a píxeles
   * @param theme "dark" o "light"
   */
  draw(target, level, view, theme) {
    const { width, height } = target.canvas;
    const key = [level, width, height, theme, ...view];
    if (!this.#key?.every((value, i) => value === key[i])) {
      this.#key = key;
      this.#canvas.width = width;
      this.#canvas.height = height;
      this.#paint(level, width, height, view, SCENERY_COLORS[theme]);
    }
    target.drawImage(this.#canvas, 0, 0);
  }

  #paint(level, width, height, view, colors) {
    const ctx = this.#canvas.getContext('2d');
    const [scale, , , , left, top] = view;
    const area = { x: -left / scale, y: -top / scale, w: width / scale, h: height / scale };
    const seed = seedFrom(level.nombre);
    const { houses, plants, lawns, beds, paths, lamps } = layoutScenery(level.limites, area, seed);
    ctx.fillStyle = colors.ground;
    ctx.fillRect(0, 0, width, height);
    ctx.setTransform(...view);

    for (const lawn of lawns) drawLawn(ctx, lawn, colors);
    for (const path of paths) drawPath(ctx, path, colors);
    for (const bed of beds) drawBed(ctx, bed, colors);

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

    if (colors.night) {
      paintLight(ctx, view, { lamps, houses, plants }, colors.night);
      for (const lamp of lamps) drawLamp(ctx, lamp, colors.night);
    }
  }
}
