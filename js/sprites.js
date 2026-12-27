// Every tree, rock and mushroom, drawn once to an offscreen canvas and reused.
import { rng, spline, blob, scallop, shape, inside, stroke, trace, INK } from './ink.js';

export const RES = 1.7;
const pick = (r, a) => a[Math.floor(r() * a.length)];

export const SEASONS = {
  spring: { grass: '#b3c69a', light: '#c1d0a6', dark: '#a0b78a', leaves: ['#8fae7a', '#a3b97c', '#dba9ac', '#83a483'], pine: ['#5f8068', '#6b8b6c', '#557565'], drift: ['#eec3c6', '#f6dcd9'] },
  summer: { grass: '#a9c08c', light: '#b9cb98', dark: '#95b07c', leaves: ['#7fa268', '#8fae69', '#74986c', '#a0b56b'], pine: ['#557a5e', '#628564', '#4b6e5a'], drift: ['#f2ecc4', '#dfe8b8'] },
  autumn: { grass: '#bcbf92', light: '#cbca9f', dark: '#a9ae80', leaves: ['#cf8f58', '#d9ad5f', '#b8694f', '#a9a463'], pine: ['#61795f', '#6f8565', '#566d5b'], drift: ['#d08a50', '#dcb264', '#b5684e'] },
  winter: { grass: '#c9d3c4', light: '#dde4d8', dark: '#b5c3b3', leaves: ['#a9b9a4', '#b9bea2', '#9aafa6', '#c5c3b0'], pine: ['#5d7a72', '#6b8780', '#52706a'], drift: ['#ffffff', '#f3f7f7'] },
};

function sheet(w, h, draw, sway = 0) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * RES); c.height = Math.ceil(h * RES);
  const x = c.getContext('2d');
  x.scale(RES, RES); x.translate(w / 2, h - 16); // origin = where it touches the ground
  draw(x);
  // Smaller copies: far-away scenery is drawn from these, which is much faster.
  const small = [0.5, 0.25].map(k => {
    const m = document.createElement('canvas'); m.width = Math.ceil(c.width * k); m.height = Math.ceil(c.height * k);
    const q = m.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, m.width, m.height); return m;
  });
  return { img: c, small, w, h, ax: w / 2, ay: h - 16, sway };
}

function shadow(c, rx, ry, dx = 6) {
  c.fillStyle = 'rgba(52,70,50,.24)';
  c.beginPath(); c.ellipse(dx, 1, rx, ry, 0, 0, 7); c.fill();
}

function hatch(c, r, x, y, n, len, gap = 7, color = 'rgba(47,54,45,.55)') {
  for (let i = 0; i < n; i++) {
    const l = len * (0.6 + r() * 0.6);
    stroke(c, [[x + i * gap, y - i * 2], [x + i * gap - l * 0.45, y - i * 2 + l]], r, { w: 1.4, color });
  }
}

function pine(seed, pal) {
  const r = rng(seed), H = 215 + r() * 85, W = 66 + r() * 20, col = pick(r, pal.pine);
  return sheet(W * 2 + 50, H + 50, c => {
    shadow(c, W * 0.85, 13);
    shape(c, spline([[-9, -44], [-8, -12], [-14, 1], [0, 4], [14, 1], [8, -12], [9, -44]]), r, { fill: '#8d6b52' });
    const tiers = 4 + Math.floor(r() * 2);
    for (let i = 0; i < tiers; i++) {
      const f = i / tiers, hw = W * (1 - f * 0.74), by = -30 - f * (H - 62), top = by - (H / tiers) * 1.45;
      const teeth = 7 - Math.floor(i * 0.8), pts = [[(r() - 0.5) * 5, top]];
      pts.push([hw * 0.48, by - (by - top) * 0.42]);
      for (let k = 0; k <= teeth; k++) {
        const u = 1 - (2 * k) / teeth, sag = 9 * (1 - u * u);
        pts.push([hw * u + (r() - 0.5) * 3, by + sag + 5 + r() * 5]);
        if (k < teeth) pts.push([hw * (u - 1 / teeth), by + sag - 6]);
      }
      pts.push([-hw * 0.48, by - (by - top) * 0.42]);
      const line = spline(pts, true, 4);
      shape(c, line, r, { fill: col, w: 2.9 });
      inside(c, line, () => {
        c.fillStyle = 'rgba(30,50,52,.17)';
        trace(c, spline([[hw * 0.12, top], [hw * 0.3, by - 8], [hw * 0.1, by + 24], [hw * 1.3, by + 24], [hw * 1.1, top]])); c.fill();
        c.fillStyle = 'rgba(232,238,190,.2)';
        trace(c, spline([[-6, top + 8], [-hw * 0.4, by - 14], [-hw * 0.95, by + 4], [-hw * 1.1, by - 20]])); c.fill();
      });
      for (let k = 0; k < 4; k++) {
        const x = (r() * 1.2 - 0.65) * hw, y = by - 8 - r() * 13;
        stroke(c, [[x, y], [x + 3, y + 5], [x + 1, y + 10]], r, { w: 1.4, color: 'rgba(47,54,45,.6)' });
      }
    }
  }, 0.018);
}

