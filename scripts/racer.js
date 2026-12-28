/* Busca la forma más rápida de superar un nivel sin choques ni conos, con la física y las teclas del juego.
   Da la mejor ruta que encuentra en el tiempo que se le deja: no demuestra que no
   haya otra mejor.

   1. timeMap: cuánto falta, más o menos, hasta la plaza desde cada posición, ángulo y marcha.
   2. explore: avanza todas las maniobras a la vez, décima a décima, y se queda con las más prometedoras.
   3. polish: retoca al azar la mejor ruta para arañar lo que queda.

   Una ruta es una lista de partes, una por coche, y cada parte una lista de [pasos, volante, marcha]
   con las teclas pulsadas: -1, 0 o 1. */
import { CAR, carCenter, placeCar } from '../src/game/car.js';
import { goalsOf } from '../src/game/goals.js';
import { bounds, toRadians } from '../src/game/geometry.js';
import { pressKey } from '../src/game/keys.js';
import { quantize } from '../src/game/replay.js';
import { scoreGame } from '../src/game/score.js';
import { PARKED_SPEED, createGame, isParked, rollCar, stepGame } from '../src/game/simulation.js';
import { collisionTest } from './solver.js';

const STEP = 1 / 120; // el mismo paso que usa el juego
const FULL_LOCK = 60; // pasos que tarda una tecla en llevar el volante al tope
const CHECK_EVERY = 4; // pasos entre comprobaciones de choque: unos 4 píxeles a toda velocidad
const MAX_TIME = 90;
const FORWARD = 135;
const REVERSE = 90;

const TAU = 2 * Math.PI;
const HOLD = 12; // pasos que dura cada mando al explorar: con menos, se pierde en maniobras diminutas

/* Detalle: rejilla del mapa ("cell", "angles") con pasos de "arc", y cuánto se parecen dos posiciones para
   quedarse solo con una ("same"). El fino es para huecos justos y circuitos pequeños. */
const NORMAL = { cell: 8, angles: 72, arc: 12, same: { distance: 6, turn: 15 } };
const FINE = { cell: 3, angles: 144, arc: 5, same: { distance: 3, turn: 30 } };
const FINE_AREA = 120_000;
/* Se prueban en orden mientras quede tiempo. "margin" es la holgura con los obstáculos; "width", cuántas
   posiciones se conservan, y "gearChange", los segundos que se supone que cuesta cambiar de sentido: según
   el circuito, acierta más con uno o con otro. */
const TRIES = [
  { ...NORMAL, margin: 0.05, width: 1500, gearChange: 1 },
  { ...NORMAL, margin: 0.05, width: 1500, gearChange: 0.4 },
  { ...FINE, margin: 0.05, width: 1200, gearChange: 0.4 },
  { ...FINE, margin: 0.05, width: 1200, gearChange: 1 },
  { ...NORMAL, margin: 0.05, width: 4500, gearChange: 0.6 },
  { ...NORMAL, margin: 0.7, width: 1500, gearChange: 0.6 },
  { ...FINE, margin: 0.4, width: 4000, gearChange: 0.4 },
];

/* ---------- Conducir ---------- */

const RELEASED = { steer: 0, speed: 0 };

/** Mandos tras un paso con esas teclas. Para cambiar de sentido hay que soltar una antes de pulsar la otra. */
function holdKeys(input, steer, speed) {
  const next = (axis, key) => (!key || input[axis] * key < 0 ? 0 : pressKey(axis, input[axis], key, STEP));
  return quantize({ steer: next('steer', steer), speed: next('speed', speed) });
}

/**
 * Conduce la ruta en el juego de verdad y devuelve la partida.
 * @param onStep recibe los mandos de cada paso y la partida, antes de que avance
 */
export function playRoute(level, route, onStep = () => {}) {
  const game = createGame(level);
  for (const part of route) {
    const { size } = game.taken;
    const isDone = () => game.taken.size > size;
    let input = RELEASED;
    const step = (steer, speed) => {
      input = holdKeys(input, steer, speed);
      onStep(input, game);
      stepGame(game, input, STEP);
    };
    for (const [steps, steer, speed] of part) {
      for (let i = 0; i < steps && !isDone(); i++) step(steer, speed);
    }
    // Quieto hasta que el juego lo dé por aparcado
    for (let i = 0; i < 1 / STEP && !isDone(); i++) step(0, 0);
    if (!isDone()) break;
  }
  return game;
}

