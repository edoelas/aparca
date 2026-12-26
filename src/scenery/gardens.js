/* Composiciones de jardín que pueden usar varias ciudades. */
const BORDERS = ['wood', 'hedge', null];
const PLANTS = ['bush', 'spiky', 'leafy', 'flowery'];
const CORNER_CHANCE = 0.6; // de que una esquina tenga plantas
const STONE_STEP = 24;
const FEATURE_RADIUS = 46;

/** Grupos de tres plantas en las esquinas: una grande y dos pequeñas a sus lados. */
export function addCornerPlants({ x, y, w, h }, kit) {
  const { random, pick } = kit;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    if (random() > CORNER_CHANCE) continue;
    for (const [dx, dy, size] of [[38, 38, 19], [74, 32, 12], [32, 74, 12]]) {
      kit.plant({
        kind: pick(PLANTS),
        x: x + sx * (w / 2 - dx),
        y: y + sy * (h / 2 - dy),
        radius: size + random() * 3,
        color: random(),
      });
    }
  }
}

/** Césped, a veces cercado, con plantas en las esquinas. */
export function addGarden(box, kit) {
  kit.ground({ kind: 'lawn', ...box, border: kit.pick(BORDERS) });
  addCornerPlants(box, kit);
}

/** Losas desde lo que hay en un jardín hasta la calle más cercana, si la parcela da a alguna. */
export function addStones({ x, y }, kit) {
  const exit = kit.nearestStreet({ x, y, w: 0, h: 0 });
  if (!exit) return;
  const distance = Math.hypot(exit[0] - x, exit[1] - y);
  const [dx, dy] = [(exit[0] - x) / distance, (exit[1] - y) / distance];
  for (let at = FEATURE_RADIUS + 4; at < distance - 18; at += STONE_STEP) {
    kit.place({ kind: 'stone', x: x + dx * at, y: y + dy * at, radius: 7.5, color: 0 });
  }
}
