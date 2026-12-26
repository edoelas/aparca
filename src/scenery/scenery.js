/* Dibuja el entorno de un nivel con el aspecto de su ciudad. Se pinta una sola vez en un lienzo aparte y
   se reutiliza hasta que cambia el nivel, el tamaño, el tema o la ciudad. */
import { LIGHT, tracePolygon } from '../ui/drawing.js';
import { CITY_LOOKS } from './cities/index.js';
import { paintLight } from './lamplight.js';
import { LAMP_RADIUS, layoutScenery, seedFrom } from './layout.js';
import { PIECES } from './pieces/index.js';
import { boxOutline, fillCircle } from './shapes.js';
import { drawStreets } from './streets.js';
import { drawWalls } from './walls.js';

const PAVEMENT = 9;

export const outlineOf = (piece) => (PIECES[piece.kind].outline ?? boxOutline)(piece);

/** Área que barre la base de una pieza al desplazarse en la dirección de la luz. */
function drawShadow(ctx, piece) {
  const { height, spread = 1 } = PIECES[piece.kind];
  if (!height) return;
  const [dx, dy] = [LIGHT.x * height, LIGHT.y * height];
  if (piece.radius) {
    // Un trazo grueso de extremos redondos es justo lo que barre un círculo
    ctx.beginPath();
    ctx.moveTo(piece.x, piece.y);
    ctx.lineTo(piece.x + dx, piece.y + dy);
    ctx.lineWidth = piece.radius * 2 * spread;
    ctx.stroke();
    return;
  }
  const base = outlineOf(piece);
  const moved = base.map(([x, y]) => [x + dx, y + dy]);
  const sides = base.map((a, i) => {
    const j = (i + 1) % base.length;
    return [a, base[j], moved[j], moved[i]];
  });
  for (const polygon of [moved, ...sides]) {
    tracePolygon(ctx, polygon);
    ctx.fill();
  }
}

function drawLamp(ctx, { x, y }, { post, bulb }) {
  fillCircle(ctx, x, y, LAMP_RADIUS, post);
  fillCircle(ctx, x, y, 4.5, bulb);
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
      this.#paint(level, view, CITY_LOOKS[city], theme);
    }
    target.drawImage(this.#canvas, 0, 0);
  }

  #paint(level, view, city, theme) {
    const ctx = this.#canvas.getContext('2d');
    const { width, height } = this.#canvas;
    const colors = city.colors[theme];
    const [scale, , , , left, top] = view;
    const area = { x: -left / scale, y: -top / scale, w: width / scale, h: height / scale };
    const layout = layoutScenery(level.limites, area, seedFrom(level.nombre), city);
    const { grounds, pieces, lamps } = layout;
    ctx.fillStyle = colors.ground;
    ctx.fillRect(0, 0, width, height);
    ctx.setTransform(...view);

    for (const ground of grounds) PIECES[ground.kind].draw(ctx, ground, colors);
    drawStreets(ctx, layout, city.street, colors);
    // Primero lo que está a ras de suelo, para que reciba las sombras
    const isFlat = ({ kind }) => !PIECES[kind].height;
    for (const piece of pieces.filter(isFlat)) PIECES[piece.kind].draw(ctx, piece, colors);
    ctx.fillStyle = ctx.strokeStyle = colors.shadow;
    ctx.lineCap = 'round';
    const standing = pieces.filter((piece) => !isFlat(piece));
    for (const piece of standing) drawShadow(ctx, piece);
    for (const piece of standing) PIECES[piece.kind].draw(ctx, piece, colors);

    // Acera: la mitad interior del trazo queda debajo del suelo
    tracePolygon(ctx, level.limites);
    ctx.lineJoin = 'round';
    ctx.lineWidth = PAVEMENT * 2;
    ctx.strokeStyle = colors.pavement;
    ctx.stroke();

    // Antes que la luz, para que las farolas cercanas también las iluminen
    drawWalls(ctx, view, level.paredes, city.walls, colors);

    if (colors.night) {
      const blockers = (light) => pieces.filter(({ kind }) => PIECES[kind].light === light);
      const crowns = blockers('crown');
      const bodies = blockers('body').map((piece) => ({ ...piece, outline: outlineOf(piece) }));
      paintLight(ctx, view, { lamps, bodies, crowns }, colors.night);
      for (const lamp of lamps) drawLamp(ctx, lamp, colors.night);
    }
  }
}