const isClean = (game) => !game.crashes && !game.fallenCones.size;

/** Segundos que marca el juego con esa ruta; Infinity si no aparca o toca algo. */
export function routeTime(level, route) {
  const game = playRoute(level, route);
  return game.won && isClean(game) ? scoreGame(game).total : Infinity;
}

/** Un paso sin obstáculos. El coche lleva consigo la posición de los mandos ("input"). */
function rollKeys(car, steer, speed) {
  const input = holdKeys(car.input, steer, speed);
  return { ...rollCar(car, input, STEP), input };
}

/** Avanza sin mirar obstáculos más que de vez en cuando. Devuelve null si choca. */
function drive(car, steer, speed, steps, collides) {
  for (let i = 1; i <= steps; i++) {
    car = rollKeys(car, steer, speed);
    if ((i % CHECK_EVERY === 0 || i === steps) && collides(car)) return null;
  }
  return car;
}

/** Frena del todo. Devuelve los pasos hasta que el juego empieza a dar el coche por parado, o null. */
function brake(car, steer, { collides, fits }) {
  let still = Math.abs(car.speed) < PARKED_SPEED ? 0 : null;
  for (let steps = 1; steps < 200; steps++) {
    car = rollKeys(car, steer, 0);
    if (still === null && Math.abs(car.speed) < PARKED_SPEED) still = steps;
    if (car.speed === 0) return !collides(car) && fits(car) ? { steps, still } : null;
  }
  return null;
}

/* ---------- 1. Mapa de tiempos ---------- */

function roll(car, distance, steer) {
  const turn = (distance * Math.tan(steer * CAR.maxSteer)) / CAR.wheelbase;
  const heading = car.angle + turn / 2;
  return {
    x: car.x + Math.cos(heading) * distance,
    y: car.y + Math.sin(heading) * distance,
    angle: car.angle + turn,
  };
}

/** Posiciones en las que el coche está bien aparcado. */
function parkedPoses(goal, fits) {
  const poses = [];
  const reach = Math.hypot(goal.largo, goal.ancho) / 2;
  for (let turn = -8; turn <= 8; turn++) {
    for (const side of [0, 180]) {
      const dir = goal.dir + side + turn * 3.5;
      for (let u = -reach; u <= reach; u += 4) {
        for (let v = -reach; v <= reach; v += 4) {
          const car = placeCar({ x: goal.x + u, y: goal.y + v, dir });
          if (fits(car)) poses.push(car);
        }
      }
    }
  }
  return poses;
}

/**
 * Segundos que faltan hasta la plaza, calculados hacia atrás desde ella. Cuenta giros, obstáculos y cambios
 * de marcha, pero supone que siempre se va a la velocidad máxima.
 */
