/* Reglas del juego. No sabe nada de la pantalla: recibe los mandos y avanza el estado. */
import { CAR, carCenter, carOutline, parkedOutline, placeCar, sizeOf } from './car.js';
import { goalOutline, goalsOf, occupiedAt } from './goals.js';
import { edgesCross, isInside, polygonsTouch, toDegrees, toLocal, toRadians } from './geometry.js';

export const CONE_RADIUS = 8;
/** Segundos que se suman por cada error, iguales en todos los niveles. */
export const PENALTY = { cone: 3, crash: 5 };
/** Duración del aviso visual de choque, en segundos. */
export const FLASH_TIME = 0.4;

const STEER_RATE = 2.2; // rad/s
const MAX_FORWARD = 135;
const MAX_REVERSE = 90;
const ACCELERATION = 80;
const BRAKING = 220;
const BOUNCE = 0.25; // parte de la velocidad que se conserva, hacia atrás, al chocar
const CONTACT_MARGIN = 3; // hay que separarse esto para que un nuevo golpe cuente
/** Por debajo de esta velocidad, el coche cuenta como parado. */
export const PARKED_SPEED = 4;
// Coseno del desvío máximo respecto a la plaza, 30°. En una plaza normal no cabe tan girado: lo que manda es
// que esté dentro, que es lo que se ve. Solo evita que en una enorme valga aparcar cruzado.
const PARKED_ANGLE = Math.cos(Math.PI / 6);
const CONFIRM_TIME = 0.6; // segundos quieto en la plaza para darlo por aparcado

const BORDER = -1; // identificador del borde en obstaclesHit

const reachOf = ({ length, width }) => Math.hypot(length, width) / 2;

export const createGame = (level) => ({
  level,
  scene: level, // el nivel, con los coches que se van aparcando
  goals: goalsOf(level),
  taken: new Set(), // plazas ya ocupadas, por su posición en "goals"
  parked: new Map(), // cómo quedó el coche de cada una
  waited: 0, // segundos de confirmación de los coches anteriores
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

/** ¿Hay una plaza sobre la salida? Con varios coches, el siguiente aparecería encima del aparcado. */
export const startIsGoal = ({ inicio, plazas, meta }) =>
  Boolean(plazas) &&
  goalsOf({ meta, plazas }).some((goal) => polygonsTouch(goalOutline(goal), parkedOutline(inicio)));

export const startIsBlocked = (level) =>
  startIsGoal(level) || obstaclesHit(level, placeCar(level.inicio)).length > 0;

/** ¿Está el coche entero dentro de la plaza y bien orientado? */
function fitsIn(meta, car) {
  const { x, y, angle } = carCenter(car);
  const goalAngle = toRadians(meta.dir);
  const fits = carOutline(x, y, angle).every((p) => {
    const [u, v] = toLocal(p, meta, goalAngle);
    return Math.abs(u) <= meta.largo / 2 && Math.abs(v) <= meta.ancho / 2;
  });
  const facing = Math.cos(angle - goalAngle);
  // unSentido: el morro debe mirar hacia "dir"
  return fits && (meta.unSentido ? facing : Math.abs(facing)) >= PARKED_ANGLE;
}

/** ¿Se puede ocupar ya esa plaza? Si van en orden, solo la del turno. */
export const isAvailable = ({ level, taken }, index) =>
  level?.enOrden ? index === taken.size : !taken.has(index);

/** Plaza disponible en la que está el coche, o undefined. */
export const parkedGoal = (game) =>
  game.goals.find((goal, i) => isAvailable(game, i) && fitsIn(goal, game.car));

export const isParked = (game) => parkedGoal(game) !== undefined;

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

/** El coche tras un paso sin obstáculos. No cambia el original. */
export function rollCar(car, input, dt) {
  const next = { ...car };
  updateControls(next, input, dt);
  return advance(next, dt);
}

/** Mueve el coche. Devuelve true si golpea un obstáculo nuevo. */
function moveCar(game, dt) {
  const { scene: level, contacts } = game;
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
 * Deja el coche en su plaza: se acaba la partida o sale el siguiente, con este como obstáculo.
 * Devuelve los coches que se marchan porque la plaza del turno siguiente está donde ellos.
 */
function leaveCar(game, goal) {
  const { goals, taken, parked, level } = game;
  const index = goals.indexOf(goal);
  game.car.speed = 0;
  taken.add(index);
  if (taken.size === goals.length) {
    game.won = true;
    return [];
  }
  const { x, y, angle } = carCenter(game.car);
  parked.set(index, { x, y, dir: toDegrees(angle) });
  const staying = level.enOrden ? occupiedAt(goals, taken.size) : [...parked.keys()];
  const gone = [...parked.keys()].filter((i) => !staying.includes(i)).map((i) => {
    const pose = parked.get(i);
    parked.delete(i);
    return pose;
  });
  game.scene = { ...level, coches: [...level.coches, ...parked.values()] };
  game.car = placeCar(level.inicio);
  game.contacts.clear();
  game.waited += game.parkedTime;
  game.parkedTime = 0;
  return gone;
}

/**
 * Avanza la partida "dt" segundos.
 * @param input mandos, de -1 a 1: { steer, speed }
 * @returns lo ocurrido en este paso: { crashed, cones, parked, gone, won }; "parked" es la plaza que se acaba
 *   de ocupar, o null, y "gone", los coches aparcados que se marchan
 */
export function stepGame(game, input, dt) {
  if (game.won) return { crashed: false, cones: 0, parked: null, gone: [], won: false };
  if (input.speed) game.started = true;
  if (game.started) game.time += dt;

  updateControls(game.car, input, dt);
  const crashed = moveCar(game, dt);
  game.flash = Math.max(0, game.flash - dt);
  const cones = knockCones(game);
  game.penalty += cones * PENALTY.cone;

  const still = Math.abs(game.car.speed) < PARKED_SPEED;
  const goal = still ? parkedGoal(game) : undefined;
  game.parkedTime = goal ? game.parkedTime + dt : 0;
  const parked = game.parkedTime > CONFIRM_TIME ? goal : null;
  const gone = parked ? leaveCar(game, parked) : [];
  return { crashed, cones, parked, gone, won: game.won };
}
