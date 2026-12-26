/* Animaciones que acompañan a la partida. Son solo visuales: no cambian ni la física ni el resultado. */
import { CAR, carCenter, parkedOutline } from '../game/car.js';
import { isInside, toLocal } from '../game/geometry.js';
import { CONE_RADIUS } from '../game/simulation.js';

const ROLL_FRICTION = 1.7;
const MIN_SPEED = 3;
const BOUNCE = 0.45;
const HIT_PUSH = 45; // velocidad que da el golpe, además de la del coche

export class Effects {
  /** Conos caídos, por su posición en el nivel: { x, y, vx, vy, angle, spin }. */
  cones = new Map();
  #random;
  #isStill;

  /** @param isStill sin movimiento, para quien lo prefiere así */
  constructor({ random = Math.random, isStill = false } = {}) {
    this.#random = random;
    this.#isStill = isStill;
  }

  reset() {
    this.cones.clear();
  }

  update(game, dt) {
    for (const index of game.fallenCones) {
      if (!this.cones.has(index)) this.cones.set(index, this.#knock(game, index));
    }
    if (this.#isStill || !this.cones.size) return;
    const obstacles = [...game.level.paredes, ...game.level.coches.map((car) => parkedOutline(car))];
    const isFree = (x, y) =>
      isInside([x, y], game.level.limites) && !obstacles.some((shape) => isInside([x, y], shape));
    for (const cone of this.cones.values()) {
      pushAway(cone, game.car, isFree);
      roll(cone, dt, isFree);
    }
  }

  #knock({ level, car }, index) {
    const [x, y] = level.conos[index];
    const center = carCenter(car);
    const distance = Math.hypot(x - center.x, y - center.y) || 1;
    const vx = ((x - center.x) / distance) * HIT_PUSH + Math.cos(car.angle) * car.speed * 1.2;
    const vy = ((y - center.y) / distance) * HIT_PUSH + Math.sin(car.angle) * car.speed * 1.2;
    const spin = (this.#random() < 0.5 ? -1 : 1) * (5 + this.#random() * 6);
    return { x, y, vx, vy, angle: Math.atan2(vy, vx), spin };
  }
}

/** Rueda, frenándose, y rebota por separado en cada eje. */
function roll(cone, dt, isFree) {
  const speed = Math.hypot(cone.vx, cone.vy);
  if (speed < MIN_SPEED) {
    cone.vx = cone.vy = 0;
    return;
  }
  const reach = (v) => v * dt + Math.sign(v) * CONE_RADIUS;
  if (!isFree(cone.x + reach(cone.vx), cone.y)) cone.vx *= -BOUNCE;
  if (!isFree(cone.x, cone.y + reach(cone.vy))) cone.vy *= -BOUNCE;
  const x = cone.x + cone.vx * dt;
  const y = cone.y + cone.vy * dt;
  if (isFree(x, y)) {
    cone.x = x;
    cone.y = y;
  } else {
    cone.vx = cone.vy = 0; // encajonado en una esquina
  }
  cone.angle += cone.spin * Math.min(1, speed / 60) * dt;
  const friction = Math.exp(-ROLL_FRICTION * dt);
  cone.vx *= friction;
  cone.vy *= friction;
}

/** El coche aparta los conos caídos en vez de pasarles por encima. */
function pushAway(cone, car, isFree) {
  const center = carCenter(car);
  const [u, v] = toLocal([cone.x, cone.y], center, center.angle);
  const overlapU = CAR.length / 2 + CONE_RADIUS - Math.abs(u);
  const overlapV = CAR.width / 2 + CONE_RADIUS - Math.abs(v);
  if (overlapU <= 0 || overlapV <= 0) return;
  const alongCar = overlapU < overlapV;
  const angle = center.angle + (alongCar ? (u < 0 ? Math.PI : 0) : (v < 0 ? -1 : 1) * (Math.PI / 2));
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
  const overlap = Math.min(overlapU, overlapV);
  if (isFree(cone.x + dx * overlap, cone.y + dy * overlap)) {
    cone.x += dx * overlap;
    cone.y += dy * overlap;
  }
  const push = 15 + Math.abs(car.speed);
  if (cone.vx * dx + cone.vy * dy < push) {
    cone.vx = dx * push;
    cone.vy = dy * push;
  }
}
