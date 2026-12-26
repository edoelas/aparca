/* Paredes del circuito vistas como parte de la ciudad: medianas con bordillo y relleno. Las que se tocan
   forman una sola pieza. Se pintan en el entorno, y el juego deja verlo a través de ellas. */
import { bounds } from '../game/geometry.js';
import { tracePolygon } from '../ui/drawing.js';
import { fillCircle } from './shapes.js';

const CURB = 4;
const BAND = 18; // en las paredes anchas, a partir de esta distancia al borde cambia el relleno
const SHINE = 1.5;
const DIRECTIONS = 16;

/** Rellenos posibles. Reciben el rectángulo que deben cubrir. */
const FILLS = {
  lawn(ctx, { x, y, w, h }, colors) {
    ctx.fillStyle = colors.lawn;
    ctx.fillRect(x, y, w, h);
  },
  hedge(ctx, { x, y, w, h }, colors) {
    const [base, detail] = colors.leaves[0];
    ctx.fillStyle = base;
    ctx.fillRect(x, y, w, h);
    for (let row = 0; row * 7 <= h; row++) {
      for (let at = row % 2 ? 6 : 0; at <= w; at += 12) fillCircle(ctx, x + at, y + row * 7, 3.6, detail);
    }
  },
  tiles(ctx, { x, y, w, h }, colors) {
    ctx.fillStyle = colors.ground;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = colors.joints;
    for (let at = 0; at <= w; at += 10) ctx.fillRect(x + at, y, 1.2, h);
    for (let at = 0; at <= h; at += 10) ctx.fillRect(x, y + at, w, 1.2);
  },
};

function newLayer({ width, height }) {
  return Object.assign(document.createElement('canvas'), { width, height }).getContext('2d');
}

/** Copia de una silueta, encogida "distance" píxeles por todo su contorno. */
function shrink(mask, distance) {
  const ctx = newLayer(mask);
  ctx.drawImage(mask, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  for (let i = 0; i < DIRECTIONS; i++) {
    const angle = (i / DIRECTIONS) * Math.PI * 2;
    ctx.drawImage(mask, Math.cos(angle) * distance, Math.sin(angle) * distance);
  }
  return ctx.canvas;
}

/** @param fills relleno junto al bordillo y, en las paredes anchas, el del centro */
export function drawWalls(target, view, walls, fills, colors) {
  if (!walls.length) return;
  const [scale] = view;
  const box = bounds(walls.flat());
  const mask = newLayer(target.canvas);
  mask.setTransform(...view);
  for (const wall of walls) {
    tracePolygon(mask, wall);
    mask.fill();
    mask.stroke(); // tapa la rendija entre paredes contiguas
  }
  const paint = (shape, draw) => {
    const ctx = newLayer(target.canvas);
    ctx.drawImage(shape, 0, 0);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.setTransform(...view);
    draw(ctx);
    target.save();
    target.setTransform(1, 0, 0, 1, 0, 0);
    target.drawImage(ctx.canvas, 0, 0);
    target.restore();
  };
  const cover = (ctx, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(box.x - 2, box.y - 2, box.w + 4, box.h + 4);
  };

  // Bordillo, con el canto que mira a la luz más claro
  paint(mask.canvas, (ctx) => cover(ctx, colors.curbShine));
  const lit = newLayer(target.canvas);
  lit.drawImage(mask.canvas, 0, 0);
  lit.globalCompositeOperation = 'destination-in';
  lit.drawImage(mask.canvas, SHINE * scale, SHINE * scale);
  paint(lit.canvas, (ctx) => cover(ctx, colors.pavement));

  [CURB, BAND].forEach((distance, i) => {
    paint(shrink(mask.canvas, distance * scale), (ctx) => FILLS[fills[i]](ctx, box, colors));
  });
}
