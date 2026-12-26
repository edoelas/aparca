/* Reglas del juego. No sabe nada de la pantalla: recibe los mandos y avanza el estado. */
import { CAR, carCenter, carOutline, parkedOutline, placeCar, sizeOf } from './car.js';
import { edgesCross, isInside, polygonsTouch, toLocal, toRadians } from './geometry.js';

export const CONE_RADIUS = 8;
/** Segundos que se suman por cada error, iguales en todos los niveles. */
export const PENALTY = { cone: 3, crash: 5 };
/** Duración del aviso visual de choque, en segundos. */
export const FLASH_TIME = 0.4;

const STEER_RATE = 2.2; // rad/s
const MAX_FORWARD = 90;
const MAX_REVERSE = 60;
const ACCELERATION = 80;
const BRAKING = 220;
const BOUNCE = 0.25; // parte de la velocidad que se conserva, hacia atrás, al chocar
const CONTACT_MARGIN = 3; // hay que separarse esto para que un nuevo golpe cuente
const PARKED_SPEED = 4;
const PARKED_ANGLE = 0.14; // seno del desvío máximo respecto a la plaza
const CONFIRM_TIME = 0.6; // segundos quieto en la plaza para ganar

const BORDER = -1; // identificador del borde en obstaclesHit

const reachOf = ({ length, width }) => Math.hypot(length, width) / 2;

export const createGame = (level) => ({
  level,
  car: placeCar(level.inicio),
  fallenCones: new Set(),
  contacts: new Set(),
  crashes: 0,
  penalty: 0,
  time: 0,
  parkedTime: 0,
  flash: 0,
  started: false,
  won: false,
});

/** Obstáculos que toca el coche: -1 = borde; después, las paredes y los coches por orden. */
export function obstaclesHit(level, car, grow = 0) {
  const { x, y, angle } = carCenter(car);
  const outline = carOutline(x, y, angle, grow);
  const hits = [];
  if (edgesCross(outline, level.limites) || outline.some((p) => !isInside(p, level.limites))) {
    hits.push(BORDER);
  }
  level.paredes.forEach((wall, i) => {
    if (polygonsTouch(outline, wall)) hits.push(i);
  });
  level.coches.forEach((other, i) => {
    // Si están lejos no hace falta comparar contornos
    const reach = reachOf(CAR) + reachOf(sizeOf(other)) + grow;
    const near = Math.hypot(other.x - x, other.y - y) < reach;
    if (near && polygonsTouch(outline, parkedOutline(other))) hits.push(level.paredes.length + i);
  });
  return hits;
}

export const startIsBlocked = (level) => obstaclesHit(level, placeCar(level.inicio)).length > 0;

/** ¿Está el coche entero dentro de la plaza y bien orientado? */
export function isParked({ level: { meta }, car }) {
  const { x, y, angle } = carCenter(car);
  const goalAngle = toRadians(meta.dir);
  const fits = carOutline(x, y, angle).every((p) => {
    const [u, v] = toLocal(p, meta, goalAngle);
    return Math.abs(u) <= meta.largo / 2 && Math.abs(v) <= meta.ancho / 2;
  });
  const aligned = Math.abs(Math.sin(angle - goalAngle)) < PARKED_ANGLE;
  // unSentido: el morro debe mirar hacia "dir"
  return fits && aligned && (!meta.unSentido || Math.cos(angle - goalAngle) > 0);
}

const approach = (value, target, maxChange) => {
  const diff = target - value;
  return value + Math.sign(diff) * Math.min(Math.abs(diff), maxChange);
};

function updateControls(car, input, dt) {
  car.steer = approach(car.steer, input.steer * CAR.maxSteer, STEER_RATE * dt);
  const limit = input.speed > 0 ? MAX_FORWARD : MAX_REVERSE;
  const target = Math.sign(input.speed) * Math.abs(input.speed) ** 1.5 * limit;
  const braking = Math.abs(target) < Math.abs(car.speed) || target * car.speed < 0;
  car.speed = approach(car.speed, target, (braking ? BRAKING : ACCELERATION) * dt);
}

/** Modelo de bicicleta: las ruedas traseras no derrapan. */
function advance(car, dt) {
  const distance = car.speed * dt;
  const turn = (distance * Math.tan(car.steer)) / CAR.wheelbase;
  const heading = car.angle + turn / 2;
  return {
    ...car,
    x: car.x + Math.cos(heading) * distance,
    y: car.y + Math.sin(heading) * distance,
    angle: car.angle + turn,
  };
}

/** Mueve el coche. Devuelve true si golpea un obstáculo nuevo. */
function moveCar(game, dt) {
  const { level, contacts } = game;
  const previous = game.car;
  const next = advance(previous, dt);
  const hits = obstaclesHit(level, next);

  if (!hits.length) {
    game.car = next;
    if (contacts.size) {
      const near = obstaclesHit(level, next, CONTACT_MARGIN);
      for (const id of contacts) if (!near.includes(id)) contacts.delete(id);
    }
    return false;
  }

  // Busca el punto de contacto para no dejar hueco
  let free = 0;
  let blocked = 1;
  for (let i = 0; i < 7; i++) {
    const middle = (free + blocked) / 2;
    if (obstaclesHit(level, advance(previous, dt * middle)).length) blocked = middle;
    else free = middle;
  }
  game.car = { ...advance(previous, dt * free), speed: -previous.speed * BOUNCE };

  // Un choque cuenta una vez: no se repite hasta separarse de ese obstáculo
  const crashed = hits.some((id) => !contacts.has(id));
  if (crashed) {
    game.crashes++;
    game.penalty += PENALTY.crash;
    game.flash = FLASH_TIME;
  }
  hits.forEach((id) => contacts.add(id));
  return crashed;
}

/** Derriba los conos que toca el coche. Devuelve cuántos han caído. */
function knockCones({ level, car, fallenCones }) {
  const center = carCenter(car);
  const hx = CAR.length / 2 - CAR.cornerRadius;
  const hy = CAR.width / 2 - CAR.cornerRadius;
  const before = fallenCones.size;
  level.conos.forEach((cone, i) => {
    // Distancia del cono a la carrocería redondeada
    const [u, v] = toLocal(cone, center, center.angle);
    const distance = Math.hypot(Math.max(0, Math.abs(u) - hx), Math.max(0, Math.abs(v) - hy));
    if (distance < CONE_RADIUS + CAR.cornerRadius) fallenCones.add(i);
  });
  return fallenCones.size - before;
}

/**
 * Avanza la partida "dt" segundos.
 * @param input mandos, de -1 a 1: { steer, speed }
 * @returns lo ocurrido en este paso: { crashed, cones, won }
 */
export function stepGame(game, input, dt) {
  if (game.won) return { crashed: false, cones: 0, won: false };
  if (input.speed) game.started = true;
  if (game.started) game.time += dt;

  updateControls(game.car, input, dt);
  const crashed = moveCar(game, dt);
  game.flash = Math.max(0, game.flash - dt);
  const cones = knockCones(game);
  game.penalty += cones * PENALTY.cone;

  const still = Math.abs(game.car.speed) < PARKED_SPEED;
  game.parkedTime = still && isParked(game) ? game.parkedTime + dt : 0;
  if (game.parkedTime > CONFIRM_TIME) {
    game.won = true;
    game.car.speed = 0;
  }
  return { crashed, cones, won: game.won };
}