function timeMap(level, goal, { collides, fits }, { cell, angles, arc, gearChange }) {
  const area = bounds(level.limites);
  const margin = CAR.length; // el eje trasero nunca se aleja más del borde
  const columns = Math.ceil((area.w + margin * 2) / cell);
  const rows = Math.ceil((area.h + margin * 2) / cell);
  const times = new Float32Array(columns * rows * angles * 2).fill(Infinity);
  const indexOf = ({ x, y, angle }, gear) => {
    const i = Math.floor((x - area.x + margin) / cell);
    const j = Math.floor((y - area.y + margin) / cell);
    if (i < 0 || j < 0 || i >= columns || j >= rows) return -1;
    const sector = ((Math.round((angle / TAU) * angles) % angles) + angles) % angles;
    return ((j * columns + i) * angles + sector) * 2 + (gear > 0 ? 1 : 0);
  };

  // Una lista por cada centésima, en vez de una cola ordenada: hay cientos de miles de posiciones
  const buckets = [];
  const relax = (car, gear, time) => {
    const index = indexOf(car, gear);
    if (index < 0 || time >= times[index] - 1e-6 || collides(car)) return;
    times[index] = time;
    (buckets[Math.floor(time * 100)] ??= []).push({ car, gear, time, index });
  };
  for (const car of parkedPoses(goal, fits)) {
    relax(car, 1, 0);
    relax(car, -1, 0);
  }
  for (let b = 0; b < buckets.length; b++) {
    for (const { car, gear, time, index } of buckets[b] ?? []) {
      if (time > times[index] + 1e-6) continue;
      const cost = arc / (gear > 0 ? FORWARD : REVERSE);
      for (const steer of [-1, -0.5, 0, 0.5, 1]) relax(roll(car, -gear * arc, steer), gear, time + cost);
      relax(car, -gear, time + gearChange);
    }
    buckets[b] = undefined;
  }

  const lookUp = (car, gear) => {
    const index = indexOf(car, gear);
    if (index < 0) return Infinity;
    if (times[index] < Infinity) return times[index];
    // Casilla sin visitar: vale la vecina más cercana en ángulo, con algo de recargo
    const side = TAU / angles;
    return 0.3 + Math.min(
      times[indexOf({ ...car, angle: car.angle + side }, gear)],
      times[indexOf({ ...car, angle: car.angle - side }, gear)],
    );
  };
  return (car) => {
    const inGear = (gear) => {
      const top = gear > 0 ? FORWARD : REVERSE;
      const speed = Math.max(0, car.speed * gear);
      const wrongWay = Math.max(0, -car.speed * gear) / 110;
      // Lo que se pierde hasta coger velocidad, acelerando a 80
      return lookUp(car, gear) + wrongWay + (top - speed) ** 2 / (160 * top);
    };
    return Math.min(inGear(1), inGear(-1));
  };
}

/* ---------- 2. Exploración ---------- */

/** Mandos desde la salida hasta ese momento, uniendo los seguidos que sean iguales. */
function toPart(node, last) {
  const part = [last];
  for (; node; node = node.parent) if (node.move) part.unshift(node.move);
  return joinMoves(part);
}

function joinMoves(part) {
  const joined = [];
  for (const [steps, steer, speed] of part) {
    const previous = joined.at(-1);
    if (previous && previous[1] === steer && previous[2] === speed) previous[0] += steps;
    else if (steps > 0) joined.push([steps, steer, speed]);
  }
  return joined;
}

/** Una posición por casilla: las casi iguales no aportan nada. */
const stateKey = ({ x, y, angle, speed, steer }, same) => {
  const sector = Math.round((((angle % TAU) + TAU) % TAU) * same.turn);
  const place = (Math.round(x / same.distance) + 500) * 4000 + Math.round(y / same.distance) + 500;
  return (place * 400 + sector) * 200 + (Math.round(speed / 20) + 8) * 10 + Math.round(steer / 0.2) + 4;
};

/**
 * @param width cuántas posiciones se conservan en cada momento
 * @param limit no busca rutas más lentas, en segundos
 * @returns rutas encontradas, de la más rápida a la más lenta: [{ time, part }]
 */
function explore(starts, field, { width, same, limit, deadline }) {
  const { collides, timeLeft } = field;
  const found = [];
  let best = limit;
  let layer = starts;
  const visited = new Set(); // llegar más tarde al mismo sitio nunca es mejor
  for (let steps = 0; layer.length && steps * STEP < best && Date.now() < deadline; steps += HOLD) {
    const states = new Map();
    for (const node of layer) {
      if (node.left < 1.5) {
        for (const steer of [-1, 0, 1]) {
          const stop = brake(node.car, steer, field);
          const time = stop && (steps + stop.still) * STEP;
          if (!stop || time >= best) continue;
          best = time;
          found.unshift({ time, part: toPart(node, [stop.steps, steer, 0]) });
        }
      }
      for (const speed of [1, -1]) {
        for (const steer of [-1, 0, 1]) {
          const car = drive(node.car, steer, speed, HOLD, collides);
          if (!car) continue;
          const left = timeLeft(car);
          if ((steps + HOLD) * STEP + left > best + 0.5) continue;
          const key = stateKey(car, same);
          // Al arrancar, el coche tarda en salir de su propia casilla
          if (visited.has(key) && key !== node.key) continue;
          if (!(states.get(key)?.left <= left)) states.set(key, { car, key, left, parent: node, move: [HOLD, steer, speed] });
        }
      }
    }
    layer = [...states.values()].sort((a, b) => a.left - b.left).slice(0, width);
    for (const { key } of layer) visited.add(key);
  }
  return found;
}

