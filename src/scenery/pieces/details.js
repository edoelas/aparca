/* Lo que hay en jardines y plazas. */
import { circleOutline, fillBox, fillCircle, pickFrom } from '../shapes.js';

const TURN = Math.PI * 2;

export const DETAILS = {
  /** Losa de paso */
  stone: {
    draw: (ctx, { x, y, radius }, colors) => fillCircle(ctx, x, y, radius, colors.path),
  },
  /** Parterre: una flor en el centro y un anillo alrededor */
  bed: {
    draw(ctx, { x, y, color }, colors) {
      const flower = pickFrom(colors.flowers, color);
      fillCircle(ctx, x, y, 32, colors.soil);
      fillCircle(ctx, x, y, 6, flower);
      for (let i = 0; i < 7; i++) {
        const angle = (i / 7) * TURN + color;
        fillCircle(ctx, x + Math.cos(angle) * 19, y + Math.sin(angle) * 19, 5, flower);
      }
    },
  },
  pond: {
    draw(ctx, { x, y }, colors) {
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
  },
  pergola: {
    height: 12,
    draw(ctx, { x, y, w, h }, colors) {
      const [wood, gap] = colors.wood;
      fillBox(ctx, x, y, w, h, wood);
      ctx.fillStyle = gap;
      for (let slat = 8; slat < w; slat += 9) ctx.fillRect(x - w / 2 + slat, y - h / 2, 2, h);
      fillBox(ctx, x, y, w, 3, gap); // viga
    },
  },
  /** Fuente del Torico: el pilón y, sobre una columna, el toro */
  torico: {
    height: 7,
    extras: ({ x, y, radius }) => [{ outline: circleOutline({ x, y, radius: radius * 0.24 }), height: 34 }],
    draw(ctx, { x, y, radius }, colors) {
      const [water, shine] = colors.water;
      fillCircle(ctx, x, y, radius, colors.white);
      fillCircle(ctx, x, y, radius * 0.84, water);
      fillCircle(ctx, x, y, radius * 0.5, shine);
      fillCircle(ctx, x, y, radius * 0.24, colors.brick[1]);
      ctx.fillStyle = colors.wood[1];
      ctx.beginPath();
      ctx.ellipse(x, y, radius * 0.18, radius * 0.1, 0, 0, 7);
      ctx.ellipse(x + radius * 0.2, y, radius * 0.07, radius * 0.07, 0, 0, 7);
      ctx.fill();
    },
  },
  /** Lámina de agua rectangular con borde claro */
  pool: {
    draw(ctx, { x, y, w, h }, colors) {
      fillBox(ctx, x, y, w, h, colors.white);
      fillBox(ctx, x, y, w - 12, h - 12, colors.water[0]);
      ctx.fillStyle = colors.water[1];
      for (const [dx, dy] of [[-0.38, -0.34], [0.3, 0.36], [-0.3, 0.32], [0.34, -0.36]]) {
        ctx.fillRect(x + dx * w - 14, y + dy * h, 28, 2.5);
      }
    },
  },
  /** Plaza con un banco ondulado de mosaico, como el del Park Güell, y su salamandra */
  mosaicPlaza: {
    draw(ctx, { x, y, radius }, colors) {
      const steps = 72;
      const at = (i) => {
        const angle = (i / steps) * TURN;
        const distance = radius - 14 + Math.sin(angle * 9) * 8;
        return [x + Math.cos(angle) * distance, y + Math.sin(angle) * distance];
      };
      ctx.beginPath();
      for (let i = 0; i < steps; i++) ctx.lineTo(...at(i));
      ctx.fillStyle = colors.sand;
      ctx.fill();
      const tile = (i) => colors.mosaic[(i * 7) % colors.mosaic.length];
      ctx.lineCap = 'butt';
      ctx.lineWidth = 14;
      for (let i = 0; i < steps; i++) {
        ctx.beginPath();
        ctx.moveTo(...at(i));
        ctx.lineTo(...at(i + 1.08)); // sin rendijas entre teselas
        ctx.strokeStyle = tile(i);
        ctx.stroke();
      }
      // Salamandra: cola, patas, cuerpo y manchas
      ctx.lineCap = 'round';
      ctx.strokeStyle = colors.mosaic[0];
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(x, y + 16);
      ctx.bezierCurveTo(x + 4, y + 36, x + 24, y + 34, x + 18, y + 50);
      for (const [side, dy] of [[-1, -12], [1, -12], [-1, 12], [1, 12]]) {
        ctx.moveTo(x, y + dy);
        ctx.lineTo(x + side * 21, y + dy * 1.7);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x, y, 12, 25, 0, 0, 7);
      ctx.ellipse(x, y - 30, 9, 12, 0, 0, 7);
      ctx.fillStyle = colors.mosaic[0];
      ctx.fill();
      [[0, -30], [-4, -12], [5, -4], [-4, 5], [3, 14]].forEach(([dx, dy], i) =>
        fillCircle(ctx, x + dx, y + dy, 3.5, colors.mosaic[1 + (i % 4)]),
      );
    },
  },
};
