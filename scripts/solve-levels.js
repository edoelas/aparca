/* Busca cómo superar cada nivel sin choques ni conos, y guarda la solución para los tests.
   Uso: npm run solve            busca las que faltan o ya no sirven
        npm run solve -- --all   las busca todas de nuevo
   Es una búsqueda A* sobre posición y ángulo, con el mismo modelo de coche que el juego. */
import { readFile, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { CAR, carCenter, placeCar, sizeOf } from '../src/game/car.js';
import { goalsOf } from '../src/game/goals.js';
import {
  bounds, corners, edgesCross, isInside, isRect, polygonsTouch, rect, toLocal, toRadians,
} from '../src/game/geometry.js';
import { LEVELS } from '../src/game/levels.js';
import { CONE_RADIUS } from '../src/game/simulation.js';
import { followSolution } from '../tests/unit/driver.js';

const FILE = new URL('../tests/fixtures/solutions.json', import.meta.url);
const STEERS = [-1, -0.5, 0, 0.5, 1];
const MAP_CELL = 10;
// De más a menos holgura con los obstáculos; las búsquedas finas son más lentas
const ATTEMPTS = [
  { margin: 3, cell: 8, angles: 48, weight: 1.3 },
  { margin: 2, cell: 5, angles: 72, weight: 1.6 },
  { margin: 1.2, cell: 4, angles: 90, weight: 2 },
];
const TIME_LIMIT = 20_000;

/** Cola de prioridad: sale primero el valor más bajo. */
class Queue {
  #items = [];

  get size() {
    return this.#items.length;
  }

  push(priority, value) {
    const items = this.#items;
    let i = items.length;
    const item = { priority, value };
    items.push(item);
    while (i) {
      const parent = (i - 1) >> 1;
      if (items[parent].priority <= priority) break;
      items[i] = items[parent];
      i = parent;
    }
    items[i] = item;
  }

  pop() {
    const items = this.#items;
    const top = items[0];
    const last = items.pop();
    if (items.length) {
      let i = 0;
      for (let child = 1; child < items.length; child = 2 * i + 1) {
        if (items[child + 1]?.priority < items[child].priority) child++;
        if (items[child].priority >= last.priority) break;
        items[i] = items[child];
        i = child;
      }
      items[i] = last;
    }
    return top.value;
  }
}

/** Como polygonsTouch, pero mucho más rápida: solo vale para formas convexas. */
function convexTouch(A, B) {
  for (const shape of [A, B]) {
    for (let i = 0; i < shape.length; i++) {
      const [x1, y1] = shape[i];
      const [x2, y2] = shape[(i + 1) % shape.length];
      const [nx, ny] = [y2 - y1, x1 - x2];
      let [minA, maxA, minB, maxB] = [Infinity, -Infinity, Infinity, -Infinity];
      for (const [x, y] of A) {
        const d = x * nx + y * ny;
        if (d < minA) minA = d;
        if (d > maxA) maxA = d;
      }
      for (const [x, y] of B) {
        const d = x * nx + y * ny;
        if (d < minB) minB = d;
        if (d > maxB) maxB = d;
      }
      if (maxA < minB || maxB < minA) return false; // hay una recta que las separa
    }
  }
  return true;
}

const isConvex = (shape) => {
  const turns = shape.map(([x, y], i) => {
    const [x2, y2] = shape[(i + 1) % shape.length];
    const [x3, y3] = shape[(i + 2) % shape.length];
    return Math.sign((x2 - x) * (y3 - y2) - (y2 - y) * (x3 - x2));
  });
  return !(turns.includes(1) && turns.includes(-1));
};

/** Obstáculos del nivel, con las esquinas de los coches sin redondear. */
const obstaclesOf = (level) =>
  [
    ...level.paredes,
    ...level.coches.map((c) => {
      const { length, width } = sizeOf(c);
      return corners(c.x, c.y, toRadians(c.dir), length, width);
    }),
  ].map((shape) => {
    const { x, y, w, h } = bounds(shape);
    return { shape, x: x + w / 2, y: y + h / 2, radius: Math.hypot(w, h) / 2, touch: isConvex(shape) ? convexTouch : polygonsTouch };
  });

function collisionTest(level, margin) {
  const obstacles = obstaclesOf(level);
  const area = bounds(level.limites);
  const simpleLimits = isRect(level.limites);
  const isOutside = (box) =>
    simpleLimits
      ? box.some(([x, y]) => x < area.x || y < area.y || x > area.x + area.w || y > area.y + area.h)
      : box.some((p) => !isInside(p, level.limites)) || edgesCross(box, level.limites);
  const reach = Math.hypot(CAR.length / 2 + margin, CAR.width / 2 + margin);
  return (car) => {
    const { x, y, angle } = carCenter(car);
    const box = corners(x, y, angle, CAR.length + margin * 2, CAR.width + margin * 2);
    if (isOutside(box)) return true;
    for (const o of obstacles) {
      if (Math.hypot(o.x - x, o.y - y) < o.radius + reach && o.touch(box, o.shape)) return true;
    }
    return level.conos.some((cone) => {
      const [u, v] = toLocal(cone, { x, y }, angle);
      const du = Math.max(0, Math.abs(u) - CAR.length / 2);
      const dv = Math.max(0, Math.abs(v) - CAR.width / 2);
      return Math.hypot(du, dv) < CONE_RADIUS + margin;
    });
  };
}

function goalTest({ meta }) {
  const goalAngle = toRadians(meta.dir);
  return (car) => {
    const { x, y, angle } = carCenter(car);
    if (Math.abs(Math.sin(angle - goalAngle)) > 0.11) return false;
    if (meta.unSentido && Math.cos(angle - goalAngle) < 0) return false;
    return corners(x, y, angle, CAR.length - 2, CAR.width - 2).every((p) => {
      const [u, v] = toLocal(p, meta, goalAngle);
      return Math.abs(u) < meta.largo / 2 - 1.5 && Math.abs(v) < meta.ancho / 2 - 1.5;
    });
  };
}

/** Distancia a la meta rodeando obstáculos, sin tener en cuenta el giro del coche. */
function distanceMap(level) {
  const area = bounds(level.limites);
  const columns = Math.ceil(area.w / MAP_CELL) + 1;
  const rows = Math.ceil(area.h / MAP_CELL) + 1;
  const obstacles = obstaclesOf(level);
  const distances = new Float64Array(columns * rows).fill(Infinity);
  const isFree = (i, j) => {
    const [x, y] = [area.x + i * MAP_CELL, area.y + j * MAP_CELL];
    const body = rect(x - 14, y - 14, 28, 28);
    return isInside([x, y], level.limites) && !obstacles.some((o) => o.touch(body, o.shape));
  };
  const free = Array.from(distances, (_, n) => isFree(n % columns, Math.floor(n / columns)));
  const cellOf = (x, y) => [
    Math.round((x - area.x) / MAP_CELL),
    Math.round((y - area.y) / MAP_CELL),
  ];
  const neighbours = (i, j, radius) => {
    const found = [];
    for (let u = Math.max(0, i - radius); u <= Math.min(columns - 1, i + radius); u++) {
      for (let v = Math.max(0, j - radius); v <= Math.min(rows - 1, j + radius); v++) {
        found.push([u, v]);
      }
    }
    return found;
  };

  const queue = new Queue();
  const start = cellOf(level.meta.x, level.meta.y);
  distances[start[1] * columns + start[0]] = 0;
  queue.push(0, start);
  while (queue.size) {
    const [i, j] = queue.pop();
    for (const [u, v] of neighbours(i, j, 1)) {
      const next = distances[j * columns + i] + MAP_CELL * Math.hypot(u - i, v - j);
      if (!free[v * columns + u] || next >= distances[v * columns + u] - 1e-9) continue;
      distances[v * columns + u] = next;
      queue.push(next, [u, v]);
    }
  }
  return (x, y) => {
    const [i, j] = cellOf(x, y);
    const exact = distances[j * columns + i];
    if (exact < Infinity) return exact;
    return Math.min(1500, ...neighbours(i, j, 2).map(([u, v]) => distances[v * columns + u] + 20));
  };
}

function move(car, distance, steer) {
  const turn = (distance * Math.tan(steer * CAR.maxSteer)) / CAR.wheelbase;
  const heading = car.angle + turn / 2;
  return {
    x: car.x + Math.cos(heading) * distance,
    y: car.y + Math.sin(heading) * distance,
    angle: car.angle + turn,
  };
}

/** Une los pasos seguidos con la misma marcha y volante: [[distancia, volante], …]. */
function toSolution(node) {
  const solution = [];
  for (; node.parent; node = node.parent) {
    const first = solution[0];
    if (first && first[1] === node.steer && first[0] * node.distance > 0) {
      first[0] += node.distance;
    } else {
      solution.unshift([node.distance, node.steer]);
    }
  }
  return solution;
}

function search(level, { margin, cell, angles, weight }) {
  const deadline = Date.now() + TIME_LIMIT;
  const collides = collisionTest(level, margin);
  const isGoal = goalTest(level);
  const distanceToGoal = distanceMap(level);
  const { meta } = level;
  const goalAngle = toRadians(meta.dir);

  const estimate = (car) => {
    const { x, y, angle } = carCenter(car);
    const distance = distanceToGoal(x, y);
    if (distance >= 250) return distance;
    const turn = meta.unSentido
      ? Math.acos(Math.max(-1, Math.min(1, Math.cos(angle - goalAngle))))
      : Math.asin(Math.min(1, Math.abs(Math.sin(angle - goalAngle))));
    return Math.max(distance, turn * 65);
  };
  const keyOf = (car, gear) => {
    const turn = Math.round((car.angle / (2 * Math.PI)) * angles);
    const sector = ((turn % angles) + angles) % angles;
    const [column, row] = [Math.round(car.x / cell) + 1000, Math.round(car.y / cell) + 1000];
    return ((column * 10_000 + row) * angles + sector) * 2 + (gear > 0 ? 1 : 0);
  };

  const queue = new Queue();
  const best = new Map();
  queue.push(0, { car: placeCar(level.inicio), cost: 0, gear: 0, steer: 0, parent: null });
  while (queue.size && Date.now() < deadline) {
    const node = queue.pop();
    if (node.parent && best.get(keyOf(node.car, node.gear)) < node.cost) continue;
    if (isGoal(node.car)) return toSolution(node);
    const near = Math.hypot(node.car.x - meta.x, node.car.y - meta.y) < 130;
    for (const length of near ? [4, 12] : [12]) {
      for (const gear of [1, -1]) {
        for (const steer of STEERS) {
          const car = move(node.car, gear * length, steer);
          const cost =
            node.cost +
            length * (gear < 0 ? 1.4 : 1) +
            (node.gear && gear !== node.gear ? 45 : 0) +
            Math.abs(steer - node.steer) * 5 +
            Math.abs(steer) * length * 0.05;
          const key = keyOf(car, gear);
          if (best.get(key) <= cost) continue;
          if (collides(car) || collides(move(node.car, (gear * length) / 2, steer))) continue;
          best.set(key, cost);
          const next = { car, cost, gear, steer, distance: gear * length, parent: node };
          queue.push(cost + weight * estimate(car), next);
        }
      }
    }
  }
  return null;
}

/** Tiempo de una conducción normal, con algo de margen. */
function goldTime(solution) {
  const total = (sign) =>
    solution.reduce((sum, [d]) => sum + (d * sign > 0 ? Math.abs(d) : 0), 0);
  const changes = solution.filter(([d], i) => i && d * solution[i - 1][0] < 0).length;
  const driving = total(1) / 70 + total(-1) / 45 + changes * 1.2 + 2;
  return Math.ceil(driving * 1.3 + changes * 2.5 + 1);
}

/** Medallas orientativas. Con varios coches se suman los tiempos. */
function suggestedTimes(parts) {
  const gold = parts.reduce((sum, part) => sum + goldTime(part), 0);
  return { oro: gold, plata: Math.ceil(gold * 1.5), bronce: Math.ceil(gold * 2.3) };
}

const isClean = (game) => !game.crashes && !game.fallenCones.size;
const isPerfect = (game) => game.won && isClean(game);

/** Un coche tras otro, en el orden de las plazas: cada uno se busca con los anteriores ya aparcados. */
function solve(level) {
  const parts = [];
  let scene = level;
  for (const [i, goal] of goalsOf(level).entries()) {
    const part = ATTEMPTS.values()
      .map((attempt) => search({ ...scene, meta: goal }, attempt))
      .find((found) => {
        if (!found) return false;
        const game = followSolution(level, level.plazas ? [...parts, found] : found);
        if (!isClean(game) || !game.taken.has(i)) return false;
        scene = game.scene;
        return true;
      });
    if (!part) {
      if (level.plazas) console.log(`  ${level.nombre}: falla la plaza ${i + 1}`);
      return null;
    }
    parts.push(part);
  }
  return level.plazas ? parts : parts[0];
}

/** Reparte los niveles entre varios hilos, dejando libre la mitad del procesador. */
async function solveAll(levels) {
  const results = new Map();
  const pending = [...levels];
  const work = () =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url));
      const next = () => {
        const level = pending.shift();
        if (level) worker.postMessage(level);
        else resolve(worker.terminate());
      };
      worker.on('error', reject);
      worker.on('message', ({ nombre, solution }) => {
        results.set(nombre, solution);
        next();
      });
      next();
    });
  const threads = Math.max(1, Math.min(levels.length, availableParallelism() >> 1));
  await Promise.all(Array.from({ length: threads }, work));
  return results;
}

