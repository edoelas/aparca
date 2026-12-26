/* Dibuja el entorno del nivel: acera, casas, jardines, caminos y farolas. Se pinta una sola vez en un
   lienzo aparte y se reutiliza hasta que cambia el nivel, el tamaño o el tema. */
import { LIGHT, tracePolygon } from '../ui/drawing.js';
import { drawFeature, drawLawn, drawStone } from './gardens.js';
import { paintLight } from './lamplight.js';
import { LAMP_RADIUS, PATH_WIDTH, PERGOLA, layoutScenery, seedFrom } from './layout.js';
import { SCENERY_COLORS } from './palette.js';
import { drawPlant } from './plants.js';
import { fillCircle, pickFrom } from './shapes.js';

const PAVEMENT = 9;
const HEIGHT = { house: 26, tree: 16, pergola: 12, plant: 5 };
const CHIMNEY = 16;
const TILE = 14;

function drawHouse(ctx, { x, y, w, h, color }, colors) {
  const [left, top] = [x - w / 2, y - h / 2];
  const [light, dark] = pickFrom(colors.roofs, color);
  const isWide = w > h;
  ctx.fillStyle = light;
  ctx.fillRect(left, top, w, h);
  ctx.fillStyle = dark; // la vertiente que no mira a la luz
  if (isWide) ctx.fillRect(left, y, w, h / 2);
  else ctx.fillRect(x, top, w / 2, h);
  // Hileras de tejas, que bajan desde la cumbrera
  ctx.fillStyle = colors.tiles;
  if (isWide) for (let at = TILE; at < w; at += TILE) ctx.fillRect(left + at, top, 1.5, h);
  else for (let at = TILE; at < h; at += TILE) ctx.fillRect(left, top + at, w, 1.5);
  if (isWide) ctx.fillRect(left, y - 1.5, w, 3);
  else ctx.fillRect(x - 1.5, top, 3, h);
  ctx.fillStyle = colors.chimney;
  if (isWide) ctx.fillRect(left + w * 0.2, y - h * 0.32, CHIMNEY, CHIMNEY);
  else ctx.fillRect(x - w * 0.32, top + h * 0.2, CHIMNEY, CHIMNEY);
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

function drawLamp(ctx, { x, y }, { post, bulb }) {
  fillCircle(ctx, x, y, LAMP_RADIUS, post);
  fillCircle(ctx, x, y, 4.5, bulb);
}

/** Área que barre el tejado al desplazarse en la dirección de la luz. */
function drawRoofShadow(ctx, { x, y, w, h }, height) {
  const [left, top, right, bottom] = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
  const [dx, dy] = [LIGHT.x * height, LIGHT.y * height];
  tracePolygon(ctx, [
    [left, top], [right, top], [right + dx, top + dy],
    [right + dx, bottom + dy], [left + dx, bottom + dy], [left, bottom],
  ]);
  ctx.fill();
}

/** Un trazo grueso de extremos redondos es justo lo que barre un círculo. */
function drawPlantShadow(ctx, { x, y, radius, kind }) {
  const height = kind === 'tree' ? HEIGHT.tree : HEIGHT.plant;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + LIGHT.x * height, y + LIGHT.y * height);
  // Las hojas sueltas dejan pasar la luz: su sombra es menor
  const isOpen = kind === 'spiky' || kind === 'leafy';
  ctx.lineWidth = radius * (isOpen ? 1.1 : 2);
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
    const layout = layoutScenery(level.limites, area, seed);
    const { houses, plants, lawns, features, stones, paths, lamps } = layout;
    const pergolas = features.filter(({ kind }) => kind === 'pergola');
    ctx.fillStyle = colors.ground;
    ctx.fillRect(0, 0, width, height);
    ctx.setTransform(...view);

    for (const lawn of lawns) drawLawn(ctx, lawn, colors);
    for (const path of paths) drawPath(ctx, path, colors);
    for (const stone of stones) drawStone(ctx, stone, colors);

    ctx.fillStyle = ctx.strokeStyle = colors.shadow;
    ctx.lineCap = 'round';
    for (const house of houses) drawRoofShadow(ctx, house, HEIGHT.house);
    for (const { x, y } of pergolas) drawRoofShadow(ctx, { x, y, ...PERGOLA }, HEIGHT.pergola);
    for (const plant of plants) drawPlantShadow(ctx, plant);
    for (const feature of features) drawFeature(ctx, feature, colors);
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
