/* Dibujo de los jardines: césped, cercas y lo que hay en el centro. */
import { PERGOLA } from './layout.js';
import { fillCircle, pickFrom } from './shapes.js';

const BORDER = 13;

export function drawLawn(ctx, { x, y, w, h, border }, colors) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, border === 'wood' ? 4 : 18);
  ctx.fillStyle = colors.lawn;
  ctx.fill();
  if (!border) return;

  ctx.save();
  const inset = BORDER / 2;
  ctx.beginPath();
  ctx.roundRect(x + inset, y + inset, w - BORDER, h - BORDER, border === 'wood' ? 0 : 12);
  ctx.lineWidth = BORDER;
  const [base, detail] = border === 'wood' ? colors.wood : colors.leaves[0];
  ctx.strokeStyle = base;
  ctx.stroke();
  ctx.strokeStyle = detail;
  if (border === 'wood') {
    ctx.setLineDash([1.5, 8]); // juntas entre las tablas
  } else {
    ctx.setLineDash([0, 13]); // con extremos redondos, cada trazo vacío es una bola de seto
    ctx.lineCap = 'round';
    ctx.lineWidth = BORDER * 0.7;
  }
  ctx.stroke();
  ctx.restore();
}

export function drawStone(ctx, { x, y }, colors) {
  fillCircle(ctx, x, y, 7.5, colors.path);
}

const FEATURES = {
  /** Parterre: una flor en el centro y un anillo alrededor */
  bed(ctx, { x, y, color }, colors) {
    const flower = pickFrom(colors.flowers, color);
    fillCircle(ctx, x, y, 32, colors.soil);
    fillCircle(ctx, x, y, 6, flower);
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2 + color;
      fillCircle(ctx, x + Math.cos(angle) * 19, y + Math.sin(angle) * 19, 5, flower);
    }
  },
  pond(ctx, { x, y }, colors) {
    const [water, shine] = colors.water;
    fillCircle(ctx, x, y, 38, colors.path);
    fillCircle(ctx, x, y, 31, water);
    ctx.beginPath();
    ctx.arc(x, y, 21, Math.PI * 1.05, Math.PI * 1.5);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = shine;
    ctx.stroke();
  },
  pergola(ctx, { x, y }, colors) {
    const [wood, gap] = colors.wood;
    const [left, top] = [x - PERGOLA.w / 2, y - PERGOLA.h / 2];
    ctx.fillStyle = wood;
    ctx.fillRect(left, top, PERGOLA.w, PERGOLA.h);
    ctx.fillStyle = gap;
    for (let slat = 8; slat < PERGOLA.w; slat += 9) ctx.fillRect(left + slat, top, 2, PERGOLA.h);
    ctx.fillRect(left, y - 1.5, PERGOLA.w, 3); // viga
  },
};

export function drawFeature(ctx, feature, colors) {
  FEATURES[feature.kind](ctx, feature, colors);
}
