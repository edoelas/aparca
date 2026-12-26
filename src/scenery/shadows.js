/* Motor de sombras del entorno. No sabe de ciudades ni de piezas: recibe volúmenes y una luz.
     volumen  { outline, height, hole }: contorno visto desde arriba, altura y, si lo tiene, un patio
     luz      { project(punto, altura, suelo), reaches(altura) }: el sol o una farola
   Una sombra cae en el suelo y en todo lo que sea más bajo que quien la da. */

const FAR = 700; // lo que se alarga la sombra de algo más alto que la farola

/** Luz lejana: todas las sombras van en la misma dirección y miden según la altura. */
export const sunLight = ({ x, y }) => ({
  project: ([px, py], height, floor = 0) => [px + x * (height - floor), py + y * (height - floor)],
  reaches: () => true,
});

/** Luz cercana: las sombras se abren desde ella, y son más largas cuanto más alto es el objeto. */
export const lampLight = ({ x, y }, lampHeight) => ({
  project([px, py], height, floor = 0) {
    const [dx, dy] = [px - x, py - y];
    const distance = Math.hypot(dx, dy) || 1;
    const longest = 1 + FAR / distance;
    const stretch = height < lampHeight ? Math.min(longest, (lampHeight - floor) / (lampHeight - height)) : longest;
    return [x + dx * stretch, y + dy * stretch];
  },
  reaches: (height) => height < lampHeight,
});

const ringsOf = ({ outline, hole }) => (hole ? [outline, hole] : [outline]);

/**
 * Sombra de un volumen sobre una superficie a la altura "floor": lo que barren sus lados y su parte alta.
 * @returns { sides: [polígono], top: [contorno, patio] }
 */
export function shadowOf(volume, light, floor = 0) {
  const top = ringsOf(volume).map((ring) => ring.map((point) => light.project(point, volume.height, floor)));
  const sides = ringsOf(volume).flatMap((ring, r) =>
    ring.map((point, i) => {
      const next = (i + 1) % ring.length;
      return [point, ring[next], top[r][next], top[r][i]];
    }),
  );
  return { sides, top };
}

function boxOf(points) {
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

const boxesTouch = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

function trace(ctx, rings) {
  ctx.beginPath();
  for (const ring of rings) {
    ring.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  }
}

function fillShadow(ctx, { sides, top }) {
  for (const side of sides) {
    trace(ctx, [side]);
    ctx.fill();
  }
  trace(ctx, top);
  ctx.fill('evenodd');
}

/** Pinta opaco, en un lienzo transparente, todo aquello a lo que no llega la luz. */
export function paintShadows(ctx, volumes, light) {
  const casters = volumes
    .map((volume) => {
      const onGround = shadowOf(volume, light);
      const box = boxOf([...volume.outline, ...onGround.top[0]]); // hasta dónde llega su sombra
      return { volume, onGround, box, base: boxOf(volume.outline) };
    })
    .sort((a, b) => a.volume.height - b.volume.height);
  ctx.fillStyle = '#000';
  for (const { onGround } of casters) fillShadow(ctx, onGround);

  // De abajo arriba: lo alto de cada volumen se libra de esa sombra, salvo de la que dan los más altos
  casters.forEach(({ volume, base }, i) => {
    const { height } = volume;
    ctx.save();
    trace(ctx, ringsOf(volume));
    if (light.reaches(height)) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fill('evenodd');
      ctx.globalCompositeOperation = 'source-over';
      const above = casters.slice(i + 1).filter((other) => other.volume.height > height && boxesTouch(other.box, base));
      if (above.length) {
        ctx.clip('evenodd');
        for (const other of above) fillShadow(ctx, shadowOf(other.volume, light, height));
      }
    } else {
      ctx.fill('evenodd');
    }
    ctx.restore();
  });
}