function leafy(seed, pal, i) {
  const r = rng(seed), W = 70 + r() * 28, H = 62 + r() * 22, T = 62 + r() * 28;
  const col = pal.leaves[i % pal.leaves.length];
  return sheet(W * 2 + 64, T + H * 2 + 62, c => {
    const cy = -T - H * 0.78;
    shadow(c, W * 0.86, 15);
    shape(c, spline([[-10, cy + 24], [-9, -26], [-20, 0], [-5, 3], [9, 4], [20, 0], [10, -28], [13, cy + 24]]), r, { fill: '#9a775b' });
    stroke(c, [[-2, -T], [1, -T * 0.6], [-2, -14]], r, { w: 1.4 });
    stroke(c, [[6, -T * 0.7], [5, -T * 0.4]], r, { w: 1.2 });
    const line = scallop(r, 0, cy, W, H, 12);
    shape(c, line, r, { fill: col, w: 3.1 });
    inside(c, line, () => {
      c.fillStyle = 'rgba(48,66,60,.18)';
      trace(c, spline([[W * 1.4, -H * 3 - T], [W * 0.62, cy - H * 0.3], [W * 0.3, cy + H * 0.42], [-W, cy + H * 0.66], [-W, 20], [W * 1.4, 20]])); c.fill();
      c.fillStyle = 'rgba(255,250,214,.24)';
      trace(c, scallop(r, -W * 0.36, cy - H * 0.42, W * 0.46, H * 0.36, 8)); c.fill();
    });
    for (let k = 0; k < 15; k++) {
      const a = r() * 7, d = Math.sqrt(r()) * 0.78, x = Math.cos(a) * W * d, y = cy + Math.sin(a) * H * d, s = 5 + r() * 5;
      stroke(c, [[x - s, y], [x - s * 0.3, y + s * 0.65], [x + s * 0.7, y - 1]], r, { w: 1.6, color: 'rgba(47,54,45,.62)' });
    }
  }, 0.02);
}

function bush(seed, pal, i) {
  const r = rng(seed), W = 34 + r() * 20, H = 22 + r() * 10, berries = i % 2;
  return sheet(W * 2 + 44, H * 2 + 48, c => {
    shadow(c, W, 9);
    const line = scallop(r, 0, -H * 1.02, W, H, 9, 0.5);
    shape(c, line, r, { fill: pick(r, [pal.leaves[0], pal.leaves[3], pal.pine[1]]) });
    inside(c, line, () => {
      c.fillStyle = 'rgba(48,66,60,.18)'; c.fillRect(-W * 1.5, -H * 0.55, W * 3, H * 2);
    });
    for (let k = 0; k < 7; k++) {
      const x = (r() - 0.5) * W * 1.4, y = -H * (0.4 + r() * 1.05);
      if (berries) shape(c, spline(blob(r, x, y, 3.2, 3.2, 6)), r, { fill: '#c9665c', w: 1.4 });
      else stroke(c, [[x - 4, y], [x, y + 3], [x + 5, y - 1]], r, { w: 1.5 });
    }
  }, 0.02);
}

function rock(seed) {
  const r = rng(seed), W = 16 + r() * 28, H = W * (0.55 + r() * 0.3), col = pick(r, ['#b4b3a5', '#a6aba4', '#c0b7a4']);
  return sheet(W * 2 + 40, H * 1.7 + 40, c => {
    shadow(c, W * 1.08, 7);
    const line = spline([[-W, -2], [-W * 0.86, -H * 0.8], [-W * 0.25, -H * 1.35], [W * 0.5, -H * 1.15], [W * 0.95, -H * 0.45], [W * 0.92, 2], [0, 5]], true, 4);
    shape(c, line, r, { fill: col });
    inside(c, line, () => {
      c.fillStyle = 'rgba(50,60,62,.2)';
      trace(c, spline([[W * 0.3, -H * 1.5], [W * 0.2, -H * 0.6], [-W * 0.4, 8], [W * 1.4, 8], [W * 1.2, -H * 1.5]])); c.fill();
      c.fillStyle = '#93a878'; trace(c, spline(blob(r, -W * 0.45, -H * 1.18, W * 0.42, H * 0.28, 7, 0.25))); c.fill();
    });
    stroke(c, [[W * 0.24, -H * 1.1], [W * 0.17, -H * 0.62], [W * 0.38, -H * 0.3]], r, { w: 1.5 });
    if (W > 26) hatch(c, r, W * 0.45, -H * 0.42, 4, 10, 5);
  });
}

