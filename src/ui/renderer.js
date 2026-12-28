/* Dibuja una partida en un lienzo. */
import { cameraReach, cameraView } from '../game/camera.js';
import { carCenter, carOutline, parkedOutline } from '../game/car.js';
import { bounds, convexHull, toRadians } from '../game/geometry.js';
import { goalOutline, goalsOverlap } from '../game/goals.js';
import { CONE_RADIUS, parkedGoal } from '../game/simulation.js';
import { LIGHT, fillRoundRect, tracePolygon } from './drawing.js';
import { CAR_COLORS, PLAYER_COLOR } from './palette.js';
import { VEHICLE_HEIGHT, drawVehicle } from './vehicles.js';

const MARGIN = 8;
const HEIGHT = { wall: 13, cone: 18, fallenCone: 5 };
const SHADOW_OPACITY = 0.22;
const GOAL_COLOR = '#00ff7b';
const GOAL_LINE = 3;
const WAVE_TIME = 0.8;
const GHOST_OPACITY = 0.38;
const CONE_COLOR = '#ff7a1a';

// Las sombras se pintan opacas en una capa aparte, así los solapes no se oscurecen
const shadowLayer = document.createElement('canvas');
const shadows = shadowLayer.getContext('2d');

function fillPolygon(ctx, polygon) {
  tracePolygon(ctx, polygon);
  ctx.fill();
}

function fillCircle(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 7);
  ctx.fillStyle = color;
  ctx.fill();
}

const moveByLight = (polygon, height) =>
  polygon.map(([x, y]) => [x + LIGHT.x * height, y + LIGHT.y * height]);

/** Lo que barren los lados de una base al desplazarse según la altura. */
function sweptSides(polygon, height) {
  const moved = moveByLight(polygon, height);
  return polygon.map((a, i) => {
    const j = (i + 1) % polygon.length;
    return [a, polygon[j], moved[j], moved[i]];
  });
}

/** Sombra de una base convexa: un solo polígono, mucho más rápido de pintar que lado a lado. */
const convexShadow = (polygon, height) => convexHull([...polygon, ...moveByLight(polygon, height)]);

const wallShadow = (wall) =>
  convexHull(wall).length === wall.length
    ? [convexShadow(wall, HEIGHT.wall)]
    : [wall, moveByLight(wall, HEIGHT.wall), ...sweptSides(wall, HEIGHT.wall)];

/** Sombras de lo que no se mueve, de cada partida. Solo cambian al aparcar un coche. */
const stillShadows = new WeakMap();

function stillShadowsOf(game) {
  const { scene } = game;
  let cached = stillShadows.get(game);
  if (cached?.scene !== scene) {
    const polygons = [
      ...sweptSides(scene.limites, HEIGHT.wall), // el borde solo proyecta hacia dentro
      ...scene.paredes.flatMap(wallShadow),
      ...scene.coches.map((other) => convexShadow(parkedOutline(other), VEHICLE_HEIGHT[other.tipo ?? 'coche'])),
    ];
    cached = { scene, polygons };
    stillShadows.set(game, cached);
  }
  return cached.polygons;
}

/** Silueta de un cono tumbado. */
function fallenOutline({ x, y, angle }) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const points = [[-8, -8], [13, -2], [13, 2], [-8, 8]];
  return points.map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
}

function castConeShadow([x, y]) {
  shadows.beginPath();
  shadows.arc(x, y, CONE_RADIUS, 0, 7);
  shadows.fill();
  // Base redonda que termina en punta
  const height = HEIGHT.cone;
  const angle = Math.atan2(LIGHT.y, LIGHT.x);
  const spread = Math.acos(Math.min(1, CONE_RADIUS / height));
  const edge = (a) => [x + Math.cos(a) * CONE_RADIUS, y + Math.sin(a) * CONE_RADIUS];
  fillPolygon(shadows, [
    edge(angle - spread),
    [x + LIGHT.x * height, y + LIGHT.y * height],
    edge(angle + spread),
  ]);
}

function drawShadows(game, car, view, effects) {
  const { level, fallenCones } = game;
  const { x, y, angle } = carCenter(car);
  shadows.setTransform(1, 0, 0, 1, 0, 0);
  shadows.clearRect(0, 0, shadowLayer.width, shadowLayer.height);
  shadows.setTransform(...view);
  shadows.fillStyle = '#0b0e16';
  for (const polygon of stillShadowsOf(game)) fillPolygon(shadows, polygon);
  fillPolygon(shadows, convexShadow(carOutline(x, y, angle), VEHICLE_HEIGHT.coche));
  level.conos.forEach((cone, i) => {
    if (fallenCones.has(i)) {
      fillPolygon(shadows, convexShadow(fallenOutline(fallenCone(cone, i, effects)), HEIGHT.fallenCone));
    } else castConeShadow(cone);
  });
}