/* ---------- 3. Pulido ---------- */

/** Tiempo de una parte sin pasar por el juego, para probar miles de retoques. */
function partTime(start, part, field, isFirst, limit) {
  let car = start;
  let steps = 0;
  let started = !isFirst;
  for (const [length, steer, speed] of part) {
    if (speed) started = true;
    if (started) steps += length;
    if (steps * STEP > limit + 0.5) return Infinity;
    car = drive(car, steer, speed, length, field.collides);
    if (!car) return Infinity;
  }
  const stop = brake(car, part.at(-1)[1], field);
  if (!stop) return Infinity;
  // Si ya venía parado, los últimos pasos de la ruta no cuentan: lo dirá el juego
  return (steps + stop.still) * STEP;
}

const pick = (list) => list[Math.floor(Math.random() * list.length)];

function tweak(part) {
  const next = part.map((move) => [...move]);
  for (let n = pick([1, 1, 2, 3]); n > 0; n--) {
    const i = Math.floor(Math.random() * next.length);
    const change = Math.round((Math.random() - 0.5) * pick([4, 12, 40]));
    const kind = Math.random();
    if (kind < 0.35) next[i][0] += change;
    else if (kind < 0.7) {
      // Adelanta o retrasa un cambio de mando sin alargar la ruta
      const j = Math.min(i + 1, next.length - 1);
      next[i][0] += change;
      if (j !== i) next[j][0] -= change;
    } else if (kind < 0.8) next[i][1] = pick([-1, 0, 1]);
    else if (kind < 0.9) next.splice(i, 0, [pick([4, 8, 16]), pick([-1, 0, 1]), next[i][2]]);
    else if (next.length > 1) next.splice(i, 1);
  }
  return joinMoves(next.filter(([steps]) => steps > 0));
}

function polish(start, part, field, isFirst, deadline) {
  // El frenazo final lo pone partTime
  let current = part.at(-1)[2] ? part : part.slice(0, -1);
  if (!current.length) return part;
  let time = partTime(start, current, field, isFirst, Infinity);
  let best = { time, part: current };
  const begin = Date.now();
  while (Date.now() < deadline) {
    const heat = 0.06 * (1 - (Date.now() - begin) / (deadline - begin));
    for (let i = 0; i < 50; i++) {
      const next = tweak(current);
      if (!next.length) continue;
      const nextTime = partTime(start, next, field, isFirst, best.time);
      if (nextTime > time && Math.random() >= Math.exp((time - nextTime) / (heat + 1e-6))) continue;
      [current, time] = [next, nextTime];
      if (time < best.time) best = { time, part: current };
    }
  }
  const [first, ...others] = best.part;
  // Antes de arrancar basta con lo que tarda el volante en llegar al tope
  const opening = isFirst && !first[2] ? [Math.min(first[0], FULL_LOCK), first[1], 0] : first;
  return [opening, ...others, [120, best.part.at(-1)[1], 0]];
}

/* ---------- Todo junto ---------- */

