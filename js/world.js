// The landscape. Fully seeded: same trees, same pond, same path for everybody.
// Changing the seed or sizes moves scenery under flowers that are already planted.
import { rng, spline, blob } from './ink.js';

export const WORLD = { w: 4800, h: 3200 };

const TALL = { pine: [62, 250], leafy: [80, 210] };
const r = rng(20417);

const pondLine = spline([[3010, 1120], [3120, 960], [3340, 900], [3560, 950], [3700, 1090], [3640, 1240], [3440, 1290], [3290, 1370], [3090, 1310]], true, 14);
const pathMid = spline([[-80, 2280], [420, 2160], [900, 2310], [1400, 2130], [1820, 1850], [2350, 1820], [2800, 1620], [3010, 1480], [3500, 1520], [3950, 1700], [4400, 1610], [4900, 1720]], false, 34);
const branchMid = spline([[2350, 1820], [2280, 1450], [2420, 1100], [2300, 700], [2440, 300], [2400, -80]], false, 34);

function ribbon(mid, half) {
  const L = [], R = [];
  mid.forEach((p, i) => {
    const q = mid[Math.min(i + 1, mid.length - 1)], o = mid[Math.max(i - 1, 0)];
    const dx = q[0] - o[0], dy = q[1] - o[1], d = Math.hypot(dx, dy) || 1;
    const a = half * (0.8 + r() * 0.4), b = half * (0.8 + r() * 0.4);
    L.push([p[0] - (dy / d) * a, p[1] + (dx / d) * a]);
    R.push([p[0] + (dy / d) * b, p[1] - (dx / d) * b]);
  });
  return { left: spline(L, false, 9), right: spline(R, false, 9) };
}

function toPath(line, closed = true) {
  const p = new Path2D();
  line.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
  if (closed) p.closePath();
  return p;
}