function drawCone(ctx, [x, y]) {
  fillCircle(ctx, x, y, CONE_RADIUS, CONE_COLOR);
  fillCircle(ctx, x, y, 3, '#fff');
}

/** Dónde ha ido a parar un cono caído. Sin efectos, se queda en su sitio. */
const fallenCone = ([x, y], index, effects) => effects?.cones.get(index) ?? { x, y, angle: 0 };

function drawFallenCone(ctx, cone) {
  ctx.save();
  ctx.fillStyle = CONE_COLOR;
  ctx.strokeStyle = CONE_COLOR;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  tracePolygon(ctx, fallenOutline(cone));
  ctx.fill();
  ctx.stroke();
  ctx.translate(cone.x, cone.y);
  ctx.rotate(cone.angle);
  ctx.fillStyle = '#fff'; // la franja
  fillPolygon(ctx, [[0, -6], [5, -4.5], [5, 4.5], [0, 6]]);
  ctx.restore();
}

/** Flecha de una plaza con sentido: hacia dónde va el morro. Con "outline", se distingue encima de un coche. */
function drawArrow(ctx, outline = null) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(2, -12);
  ctx.lineTo(16, 0);
  ctx.lineTo(2, 12);
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 9;
    ctx.stroke();
  }
  ctx.strokeStyle = GOAL_COLOR;
  ctx.lineWidth = 5;
  ctx.stroke();
}

function drawGoal(ctx, meta, parked) {
  const { x, y, dir, largo, ancho, unSentido } = meta;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(toRadians(dir));
  const fill = `rgba(0,255,120,${parked ? 0.6 : 0.25})`;
  // La línea acaba justo en el límite de la plaza: si el coche no la sobrepasa, está dentro
  const [w, h] = [largo - GOAL_LINE, ancho - GOAL_LINE];
  fillRoundRect(ctx, -w / 2, -h / 2, w, h, 8, fill);
  ctx.setLineDash([9, 6]);
  ctx.strokeStyle = GOAL_COLOR;
  ctx.lineWidth = GOAL_LINE;
  ctx.stroke();
  ctx.setLineDash([]);
  if (unSentido) drawArrow(ctx);
  ctx.restore();
}

function drawLines(ctx, lines) {
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const [x1, y1, x2, y2] of lines) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
}

const NUMBER_SIZE = 34;
const NUMBER_EDGE = '#10231a';
const SAME_SPOT = 24; // plazas con los centros más cerca que esto comparten sitio para los números

/** Plazas en orden: la del turno resaltada y las siguientes debajo, tenues. Donde se pisan solo se ve la primera. */
function drawOrderedGoals(ctx, { goals, taken }, floor, current) {
  for (let i = goals.length - 1; i >= taken.size; i--) {
    ctx.fillStyle = floor;
    fillPolygon(ctx, goalOutline(goals[i]));
    if (i === taken.size) {
      drawGoal(ctx, { ...goals[i], unSentido: false }, goals[i] === current);
    } else {
      ctx.save();
      ctx.globalAlpha = 0.45;
      drawGoal(ctx, { ...goals[i], unSentido: false }, false);
      ctx.restore();
    }
  }
}