/** Aparca un coche en "goal", siguiendo la partida tras "route". Devuelve la ruta con esa parte, o null. */
function addCar(level, route, goal, { seconds, scale, seed }) {
  const { scene } = playRoute(level, route);
  const isFirst = !route.length;
  const start = { ...placeCar(level.inicio), input: RELEASED };
  const fits = (car) => isParked({ goals: [goal], taken: new Set(), car });
  const begin = Date.now();
  const until = (part) => begin + seconds * 1000 * part;
  const partial = { ...level, ...partialGoals(level, route, goal) };
  const fieldFor = (margin) => ({ collides: collisionTest(scene, margin), fits });

  let best = null;
  const tryPart = (part) => {
    const time = routeTime(partial, [...route, part]);
    if (time < (best?.time ?? Infinity)) best = { time, part };
    return time < Infinity;
  };
  if (seed) tryPart(seed);

  const { w, h } = bounds(level.limites);
  let limit = MAX_TIME;
  for (const { margin, width, same, ...detail } of TRIES) {
    if (best && (Date.now() > until(0.6) || (detail.cell === FINE.cell && w * h > FINE_AREA))) continue;
    const field = fieldFor(margin);
    field.timeLeft = timeMap(scene, goal, field, detail);
    const nodeFor = (car, move) => ({ car, left: field.timeLeft(car), parent: null, move });
    // El reloj no arranca hasta que el coche se mueve: con el primero se puede girar antes el volante
    const starts = [nodeFor(start)];
    if (isFirst) {
      for (const steer of [-1, 1]) {
        starts.push(nodeFor(drive(start, steer, 0, FULL_LOCK, () => false), [FULL_LOCK, steer, 0]));
      }
    }
    // Sin ninguna ruta todavía, cada intento tiene su tiempo completo
    const deadline = best ? until(0.6) : Date.now() + seconds * 1000;
    const found = explore(starts, field, { width: Math.ceil(width * scale), same, limit, deadline });
    // La más rápida puede rozar algo en el juego: vale la primera que no
    const valid = found.find(({ part }) => tryPart(part));
    if (valid) limit = Math.min(limit, valid.time);
  }
  if (!best) return null;

  const ROUNDS = 3;
  const rest = Math.max(until(1) - Date.now(), seconds * 200);
  for (let round = 0; round < ROUNDS; round++) {
    tryPart(polish(start, best.part, fieldFor(0), isFirst, Date.now() + rest / ROUNDS));
  }
  return [...route, best.part];
}

/** Un nivel que se acaba al ocupar las plazas de "route" y además "goal". */
function partialGoals(level, route, goal) {
  const { goals, taken } = playRoute(level, route);
  const [meta, ...plazas] = [...[...taken].map((i) => goals[i]), goal];
  return { meta, plazas };
}

const ordersOf = (items) =>
  items.length < 2 ? [items] : items.flatMap((item) => ordersOf(items.filter((other) => other !== item)).map((rest) => [item, ...rest]));

/** Aparca los coches en ese orden, cada uno lo más rápido posible con los anteriores ya puestos. */
function raceInOrder(level, order, options, cache = new Map()) {
  let route = [];
  order.forEach((goal, i) => {
    if (!route) return;
    const key = order.slice(0, i + 1).map((g) => `${g.x},${g.y}`).join(' ');
    if (!cache.has(key)) cache.set(key, addCar(level, route, goal, options));
    route = cache.get(key);
  });
  return route;
}

/**
 * La ruta más rápida que encuentra: { time, route }, o null.
 * @param seconds tiempo de búsqueda por coche, aproximado
 * @param scale con menos de 1 explora menos posiciones: más rápido y peor
 * @param known ruta de la que partir, si ya hay una; solo se usa con un coche
 */
export function race(level, { seconds = 40, scale = 1, known } = {}) {
  const goals = goalsOf(level);
  const timed = (route) => ({ route, time: route ? routeTime(level, route) : Infinity });
  let orders = [goals];
  if (goals.length > 1 && !level.enOrden) {
    // Primero un tanteo de todos los órdenes; a fondo, solo los dos mejores
    const cache = new Map();
    orders = ordersOf(goals)
      .map((order) => ({ order, ...timed(raceInOrder(level, order, { seconds: seconds / 10, scale: scale / 5 }, cache)) }))
      .sort((a, b) => a.time - b.time)
      .slice(0, 2)
      .map(({ order }) => order);
  }
  const best = orders
    .map((order) => timed(raceInOrder(level, order, { seconds, scale, seed: goals.length === 1 ? known?.[0] : null })))
    .sort((a, b) => a.time - b.time)[0];
  return best.time < Infinity ? best : null;
}