function inPoly(x, y, poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
const near = (x, y, line, d) => line.some(p => (p[0] - x) ** 2 + (p[1] - y) ** 2 < d * d);
export const inPond = (x, y, pad = 0) => inPoly(x, y, pondLine) || (pad > 0 && near(x, y, pondLine, pad));
const onPath = (x, y, d) => near(x, y, pathMid, d) || near(x, y, branchMid, d);

function build() {
  const items = [], ground = [];
  const add = (kind, x, y, extra = {}) => {
    const it = { kind, v: Math.floor(r() * 997), x, y, s: 0.85 + r() * 0.32, flip: r() < 0.5, ph: r() * 6.28, ...extra };
    (['tuft', 'speck', 'pebbles'].includes(kind) ? ground : items).push(it);
    return it;
  };
  const free = (x, y, d) => !items.some(i => (i.x - x) ** 2 + ((i.y - y) * 1.4) ** 2 < d * d);

  add('sign', 1995, 1760, { s: 1.1, flip: false });

  // Groves inside the meadow, dense woods around the edge.
  const groves = [[820, 1160, 300], [1560, 620, 270], [3960, 2380, 330], [2900, 2580, 260], [1180, 2760, 280], [4060, 620, 330], [2840, 560, 200], [620, 1780, 170]];
  for (let y = 40; y < WORLD.h + 130; y += 84) for (let x = 0; x < WORLD.w + 60; x += 92) {
    const px = x + (r() - 0.5) * 74, py = y + (r() - 0.5) * 62;
    const edge = Math.min(px, WORLD.w - px, py, WORLD.h - py);
    let p = edge < 130 ? 0.86 : edge < 280 ? 0.42 : edge < 420 ? 0.1 : 0.008;
    for (const [gx, gy, gr] of groves) {
      const d = Math.hypot(px - gx, (py - gy) * 1.3) / gr;
      if (d < 1) p = Math.max(p, 0.72 * (1 - d * 0.7));
    }
    if (r() > p || inPond(px, py, 90) || onPath(px, py, 105) || !free(px, py, 82)) continue;
    const pineSide = Math.sin(px * 0.0021 + 1) + Math.cos(py * 0.0032) > 0.1;
    add(r() < (pineSide ? 0.8 : 0.22) ? 'pine' : 'leafy', px, py);
  }
  // Hand-placed trees that frame the view people arrive to.
  for (const [k, x, y, v] of [['pine', 1620, 1500, 0], ['pine', 1700, 1556, 3], ['leafy', 1540, 1590, 0], ['leafy', 2590, 1430, 2], ['pine', 2690, 1470, 1], ['leafy', 1690, 2120, 1], ['leafy', 2660, 1950, 3]]) add(k, x, y, { v });
  const trees = items.filter(i => TALL[i.kind]);

  // Undergrowth gathers near trees; the odd one strays into the open.
  const scatter = (kind, n, gap, nearTrees) => {
    for (let k = 0, tries = 0; k < n && tries < n * 14; tries++) {
      let x, y;
      if (r() < nearTrees) {
        const t = trees[Math.floor(r() * trees.length)], a = r() * 6.28, d = 60 + r() * 110;
        x = t.x + Math.cos(a) * d; y = t.y + Math.sin(a) * d * 0.7;
      } else { x = r() * WORLD.w; y = r() * WORLD.h; }
      if (x < 20 || y < 40 || x > WORLD.w - 20 || y > WORLD.h - 6 || inPond(x, y, 34) || onPath(x, y, 62) || !free(x, y, gap)) continue;
      add(kind, x, y); k++;
    }
  };
  scatter('bush', 120, 62, 0.8); scatter('rock', 80, 54, 0.45); scatter('log', 7, 100, 0.7); scatter('stump', 12, 80, 0.7);
  scatter('mushroom', 95, 34, 0.88); scatter('fern', 110, 40, 0.8);

  for (let k = 0; k < 24; k++) {
    const p = pondLine[Math.floor(r() * pondLine.length)];
    add('reed', p[0] + (r() - 0.5) * 16, p[1] + (r() - 0.5) * 8);
  }
  for (let k = 0; k < 2300; k++) {
    const x = r() * WORLD.w, y = r() * WORLD.h, q = r();
    if (inPond(x, y, 16) || onPath(x, y, 44)) continue;
    add(q < 0.8 ? 'tuft' : q < 0.95 ? 'speck' : 'pebbles', x, y);
  }
  items.sort((a, b) => a.y - b.y);
  ground.sort((a, b) => a.y - b.y);

  const patches = Array.from({ length: 95 }, () => {
    const x = r() * WORLD.w, y = r() * WORLD.h, rx = 90 + r() * 260, ry = rx * (0.35 + r() * 0.25);
    return { path: toPath(spline(blob(r, x, y, rx, ry, 11, 0.24), true, 14)), tone: r() < 0.5 ? 'light' : 'dark', x, y, rad: rx * 1.35 };
  });
  const dash = line => { // broken pen line along the path edge
    const p = new Path2D(); let on = 0;
    line.forEach((q, i) => { if (on > 0) p.lineTo(q[0], q[1]); else if (on < -2 - r() * 5) { p.moveTo(q[0], q[1]); on = 4 + r() * 14; } on--; });
    return p;
  };
  const roads = [ribbon(branchMid, 27), ribbon(pathMid, 34)].map(({ left, right }) =>
    ({ fill: toPath([...left, ...[...right].reverse()]), edges: [dash(left), dash(right)] }));

  const pads = Array.from({ length: 11 }, () => {
    let x, y; do { x = 3040 + r() * 620; y = 930 + r() * 400; } while (!inPond(x, y) || near(x, y, pondLine, 42));
    return { x, y, s: 11 + r() * 11, a: r() * 6, bloom: r() < 0.35 };
  });
  return { items, ground, trees, patches, roads, pads, pond: toPath(pondLine) };
}

export const land = build();

// Returns null when a flower can grow here, otherwise a short reason.
export function cannotPlant(x, y, flowers, gap = 30) {
  if (x < 60 || y < 150 || x > WORLD.w - 60 || y > WORLD.h - 40) return "That's past the edge of the garden";
  if (inPond(x, y, 12)) return "It would get its feet wet here";
  for (const t of land.trees) {
    const [hw, h] = TALL[t.kind], dx = Math.abs(t.x - x), dy = t.y - y;
    if (dx < hw * t.s * 0.8 && dy > -12 && dy < h * t.s * 0.86) return 'A tree would hide it here';
  }
  for (const i of land.items) if (!TALL[i.kind] && Math.abs(i.x - x) < 30 && i.y - y > -14 && i.y - y < 26) return 'Something is already growing here';
  for (const f of flowers) if (Math.hypot(f.x - x, (f.y - y) * 1.5) < gap) return 'Too close to another flower';
  return null;
}

export function findSpot(x, y, flowers) {
  for (let d = 0; d < 1600; d += 26) for (let a = 0; a < 6.28; a += d ? Math.max(0.25, 40 / d) : 7) {
    const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.7;
    if (!cannotPlant(px, py, flowers, 95)) return { x: px, y: py };
  }
  return { x, y };
}