function mushroom(seed, i) {
  const r = rng(seed), col = ['#c9685a', '#d59a5f', '#b98a9b', '#d8c39a'][i % 4];
  return sheet(66, 58, c => {
    shadow(c, 17, 5, 3);
    const one = (x, s) => {
      shape(c, spline([[x - 4 * s, -15 * s], [x - 5 * s, 0], [x, 2], [x + 5 * s, 0], [x + 4 * s, -15 * s]], true, 2), r, { fill: '#eee5cd', w: 1.8 });
      shape(c, spline([[x - 13 * s, -14 * s], [x - 9 * s, -25 * s], [x, -29 * s], [x + 9 * s, -25 * s], [x + 13 * s, -14 * s], [x, -11 * s]], true, 2), r, { fill: col, w: 2.1 });
      c.fillStyle = '#f7efda';
      for (const [dx, dy, q] of [[-5, -21, 2.2], [3, -24, 1.7], [6, -17, 1.8]]) { c.beginPath(); c.ellipse(x + dx * s, dy * s, q * s, q * s * 0.75, 0, 0, 7); c.fill(); }
    };
    one(-4, 1); one(13, 0.62);
  });
}

function fern(seed, pal) {
  const r = rng(seed);
  return sheet(84, 64, c => {
    shadow(c, 20, 5, 2);
    for (let k = 0; k < 6; k++) {
      const a = -2.75 + k * 0.47 + r() * 0.12, L = 30 + r() * 10, tip = [Math.cos(a) * L, Math.sin(a) * L * 0.95 + 4], m = [tip[0] * 0.45, tip[1] * 0.72 - 4];
      const w = 5;
      shape(c, spline([[0, 0], [m[0] - w, m[1] + 2], tip, [m[0] + w, m[1] + 3]], true, 3), r, { fill: pal.leaves[3], w: 1.7 });
      stroke(c, [[0, -1], m, [tip[0] * 0.8, tip[1] * 0.82]], r, { w: 1 });
    }
  }, 0.04);
}

function tuft(seed, pal, i) {
  const r = rng(seed);
  return sheet(44, 44, c => {
    const n = 3 + (i % 3);
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * 5, lean = (k - (n - 1) / 2) * 4 + (r() - 0.5) * 4, h = 10 + r() * 11;
      stroke(c, [[x, 0], [x + lean * 0.3, -h * 0.6], [x + lean, -h]], r, { w: 2.1, color: i % 2 ? '#7d9669' : '#6b8460' });
    }
  }, 0.07);
}

// Tiny wild blossoms. Kept small so visitors' flowers stay the stars.
function speck(seed, i) {
  const r = rng(seed), col = ['#f5efda', '#e6bd66', '#d59595', '#aaa5cd'][i % 4];
  return sheet(60, 42, c => {
    for (let k = 0; k < 4; k++) {
      const x = (r() - 0.5) * 32, y = -r() * 9, h = 7 + r() * 6;
      stroke(c, [[x, y], [x + 1, y - h]], r, { w: 1.4, color: '#647b59' });
      for (let p = 0; p < 5; p++) {
        c.fillStyle = col; c.beginPath(); c.arc(x + 1 + Math.cos(p * 1.257) * 2.7, y - h + Math.sin(p * 1.257) * 2.5, 2, 0, 7); c.fill();
      }
      c.fillStyle = '#8b6b45'; c.beginPath(); c.arc(x + 1, y - h, 1.3, 0, 7); c.fill();
    }
  }, 0.05);
}

function pebbles(seed) {
  const r = rng(seed);
  return sheet(60, 36, c => {
    for (let k = 0; k < 3; k++) shape(c, spline(blob(r, (k - 1) * 13 + r() * 4, -r() * 8, 4 + r() * 4, 3 + r() * 2.5, 7), true, 2), r, { fill: '#c2bda9', w: 1.5 });
  });
}

