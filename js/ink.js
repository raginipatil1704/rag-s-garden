// Pen-and-ink helpers: every illustration in the garden is drawn with these.
export const INK = '#2f362d';

// Seeded random, so every visitor gets exactly the same landscape.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth curve through points (Catmull-Rom), returned as a dense polyline.
export function spline(pts, closed = true, step = 5) {
  const n = pts.length, out = [];
  const at = i => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const k = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t +
        (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)));
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

export function blob(r, cx, cy, rx, ry, n = 9, jitter = 0.12) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, k = 1 + (r() - 0.5) * 2 * jitter;
    return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
  });
}

// Leafy cloud outline made of uneven bumps.
export function scallop(r, cx, cy, rx, ry, n = 11, bulge = 0.34) {
  const base = blob(r, cx, cy, rx, ry, n, 0.09), out = [];
  base.forEach((p, i) => {
    const q = base[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1];
    const b = bulge * (0.75 + r() * 0.5);
    for (let j = 0; j < 9; j++) {
      const t = j / 9, s = Math.sin(Math.PI * t) * b;
      out.push([p[0] + dx * t + dy * s, p[1] + dy * t - dx * s]);
    }
  });
  return out;
}

export function trace(c, line, closed = true) {
  c.beginPath();
  line.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  if (closed) c.closePath();
}

// A line with uneven weight and the odd lifted-pen gap.
export function pen(c, line, r, { w = 2.6, closed = true, color = INK, gaps = 0.03 } = {}) {
  c.strokeStyle = color; c.lineCap = 'round'; c.lineJoin = 'round';
  const phase = r() * 6, n = line.length;
  let skip = 0;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    if (skip-- > 0) continue;
    if (r() < gaps / 3) { skip = 1; continue; }
    const a = line[i], b = line[(i + 1) % n];
    c.lineWidth = w * (0.8 + 0.32 * Math.sin(i * 0.23 + phase) + 0.12 * Math.sin(i * 0.9));
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
  }
}

export function shape(c, line, r, { fill, ...ink } = {}) {
  if (fill) { trace(c, line); c.fillStyle = fill; c.fill(); }
  pen(c, line, r, ink);
}

export function inside(c, line, draw) {
  c.save(); trace(c, line); c.clip(); draw(); c.restore();
}

export const stroke = (c, pts, r, o = {}) =>
  pen(c, spline(pts, false, 4), r, { w: 2, closed: false, gaps: 0, ...o });
