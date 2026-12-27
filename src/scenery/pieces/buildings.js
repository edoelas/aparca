/* Edificios vistos desde arriba, con la luz arriba a la izquierda. */
import { tracePolygon } from '../../ui/drawing.js';
import { boxOutline, circleOutline, fillBox, fillCircle, fillPolygon, pickFrom, variation } from '../shapes.js';

const TILE = 14;
const CHIMNEY = 16;
const COURTYARD = 0.42; // parte de la manzana que ocupa el patio

/** Tejado a dos aguas, con la vertiente que no mira a la luz más oscura y líneas de teja o paja. */
function drawGableRoof(ctx, { x, y, w, h }, [light, dark], lines, spacing = TILE) {
  const isWide = w > h;
  const [left, top] = [x - w / 2, y - h / 2];
  fillBox(ctx, x, y, w, h, light);
  ctx.fillStyle = dark;
  if (isWide) ctx.fillRect(left, y, w, h / 2);
  else ctx.fillRect(x, top, w / 2, h);
  ctx.fillStyle = lines;
  for (let at = spacing; at < (isWide ? w : h); at += spacing) {
    if (isWide) ctx.fillRect(left + at, top, 1.5, h);
    else ctx.fillRect(left, top + at, w, 1.5);
  }
  if (isWide) fillBox(ctx, x, y, w, 3, lines); // cumbrera
  else fillBox(ctx, x, y, 3, h, lines);
}

/** Lo que se corta en las esquinas de una manzana; con "isSquare", nada. */
const blockCut = ({ w, h, isSquare }) => isSquare ? 0 : Math.min(58, Math.min(w, h) * 0.22);
const patioOf = ({ x, y, w, h, isSquare }) => ({ x, y, w: w * COURTYARD, h: h * COURTYARD, isSquare });
const patioOutline = (block) => boxOutline(patioOf(block), blockCut(patioOf(block)));

const chimneyOf = ({ x, y, w, h }) => ({ x: x - w * 0.27, y: y - h * 0.27, w: CHIMNEY, h: CHIMNEY });
const domeOf = ({ x, y, w, h }) => ({ x: x + w * 0.22, y, radius: h * 0.42 });
const belfryOf = ({ x, y, w, h }) => ({ x: x - w / 2 + 24, y: y - h / 2 + 20, w: 40, h: 40 });

/** Planta en cruz: la nave a lo largo y el crucero hacia un extremo. */
function crossOutline({ x, y, w, h }) {
  const nave = h * 0.2;
  const [from, to] = [w * 0.08, w * 0.3];
  const points = [
    [-w / 2, -nave], [from, -nave], [from, -h / 2], [to, -h / 2], [to, -nave], [w / 2 - 14, -nave],
    [w / 2, -nave + 14], [w / 2, nave - 14], [w / 2 - 14, nave], [to, nave], [to, h / 2], [from, h / 2],
    [from, nave], [-w / 2, nave],
  ];
  return points.map(([dx, dy]) => [x + dx, y + dy]);
}

const atticOf = ({ x, y, w, h }) => ({ x, y, w: w * 0.3, h: h * 0.72 });

/** Medio anillo abierto hacia la izquierda. */
function halfRing({ x, y, radius }) {
  const arc = (distance) =>
    Array.from({ length: 15 }, (_, i) => {
      const angle = (i / 14 - 0.5) * Math.PI;
      return [x + Math.cos(angle) * distance, y + Math.sin(angle) * distance];
    });
  return [...arc(radius), ...arc(radius * 0.72).reverse()];
}

/** Ocho lados, con uno mirando a cada punto cardinal. */
function octagon({ x, y, radius }) {
  return Array.from({ length: 8 }, (_, i) => {
    const angle = ((i + 0.5) / 8) * Math.PI * 2;
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });
}

/** Forma de ojo, por puntos. */
function eyeOutline({ x, y, w, h }) {
  const side = (sign) =>
    Array.from({ length: 13 }, (_, i) => {
      const along = i / 12;
      const across = Math.sin(along * Math.PI) ** 0.8;
      return [x + sign * (along - 0.5) * w, y - sign * across * (h / 2)];
    });
  return [...side(1), ...side(-1)];
}