function stump(seed) {
  const r = rng(seed);
  return sheet(90, 72, c => {
    shadow(c, 32, 9);
    shape(c, spline([[-20, -30], [-21, -8], [-31, 1], [-8, 3], [10, 5], [31, 0], [21, -9], [21, -30]]), r, { fill: '#94725a' });
    shape(c, spline(blob(r, 0, -31, 22, 9, 10, 0.04)), r, { fill: '#d8bb8d' });
    pen2(c, r, 0, -31, 13, 5); pen2(c, r, 1, -31, 6, 2.2);
    hatch(c, r, 4, -18, 3, 13, 6);
    shape(c, scallop(r, -22, -5, 9, 5, 6), r, { fill: '#92a873', w: 1.7 });
  });
}
const pen2 = (c, r, x, y, a, b) => { c.strokeStyle = 'rgba(80,58,40,.7)'; c.lineWidth = 1.3; c.beginPath(); c.ellipse(x, y, a, b, r() * 0.2, 0, 6.1); c.stroke(); };

function log(seed) {
  const r = rng(seed);
  return sheet(150, 74, c => {
    shadow(c, 58, 10);
    shape(c, spline([[-50, -28], [0, -32], [48, -26], [52, -12], [46, 1], [0, 3], [-50, 1]]), r, { fill: '#94725a' });
    shape(c, spline(blob(r, -50, -13, 10, 15, 9, 0.05)), r, { fill: '#d8bb8d' });
    pen2(c, r, -50, -13, 5, 8);
    for (let k = 0; k < 4; k++) stroke(c, [[-28 + k * 17, -22 + r() * 13], [-10 + k * 15, -22 + r() * 14]], r, { w: 1.4 });
    shape(c, scallop(r, 14, -29, 21, 6, 8), r, { fill: '#92a873', w: 1.9 });
  });
}

function reed(seed) {
  const r = rng(seed);
  return sheet(64, 90, c => {
    for (let k = 0; k < 6; k++) {
      const x = (k - 2.5) * 5, l = (k - 2.5) * 4 + (r() - 0.5) * 6, h = 34 + r() * 24;
      stroke(c, [[x, 0], [x + l * 0.4, -h * 0.6], [x + l, -h]], r, { w: 2.5, color: '#65805f' });
      if (k % 2) shape(c, spline([[x + l - 2.5, -h - 7], [x + l, -h - 10], [x + l + 2.5, -h - 7], [x + l + 2, -h + 6], [x + l - 2, -h + 6]], true, 2), r, { fill: '#8b6347', w: 1.4 });
    }
  }, 0.05);
}

function sign(seed) {
  const r = rng(seed);
  return sheet(190, 148, c => {
    shadow(c, 38, 8);
    shape(c, spline([[-7, -76], [-6, 0], [0, 3], [7, 0], [6, -76]]), r, { fill: '#8d6b52' });
    const board = spline([[-70, -112], [0, -117], [66, -111], [82, -88], [66, -64], [0, -61], [-70, -66], [-74, -88]], true, 5);
    shape(c, board, r, { fill: '#c49c6e', w: 3 });
    stroke(c, [[-62, -101], [-20, -104], [10, -101]], r, { w: 1.1, color: 'rgba(80,58,40,.55)' });
    stroke(c, [[-10, -70], [30, -72], [60, -69]], r, { w: 1.1, color: 'rgba(80,58,40,.55)' });
    c.fillStyle = INK; c.font = '700 22px Kalam, cursive'; c.textAlign = 'center'; c.fillText('the garden', 0, -80);
    shape(c, scallop(r, -8, -2, 14, 6, 7), r, { fill: '#92a873', w: 1.8 });
  });
}

export function makeSprites(season) {
  const pal = SEASONS[season] || SEASONS.spring;
  const many = (n, base, f) => Array.from({ length: n }, (_, i) => f(base + i * 17, pal, i));
  return {
    pal,
    pine: many(5, 100, pine), leafy: many(8, 300, leafy), bush: many(6, 500, bush),
    rock: many(6, 700, rock), mushroom: many(4, 900, (s, p, i) => mushroom(s, i)), fern: many(3, 1100, fern),
    tuft: many(6, 1300, tuft), speck: many(4, 1500, (s, p, i) => speck(s, i)), pebbles: many(3, 1700, pebbles),
    stump: many(2, 1900, stump), log: many(2, 2100, log), reed: many(3, 2300, reed), sign: many(1, 2500, sign),
  };
}