/** Número de turno, siempre derecho aunque gire la cámara. */
function drawNumber(ctx, [x, y], number, isCurrent, scale, upright) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(upright);
  ctx.scale(scale, scale);
  ctx.font = `800 ${NUMBER_SIZE}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = NUMBER_EDGE;
  ctx.strokeText(number, 0, 2);
  ctx.fillStyle = isCurrent ? GOAL_COLOR : '#fff';
  ctx.fillText(number, 0, 2);
  ctx.restore();
}

/**
 * Número y flecha de cada turno, encima de los coches aparcados. Una plaza sola lleva la flecha en su sitio de
 * siempre y el número detrás; las que comparten lugar se reparten el largo, cada número con su flecha al lado.
 */
function drawTurns(ctx, { goals, taken, parked }, view) {
  const upright = -Math.atan2(view[1], view[0]);
  const spots = [];
  goals.forEach((goal, i) => {
    if (i < taken.size) return;
    const spot = spots.find(([first]) => Math.hypot(first.goal.x - goal.x, first.goal.y - goal.y) < SAME_SPOT);
    const turn = { index: i, goal };
    if (spot) spot.push(turn);
    else spots.push([turn]);
  });
  for (const spot of spots) {
    const { x, y, dir, largo } = spot[0].goal;
    const isCovered = [...parked.keys()].some((i) => goalsOverlap(goals[i], spot[0].goal));
    const angle = toRadians(dir);
    // De arriba abajo o de izquierda a derecha, mire hacia donde mire la plaza
    const flip = Math.sin(angle) < -0.01 || (Math.abs(Math.sin(angle)) < 0.01 && Math.cos(angle) < 0) ? -1 : 1;
    const [ux, uy] = [Math.cos(angle) * flip, Math.sin(angle) * flip]; // a lo largo
    const at = (along, across) => [x + ux * along + uy * across, y + uy * along - ux * across];
    const step = Math.min(46, (largo - 12) / spot.length);
    const scale = Math.min(1, step / 36);
    spot.forEach(({ index, goal }, i) => {
      const isCurrent = index === taken.size;
      const isAlone = spot.length === 1;
      const along = (i - (spot.length - 1) / 2) * step;
      const facing = toRadians(goal.dir);
      let number = at(along, 0);
      if (goal.unSentido) {
        // El centro de la flecha no está en su origen, sino algo más adelante
        const [cx, cy] = isAlone ? [x, y] : at(along, -16);
        const size = isAlone ? 1 : scale * 0.75; // al lado del número, para que quepan los dos
        const back = isAlone ? 0 : 9 * size;
        ctx.save();
        ctx.globalAlpha = isCurrent ? 1 : 0.75;
        ctx.translate(cx - Math.cos(facing) * back, cy - Math.sin(facing) * back);
        ctx.rotate(facing);
        ctx.scale(size, size);
        drawArrow(ctx, isCovered ? NUMBER_EDGE : null);
        ctx.restore();
        number = isAlone ? [x - Math.cos(facing) * 22, y - Math.sin(facing) * 22] : at(along, 12);
      }
      // Dos cifras ocupan el doble
      const fit = !isAlone && goal.unSentido && index >= 9 ? 0.65 : 1;
      drawNumber(ctx, number, index + 1, isCurrent, isAlone ? 1 : scale * fit, upright);
    });
  }
}

/** Ondas verdes que salen de una plaza recién ocupada. */
function drawWaves(ctx, { goal: meta, time }) {
  ctx.save();
  ctx.translate(meta.x, meta.y);
  ctx.rotate(toRadians(meta.dir));
  ctx.strokeStyle = GOAL_COLOR;
  for (const delay of [0, 0.25, 0.5]) {
    const progress = (time - delay) / WAVE_TIME;
    if (progress <= 0 || progress >= 1) continue;
    const grow = 50 * progress;
    const [w, h] = [meta.largo + grow * 2, meta.ancho + grow * 2];
    ctx.globalAlpha = 1 - progress;
    ctx.lineWidth = 6 * (1 - progress) + 1;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 8 + grow);
    ctx.stroke();
  }
  ctx.restore();
}

function drawConfetti(ctx, confetti) {
  for (const { x, y, angle, size, color, life } of confetti) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, life * 2);
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.fillRect(-size / 2, -size / 4, size, size / 2);
    ctx.restore();
  }
}

/** Traza varios polígonos a la vez, sin rendijas donde se tocan ni huecos donde se solapan. */
function tracePolygons(ctx, polygons) {
  ctx.beginPath();
  for (const polygon of polygons) {
    const area = polygon.reduce((sum, [x, y], i) => {
      const [nextX, nextY] = polygon[(i + 1) % polygon.length];
      return sum + x * nextY - nextX * y;
    }, 0);
    const points = area < 0 ? polygon.toReversed() : polygon; // todos en el mismo sentido
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  }
}

/** Las paredes dejan ver el fondo: el entorno, que las dibuja a su manera, o el color liso. */
function drawWalls(ctx, walls, color, paintBackground) {
  tracePolygons(ctx, walls);
  if (!paintBackground) {
    ctx.fillStyle = color;
    ctx.fill();
    return;
  }
  ctx.save();
  ctx.clip();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  paintBackground();
  ctx.restore();
}

/**
 * Ajusta los lienzos a su tamaño en pantalla y encaja el nivel. Devuelve la transformación y, si la
 * cámara gira, la zona del nivel que puede llegar a verse.
 */
function fitView(canvas, level, frame, camera) {
  const box = canvas.getBoundingClientRect();
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const width = Math.round(box.width * ratio);
  const height = Math.round(box.height * ratio);
  for (const target of [canvas, shadowLayer]) {
    if (target.width !== width || target.height !== height) {
      target.width = width;
      target.height = height;
    }
  }
  const inner = frame.getBoundingClientRect();
  const area = bounds(level.limites);
  const outer = { x: area.x - MARGIN, y: area.y - MARGIN, w: area.w + MARGIN * 2, h: area.h + MARGIN * 2 };
  const screen = {
    x: (inner.left - box.left) * ratio,
    y: (inner.top - box.top) * ratio,
    w: inner.width * ratio,
    h: inner.height * ratio,
  };
  if (camera) return { view: cameraView(outer, screen, camera), reach: cameraReach(outer, screen, canvas) };
  const scale = Math.min(screen.w / outer.w, screen.h / outer.h);
  const view = [
    scale, 0, 0, scale,
    screen.x + screen.w / 2 - (outer.x + outer.w / 2) * scale,
    screen.y + screen.h / 2 - (outer.y + outer.h / 2) * scale,
  ];
  return { view, reach: null };
}

/**
 * Dibuja la partida y devuelve la transformación usada (nivel → píxeles del lienzo).
 * @param colors uno de los THEMES
 * @param car dónde se dibuja el coche del jugador, si no es exactamente donde va la partida
 * @param effects animaciones de la partida; no hacen falta para un dibujo fijo
 * @param ghost posición del fantasma, si se ve
 * @param frame elemento en cuyo hueco se encaja el nivel, si el lienzo es más grande
 * @param camera punto y ángulo a los que mira la cámara que gira; sin ella, el nivel se ve fijo y entero
 * @param drawBackground recibe el contexto, la transformación y, si la cámara gira, la zona del nivel que
 *   puede llegar a verse; sin él, el fondo queda liso
 */
export function drawGame(
  canvas,
  game,
  colors,
  {
    car = game.car, effects = null, ghost = null, camera = null, drawBackground = null, frame = canvas,
  } = {},
) {
  const ctx = canvas.getContext('2d');
  const { level, scene, goals, taken, fallenCones, flash } = game;
  const { view, reach } = fitView(canvas, level, frame, camera);
  const paintBackground = drawBackground && (() => drawBackground(ctx, view, reach));
  drawShadows(game, car, view, effects);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  paintBackground?.();
  ctx.setTransform(...view);
  ctx.fillStyle = colors.floor;
  fillPolygon(ctx, level.limites);

  // Pintura del suelo y sombras, recortadas al interior
  ctx.save();
  tracePolygon(ctx, level.limites);
  ctx.clip();
  const current = parkedGoal(game);
  const isOrdered = Boolean(level.enOrden) && !game.won;
  if (isOrdered) {
    drawOrderedGoals(ctx, game, colors.floor, current);
  } else {
    goals.forEach((goal, i) => {
      // Al terminar, la última plaza sigue iluminada
      if (!taken.has(i) || (game.won && goal === effects?.parked?.goal)) drawGoal(ctx, goal, taken.has(i) || goal === current);
    });
  }
  drawLines(ctx, level.lineas);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = SHADOW_OPACITY;
  ctx.drawImage(shadowLayer, 0, 0);
  ctx.restore();

  if (level.paredes.length) drawWalls(ctx, level.paredes, colors.background, paintBackground);
  level.conos.forEach((cone, i) => {
    if (fallenCones.has(i)) drawFallenCone(ctx, fallenCone(cone, i, effects));
    else drawCone(ctx, cone);
  });
  scene.coches.forEach((other, i) => {
    const isMine = i >= level.coches.length; // aparcado en esta partida
    const color = isMine ? PLAYER_COLOR : (other.color ?? CAR_COLORS[i % CAR_COLORS.length]);
    drawVehicle(ctx, { ...other, angle: toRadians(other.dir) }, color);
  });
  for (const gone of effects?.leaving ?? []) {
    ctx.globalAlpha = gone.fade;
    drawVehicle(ctx, { ...gone, angle: toRadians(gone.dir) }, PLAYER_COLOR);
    ctx.globalAlpha = 1;
  }
  if (isOrdered) drawTurns(ctx, game, view);
  if (ghost) {
    ctx.globalAlpha = GHOST_OPACITY;
    drawVehicle(ctx, ghost, PLAYER_COLOR);
    ctx.globalAlpha = 1;
  }
  drawVehicle(ctx, carCenter(car), PLAYER_COLOR, car.steer);

  if (flash > 0) {
    // Aviso de choque
    ctx.globalAlpha = Math.min(1, flash * 2);
    tracePolygon(ctx, level.limites);
    ctx.strokeStyle = '#ff4d4f';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (effects?.parked) drawWaves(ctx, effects.parked);
  if (effects) drawConfetti(ctx, effects.confetti);
  return view;
}