export const BUILDINGS = {
  /** Casa de tejas con chimenea */
  house: {
    height: 26,
    extras: (piece) => [{ outline: boxOutline(chimneyOf(piece)), height: 35 }],
    draw(ctx, piece, colors) {
      drawGableRoof(ctx, piece, pickFrom(colors.roofs, piece.color), colors.tiles);
      const { x, y, w, h } = chimneyOf(piece);
      fillBox(ctx, x, y, w, h, colors.chimney);
    },
  },
  /** Barraca valenciana: paja muy inclinada, fachada blanca y una cruz en la punta */
  barraca: {
    height: 22,
    draw(ctx, { x, y, w, h }, colors) {
      fillBox(ctx, x, y, w, h, colors.white);
      drawGableRoof(ctx, { x, y: y - 6, w: w - 4, h: h - 16 }, colors.straw, colors.tiles, 6);
      const front = y + h / 2 - 14;
      fillBox(ctx, x, front, 3, 20, colors.wood[1]);
      fillBox(ctx, x, front + 2, 13, 3, colors.wood[1]);
    },
  },
  /** Iglesia con cúpula de teja azul vidriada */
  church: {
    height: 30,
    extras: (piece) => [
      { outline: circleOutline(domeOf(piece), 28), height: 46 },
      { outline: boxOutline(belfryOf(piece)), height: 56 },
    ],
    draw(ctx, piece, colors) {
      const { x: cx, y, radius } = domeOf(piece);
      drawGableRoof(ctx, piece, colors.roofs[0], colors.tiles);
      const [dark, light] = colors.dome;
      fillCircle(ctx, cx, y, radius + 6, colors.white);
      fillCircle(ctx, cx, y, radius, dark);
      fillCircle(ctx, cx - radius * 0.2, y - radius * 0.25, radius * 0.62, light);
      ctx.beginPath(); // nervios
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        ctx.moveTo(cx, y);
        ctx.lineTo(cx + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
      }
      ctx.lineWidth = 2;
      ctx.strokeStyle = colors.white;
      ctx.stroke();
      fillCircle(ctx, cx, y, 7, colors.white);
      // Campanario
      const belfry = belfryOf(piece);
      fillBox(ctx, belfry.x, belfry.y, belfry.w, belfry.h, colors.white);
      fillBox(ctx, belfry.x, belfry.y, belfry.w - 12, belfry.h - 12, dark);
    },
  },
  /** L'Hemisfèric: un ojo blanco de costillas con la esfera en el centro */
  hemisferic: {
    height: 18,
    outline: eyeOutline,
    draw(ctx, piece, colors) {
      const { x, y, w, h } = piece;
      fillPolygon(ctx, eyeOutline(piece), colors.white);
      ctx.save();
      tracePolygon(ctx, eyeOutline(piece));
      ctx.clip();
      ctx.fillStyle = colors.joints;
      for (let at = -w / 2; at < w / 2; at += 10) ctx.fillRect(x + at, y - h / 2, 2, h);
      fillBox(ctx, x, y, w, 3, colors.joints);
      ctx.restore();
      fillPolygon(ctx, eyeOutline({ x, y, w: w * 0.62, h: h * 0.66 }), colors.water[1]);
      const [dark, light] = colors.dome;
      fillCircle(ctx, x, y, h * 0.27, dark);
      fillCircle(ctx, x - h * 0.06, y - h * 0.07, h * 0.16, light);
    },
  },
  /** Manzana: esquinas en chaflán, como en el Eixample, o rectas, casas entre medianeras y patio interior */
  block: {
    height: 34,
    outline: (piece) => boxOutline(piece, blockCut(piece)),
    hole: patioOutline,
    draw(ctx, piece, colors) {
      const { x, y, w, h, color } = piece;
      const outline = boxOutline(piece, blockCut(piece));
      const patio = patioOf(piece);
      const [left, top] = [x - w / 2, y - h / 2];
      const depth = [(w - patio.w) / 2, (h - patio.h) / 2];
      ctx.save();
      tracePolygon(ctx, outline);
      ctx.clip();
      fillPolygon(ctx, outline, pickFrom(colors.terraces, color)); // asoma en las esquinas del patio
      let n = 0;
      /** Azotea de un edificio, con su medianera y una claraboya o un depósito. */
      const roof = (rx, ry, rw, rh) => {
        const value = variation(color, ++n);
        ctx.fillStyle = pickFrom(colors.terraces, value);
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = colors.walls;
        ctx.lineWidth = 2;
        ctx.strokeRect(rx, ry, rw, rh);
        const [cx, cy] = [rx + rw * (0.3 + value * 0.4), ry + rh * (0.35 + variation(value, 3) * 0.3)];
        if (value < 0.55) fillBox(ctx, cx, cy, 15, 11, colors.chimney);
        else if (value < 0.8) fillCircle(ctx, cx, cy, 6, colors.walls);
      };
      const across = Math.max(3, Math.round(w / 62));
      for (let i = 0; i < across; i++) {
        for (const ry of [top, top + h - depth[1]]) {
          roof(left + (i * w) / across, ry, w / across, depth[1]);
        }
      }
      const along = Math.max(1, Math.round(patio.h / 56));
      for (let i = 0; i < along; i++) {
        for (const rx of [left, left + w - depth[0]]) {
          roof(rx, top + depth[1] + (i * patio.h) / along, depth[0], patio.h / along);
        }
      }
      ctx.restore();
      ctx.lineWidth = 3;
      ctx.strokeStyle = colors.walls;
      tracePolygon(ctx, outline);
      ctx.stroke();

      fillPolygon(ctx, patioOutline(piece), colors.lawn);
      for (let i = 0; i < 3; i++) {
        const [dark, light] = pickFrom(colors.leaves, variation(color, i));
        const cx = x + (i - 0.9) * patio.w * 0.24;
        const cy = y + (variation(color, i + 5) - 0.3) * patio.h * 0.4;
        fillCircle(ctx, cx, cy, 13, dark);
        fillCircle(ctx, cx - 3, cy - 4, 8, light);
      }
    },
  },
  /** Cuerpo de la Sagrada Família; sus torres son piezas aparte */
  basilica: {
    height: 30,
    outline: crossOutline,
    draw(ctx, piece, colors) {
      const { x, y, w, h } = piece;
      const [light, dark] = colors.stone;
      fillPolygon(ctx, crossOutline(piece), light);
      ctx.save();
      tracePolygon(ctx, crossOutline(piece));
      ctx.clip();
      ctx.fillStyle = dark;
      ctx.fillRect(x - w / 2, y, w, h * 0.2);
      ctx.fillStyle = colors.joints;
      for (let at = -w / 2; at < w / 2; at += 12) ctx.fillRect(x + at, y - h / 2, 1.5, h);
      fillBox(ctx, x, y, w, 3, dark);
      ctx.restore();
    },
  },
  /** Torre redonda acabada en punta */
  spire: {
    height: 58,
    draw(ctx, { x, y, radius, color }, colors) {
      const [light, dark] = colors.stone;
      fillCircle(ctx, x, y, radius, dark);
      fillCircle(ctx, x - radius * 0.15, y - radius * 0.18, radius * 0.72, light);
      fillCircle(ctx, x, y, radius * 0.42, dark);
      fillCircle(ctx, x, y, radius * 0.24, pickFrom(colors.mosaic, color));
    },
  },
  /** Casas de pueblo adosadas: unas con tejado y otras con azotea */
  terrace: {
    height: 28,
    draw(ctx, { x, y, w, h, color }, colors) {
      const count = Math.max(2, Math.round(w / 72));
      const width = w / count;
      for (let i = 0; i < count; i++) {
        const value = variation(color, i);
        const cx = x - w / 2 + width * (i + 0.5);
        if (value < 0.55) {
          // La cumbrera va a lo largo de la hilera, como en las casas de al lado
          const [light, dark] = pickFrom(colors.roofs, value / 0.55);
          fillBox(ctx, cx, y, width, h, light);
          fillBox(ctx, cx, y + h / 4, width, h / 2, dark);
          ctx.fillStyle = colors.tiles;
          for (let at = TILE; at < width; at += TILE) ctx.fillRect(cx - width / 2 + at, y - h / 2, 1.5, h);
          fillBox(ctx, cx, y, width, 3, colors.tiles);
        } else {
          fillBox(ctx, cx, y, width, h, pickFrom(colors.terraces, (value - 0.55) / 0.45));
          fillBox(ctx, cx + width * 0.18, y - h * 0.2, 20, 16, colors.chimney); // salida a la azotea
        }
        ctx.strokeStyle = colors.walls;
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - width / 2, y - h / 2, width, h);
      }
    },
  },
  /** El Fadrí: campanario de ocho lados con un templete de cerámica arriba */
  fadri: {
    height: 62,
    outline: octagon,
    draw(ctx, piece, colors) {
      const [light, dark] = colors.stone;
      const { x, y, radius } = piece;
      fillPolygon(ctx, octagon(piece), dark);
      fillPolygon(ctx, octagon({ ...piece, radius: radius * 0.84 }), light);
      fillPolygon(ctx, octagon({ ...piece, radius: radius * 0.5 }), dark);
      fillPolygon(ctx, octagon({ ...piece, radius: radius * 0.4 }), colors.glaze);
      fillCircle(ctx, x, y, radius * 0.12, colors.white);
    },
  },
  /** Templete de música, con el tejado en gajos */
  bandstand: {
    height: 20,
    outline: octagon,
    draw(ctx, piece, colors) {
      const { x, y } = piece;
      const [light, dark] = colors.roofs[0];
      const edge = octagon(piece);
      fillPolygon(ctx, edge, colors.white);
      const roof = octagon({ ...piece, radius: piece.radius * 0.9 });
      roof.forEach((point, i) => fillPolygon(ctx, [[x, y], point, roof[(i + 1) % 8]], i % 2 ? light : dark));
      fillCircle(ctx, x, y, piece.radius * 0.16, colors.glaze);
    },
  },
  /** Nave de una iglesia, con tejado a dos aguas */
  nave: {
    height: 30,
    draw: (ctx, piece, colors) => drawGableRoof(ctx, piece, colors.roofs[0], colors.tiles),
  },
  /** Torre mudéjar: ladrillo, cenefas de cerámica y almenas en las esquinas */
  mudejar: {
    height: 64,
    draw(ctx, { x, y, w }, colors) {
      const [light, dark] = colors.brick;
      const [green, white] = colors.glaze;
      fillBox(ctx, x, y, w, w, dark);
      fillBox(ctx, x, y, w * 0.9, w * 0.9, light);
      // Cenefa de rombos por los cuatro lados
      const size = w * 0.075;
      for (let i = 0; i < 7; i++) {
        const along = (i / 6 - 0.5) * w * 0.68;
        for (const [dx, dy] of [[along, -w * 0.34], [along, w * 0.34], [-w * 0.34, along], [w * 0.34, along]]) {
          const [cx, cy] = [x + dx, y + dy];
          fillPolygon(ctx, [[cx, cy - size], [cx + size, cy], [cx, cy + size], [cx - size, cy]], i % 2 ? white : green);
        }
      }
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fillBox(ctx, x + dx * w * 0.42, y + dy * w * 0.42, w * 0.16, w * 0.16, light);
      fillBox(ctx, x, y, w * 0.44, w * 0.44, dark);
      fillBox(ctx, x, y, w * 0.36, w * 0.36, green);
      fillBox(ctx, x, y, w * 0.14, w * 0.14, white);
    },
  },
  /** Puerta de Alcalá: el ático central, cinco vanos y las esculturas de la cornisa */
  arch: {
    height: 34,
    extras: (piece) => [{ outline: boxOutline(atticOf(piece)), height: 44 }],
    draw(ctx, piece, colors) {
      const { x, y, w, h } = piece;
      const [light, dark] = colors.stone;
      fillBox(ctx, x, y, w, h, dark);
      fillBox(ctx, x, y, w - 6, h - 6, light);
      for (const at of [-0.4, -0.22, 0, 0.22, 0.4]) {
        // Desde arriba, cada vano se adivina por la clave que sobresale en las dos fachadas
        const width = w * (at ? 0.09 : 0.12);
        for (const side of [-1, 1]) fillBox(ctx, x + at * w, y + side * (h / 2 - 4), width, 8, dark);
      }
      const attic = atticOf(piece);
      fillBox(ctx, attic.x, attic.y, attic.w, attic.h, dark);
      fillBox(ctx, attic.x, attic.y, attic.w - 6, attic.h - 6, colors.white);
      for (const at of [-0.44, -0.31, 0.31, 0.44]) fillCircle(ctx, x + at * w, y, h * 0.09, colors.white);
    },
  },
  /** Media columnata abierta hacia la izquierda, con un monumento en el centro */
  colonnade: {
    height: 24,
    outline: halfRing,
    draw(ctx, piece, colors) {
      const { x, y, radius } = piece;
      const [light, dark] = colors.stone;
      fillPolygon(ctx, halfRing(piece), light);
      for (let i = 0; i <= 10; i++) {
        const angle = (i / 10 - 0.5) * Math.PI * 0.94;
        fillCircle(ctx, x + Math.cos(angle) * radius * 0.86, y + Math.sin(angle) * radius * 0.86, 2.6, dark);
      }
      fillBox(ctx, x + radius * 0.12, y, radius * 0.44, radius * 0.44, dark);
      fillBox(ctx, x + radius * 0.12, y, radius * 0.32, radius * 0.32, light);
      fillCircle(ctx, x + radius * 0.12, y, radius * 0.09, colors.wood[1]);
    },
  },
};
