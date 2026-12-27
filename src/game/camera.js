/* Cámara que gira con el coche: el morro siempre apunta hacia arriba en la pantalla. */

const MIN_VISIBLE = 0.7; // parte del lado más largo del nivel que cabe siempre en la pantalla
const JUMP = 30; // un paso mayor en un fotograma no es conducir: ha salido otro coche
const CATCH_UP = 6; // rapidez con la que alcanza al coche siguiente

/** El ángulo equivalente entre -π y π. */
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Sigue al coche con exactitud, salvo cuando cambia de sitio de golpe: entonces va hasta él poco a poco. */
export class CarCamera {
  #last = null;
  #offset = { x: 0, y: 0, angle: 0 };

  reset() {
    this.#last = null;
    this.#offset = { x: 0, y: 0, angle: 0 };
  }

  /**
   * @param car centro y ángulo del coche
   * @param isStill sin animaciones: salta directamente al coche siguiente
   * @returns el punto y el ángulo a los que mira
   */
  follow({ x, y, angle }, dt, isStill = false) {
    const offset = this.#offset;
    const last = this.#last;
    if (last && Math.hypot(x - last.x, y - last.y) > JUMP) {
      offset.x += last.x - x;
      offset.y += last.y - y;
      offset.angle = wrap(offset.angle + last.angle - angle);
    }
    const left = isStill ? 0 : Math.exp(-CATCH_UP * dt);
    for (const key of Object.keys(offset)) offset[key] *= left;
    this.#last = { x, y, angle };
    return { x: x + offset.x, y: y + offset.y, angle: angle + offset.angle };
  }
}

/** Escala fija, para que el nivel no crezca ni encoja al girar. */
export const cameraScale = (area, screen) =>
  Math.min(
    screen.w / area.w,
    screen.h / area.h,
    Math.min(screen.w, screen.h) / (MIN_VISIBLE * Math.max(area.w, area.h)),
  );

/**
 * Transformación (nivel → pantalla) con el coche mirando hacia arriba. Si el nivel girado no cabe,
 * se desplaza hacia el coche, sin pasarse de los bordes.
 * @param area rectángulo del nivel
 * @param screen rectángulo de la pantalla donde se encaja
 * @param target lo que devuelve "follow"
 */
export function cameraView(area, screen, target) {
  const scale = cameraScale(area, screen);
  const turn = -Math.PI / 2 - target.angle;
  const [c, s] = [Math.cos(turn) * scale, Math.sin(turn) * scale];
  const width = area.w * Math.abs(c) + area.h * Math.abs(s);
  const height = area.w * Math.abs(s) + area.h * Math.abs(c);
  const center = { x: area.x + area.w / 2, y: area.y + area.h / 2 };
  const [dx, dy] = [target.x - center.x, target.y - center.y];
  const pan = (distance, size, room) => {
    const limit = Math.max(0, (size - room) / 2);
    return Math.min(limit, Math.max(-limit, distance));
  };
  const panX = pan(dx * c - dy * s, width, screen.w);
  const panY = pan(dx * s + dy * c, height, screen.h);
  return [
    c, s, -s, c,
    screen.x + screen.w / 2 - panX - (center.x * c - center.y * s),
    screen.y + screen.h / 2 - panY - (center.x * s + center.y * c),
  ];
}

/** Cuadrado del nivel que contiene todo lo que puede llegar a verse en un lienzo, mire donde mire la cámara, y su escala. */
export function cameraReach(area, screen, canvas) {
  const scale = cameraScale(area, screen);
  const diagonal = Math.hypot(area.w, area.h) * scale;
  const pan = Math.hypot(Math.max(0, diagonal - screen.w) / 2, Math.max(0, diagonal - screen.h) / 2);
  const [x, y] = [screen.x + screen.w / 2, screen.y + screen.h / 2];
  const corner = Math.hypot(Math.max(x, canvas.width - x), Math.max(y, canvas.height - y));
  const radius = (pan + corner) / scale;
  return {
    x: area.x + area.w / 2 - radius,
    y: area.y + area.h / 2 - radius,
    w: radius * 2,
    h: radius * 2,
    scale,
  };
}
