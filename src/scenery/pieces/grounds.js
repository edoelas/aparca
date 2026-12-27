/* Suelos de una parcela. No tienen altura y se dibujan antes que las calles. */
import { fillBox, pickFrom } from '../shapes.js';

const BORDER = 13;
const FURROW = 17;
const PAVING = 34;

export const GROUNDS = {
  /** Césped. "border" es "wood", "hedge" o nada. */
  lawn: {
    draw(ctx, { x, y, w, h, border }, colors) {
      const [left, top] = [x - w / 2, y - h / 2];
      ctx.beginPath();
      ctx.roundRect(left, top, w, h, border === 'wood' ? 4 : 18);
      ctx.fillStyle = colors.lawn;
      ctx.fill();
      if (!border) return;

      ctx.save();
      const inset = BORDER / 2;
      ctx.beginPath();
      ctx.roundRect(left + inset, top + inset, w - BORDER, h - BORDER, border === 'wood' ? 0 : 12);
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
    },
  },
  /** Tierra labrada, sin sembrar o con hileras de verdura, y una acequia en un lado */
  field: {
    draw(ctx, { x, y, w, h, color, isBare }, colors) {
      const [left, top] = [x - w / 2, y - h / 2];
      ctx.fillStyle = colors.soil;
      ctx.fillRect(left, top, w, h);
      if (!isBare) {
        ctx.fillStyle = pickFrom(colors.crops, color);
        const isWide = color < 0.5;
        const length = isWide ? h : w;
        for (let at = 5; at + FURROW * 0.6 < length; at += FURROW) {
          if (isWide) ctx.fillRect(left + 5, top + at, w - 10, FURROW * 0.6);
          else ctx.fillRect(left + at, top + 5, FURROW * 0.6, h - 10);
        }
      }
      ctx.fillStyle = colors.water[0];
      ctx.fillRect(left, top + h + 5, w, 9);
    },
  },
  /** Paseo de tierra */
  walk: {
    draw: (ctx, { x, y, w, h }, colors) => fillBox(ctx, x, y, w, h, colors.path),
  },
  /** Acera de baldosas */
  paving: {
    draw(ctx, { x, y, w, h }, colors) {
      const [left, top] = [x - w / 2, y - h / 2];
      ctx.fillStyle = colors.joints;
      for (let at = 0; at <= w; at += PAVING) ctx.fillRect(left + at, top, 1.5, h);
      for (let at = 0; at <= h; at += PAVING) ctx.fillRect(left, top + at, w, 1.5);
    },
  },
};
