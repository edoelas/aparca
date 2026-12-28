/* Animaciones que acompañan a la partida. Son solo visuales: no cambian ni la física ni el resultado. */
import { CAR, carCenter, parkedOutline } from '../game/car.js';
import { isInside, toLocal } from '../game/geometry.js';
import { CONE_RADIUS } from '../game/simulation.js';

const ROLL_FRICTION = 1.7;
const MIN_SPEED = 3;
const BOUNCE = 0.45;
const CONFETTI = 70;
const CONFETTI_FRICTION = 2.2;
const HIT_PUSH = 45; // velocidad que da el golpe, además de la del coche

const LEAVE_TIME = 0.6; // segundos que tarda en desvanecerse un coche que se marcha

export class Effects {
  /** Conos caídos, por su posición en el nivel: { x, y, vx, vy, angle, spin }. */
  cones = new Map();
  /** Confeti: { x, y, vx, vy, angle, spin, size, color, life, fade }; "life" va de 1 a 0. */
  confetti = [];
  /** Segundos desde que se aparcó, o null. */
  celebration = null;
  /** Última plaza ocupada y segundos desde entonces: { goal, time }, o null. */
  parked = null;
  /** Coches que dejan su plaza al siguiente: { x, y, dir, fade }; "fade" va de 1 a 0. */
  leaving = [];
  #random;
  #isStill;

  /** @param isStill función que dice si hay que evitar el movimiento */
  constructor({ random = Math.random, isStill = () => false } = {}) {
    this.#random = random;
    this.#isStill = isStill;
  }

  reset() {
    this.cones.clear();
    this.confetti = [];
    this.celebration = null;
    this.parked = null;
    this.leaving = [];
  }

  /** Se marchan estos coches aparcados. */
  leave(cars) {
    if (!this.#isStill()) this.leaving.push(...cars.map((car) => ({ ...car, fade: 1 })));
  }

  /** Se ha aparcado un coche y aún quedan más. */
  park(goal) {
    if (!this.#isStill()) this.parked = { goal, time: 0 };
  }

  /** Lanza confeti desde la plaza. Sin movimiento, la plaza solo se ilumina. */
  celebrate(goal, colors) {
    const { x, y } = goal;
    this.parked = { goal, time: 0 };
    this.celebration = 0;
    if (this.#isStill()) return;
    const random = this.#random;
    this.confetti = Array.from({ length: CONFETTI }, (_, i) => {
      const direction = random() * Math.PI * 2;
      const speed = 70 + random() * 260;
      return {
        x,
        y,
        vx: Math.cos(direction) * speed,
        vy: Math.sin(direction) * speed,
        angle: random() * Math.PI,
        spin: (random() - 0.5) * 16,
        size: 5 + random() * 5,
        color: colors[i % colors.length],
        life: 1,
        fade: 0.45 + random() * 0.4,
      };
    });
  }

  update(game, dt) {
    if (this.celebration !== null) this.celebration += dt;
    if (this.parked) this.parked.time += dt;
    this.confetti = this.confetti.filter((piece) => fly(piece, dt));
    this.leaving = this.leaving.filter((car) => (car.fade -= dt / LEAVE_TIME) > 0);
    for (const index of game.fallenCones) {
      if (!this.cones.has(index)) this.cones.set(index, this.#knock(game, index));
    }
    if (this.#isStill() || !this.cones.size) return;
    const obstacles = [...game.level.paredes, ...game.scene.coches.map((car) => parkedOutline(car))];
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

/** Devuelve false cuando el papel ya se ha desvanecido. */
function fly(piece, dt) {
  const friction = Math.exp(-CONFETTI_FRICTION * dt);
  piece.vx *= friction;
  piece.vy *= friction;
  piece.x += piece.vx * dt;
  piece.y += piece.vy * dt;
  piece.angle += piece.spin * dt;
  piece.life -= piece.fade * dt;
  return piece.life > 0;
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
