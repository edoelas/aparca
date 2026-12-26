/* Dibuja el entorno de un nivel con el aspecto de su ciudad. Se pinta una sola vez en un lienzo aparte y
   se reutiliza hasta que cambia el nivel, el tamaño, el tema o la ciudad. */
import { tracePolygon } from '../ui/drawing.js';
import { CITY_LOOKS } from './cities/index.js';
import { LAMP_RADIUS, layoutScenery, seedFrom, showcaseLimits } from './layout.js';
import { paintLighting } from './lighting.js';
import { PIECES, volumesOf } from './pieces/index.js';
import { fillCircle } from './shapes.js';
import { drawStreets } from './streets.js';
import { drawWalls } from './walls.js';

const PAVEMENT = 9;
const SHOWCASE_SCALE = 0.35;

function drawLamp(ctx, { x, y }, { post, bulb }) {
  fillCircle(ctx, x, y, LAMP_RADIUS, post);
  fillCircle(ctx, x, y, 4.5, bulb);
}

/** Pinta en todo el lienzo el entorno de un nivel, del que solo importan "limites" y "paredes". */
function paint(ctx, level, view, city, theme, seed) {
  const { width, height } = ctx.canvas;
  const colors = city.colors[theme];
  const [scale, , , , left, top] = view;
  const area = { x: -left / scale, y: -top / scale, w: width / scale, h: height / scale };
  const layout = layoutScenery(level.limites, area, seed, city);
  const { grounds, pieces, lamps } = layout;
  ctx.fillStyle = colors.ground;
  ctx.fillRect(0, 0, width, height);
  ctx.setTransform(...view);

  for (const ground of grounds) PIECES[ground.kind].draw(ctx, ground, colors);
  drawStreets(ctx, layout, city.street, colors);
  // Primero lo que está a ras de suelo, para que quede debajo de lo demás
  const isFlat = ({ kind }) => !PIECES[kind].height;
  for (const piece of pieces.filter(isFlat)) PIECES[piece.kind].draw(ctx, piece, colors);
  const standing = pieces.filter((piece) => !isFlat(piece));
  for (const piece of standing) PIECES[piece.kind].draw(ctx, piece, colors);

  // Acera: la mitad interior del trazo queda debajo del suelo
  tracePolygon(ctx, level.limites);
  ctx.lineJoin = 'round';
  ctx.lineWidth = PAVEMENT * 2;
  ctx.strokeStyle = colors.pavement;
  ctx.stroke();

  // Antes que la luz, para que las farolas cercanas también las iluminen
  drawWalls(ctx, view, level.paredes, city.walls, colors);

  paintLighting(ctx, view, { volumes: standing.flatMap(volumesOf), lamps }, colors);
  if (colors.night) for (const lamp of lamps) drawLamp(ctx, lamp, colors.night);
}

/**
 * Pinta una ciudad sin circuito, con uno de sus monumentos en la parte de arriba.
 * @param theme "dark" o "light"
 */
export function drawCity(canvas, cityName, theme) {
  const city = CITY_LOOKS[cityName];
  const view = [SHOWCASE_SCALE, 0, 0, SHOWCASE_SCALE, canvas.width * 0.72, 0]; // a la izquierda queda sitio para el nombre
  const level = { limites: showcaseLimits(city), paredes: [] };
  paint(canvas.getContext('2d'), level, view, city, theme, city.showcaseSeed);
}

export class Scenery {
  #canvas = document.createElement('canvas');
  #key = null;

  /**
   * Pinta el entorno de un nivel en todo el lienzo.
   * @param view transformación del nivel a píxeles
   * @param theme "dark" o "light"
   * @param city nombre de la ciudad
   */
  draw(target, level, view, theme, city) {
    const { width, height } = target.canvas;
    const key = [level, width, height, theme, city, ...view];
    if (!this.#key?.every((value, i) => value === key[i])) {
      this.#key = key;
      this.#canvas.width = width;
      this.#canvas.height = height;
      paint(this.#canvas.getContext('2d'), level, view, CITY_LOOKS[city], theme, seedFrom(level.nombre));
    }
    target.drawImage(this.#canvas, 0, 0);
  }
}