async function main() {
  const saved = JSON.parse(await readFile(FILE, 'utf8').catch(() => '{}'));
  const isSolved = ({ nombre }, i) =>
    !process.argv.includes('--all') &&
    saved[nombre] &&
    isPerfect(followSolution(LEVELS[i], saved[nombre]));
  const found = await solveAll(LEVELS.filter((level, i) => !isSolved(level, i)));

  const lines = [];
  for (const [i, { nombre }] of LEVELS.entries()) {
    const solution = found.has(nombre) ? found.get(nombre) : saved[nombre];
    if (solution) {
      lines.push(`  ${JSON.stringify(nombre)}: ${JSON.stringify(solution)}`);
      const { oro, plata, bronce } = suggestedTimes(LEVELS[i].plazas ? solution : [solution]);
      console.log(`✔ ${nombre}: medallas orientativas ${oro} / ${plata} / ${bronce} s`);
    } else {
      process.exitCode = 1;
      console.log(`✖ ${nombre}: no se ha encontrado solución`);
    }
  }
  await writeFile(FILE, `{\n${lines.join(',\n')}\n}\n`);
}

if (isMainThread) {
  await main();
} else {
  parentPort.on('message', (level) =>
    parentPort.postMessage({ nombre: level.nombre, solution: solve(level) }),
  );
}
