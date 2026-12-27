// Toolbar pictures, drawn with the same pen as the scenery. 64 x 64 units.
import { rng, spline, blob, scallop, shape, stroke } from './ink.js';

function bloom(c, r, x, y, s, col) {
  for (let i = 0; i < 5; i++) { const a = i * 1.257 - 1.57; shape(c, spline(blob(r, x + Math.cos(a) * s, y + Math.sin(a) * s, s * 0.72, s * 0.72, 7, 0.06), true, 2), r, { fill: col, w: 1.9, gaps: 0 }); }
  shape(c, spline(blob(r, x, y, s * 0.55, s * 0.55, 7), true, 2), r, { fill: '#e6bd66', w: 1.7, gaps: 0 });
}
const leaf = (c, r, x, y, d) => shape(c, spline([[x, y], [x + d * 6, y - 9], [x + d * 15, y - 10], [x + d * 10, y - 1]], true, 2), r, { fill: '#7fa268', w: 1.9, gaps: 0 });

const art = {
  draw(c, r) {
    stroke(c, [[20, 58], [22, 44], [20, 32]], r, { w: 3, color: '#4f6f4c' }); leaf(c, r, 21, 50, -1);
    bloom(c, r, 20, 23, 9, '#dd8a92');
    shape(c, [[30, 53], [33, 43], [52, 14], [60, 19], [41, 49]], r, { fill: '#e6bd66', w: 2.3, gaps: 0 });
    shape(c, [[30, 53], [33, 43], [41, 49]], r, { fill: '#f1e3c8', w: 2, gaps: 0 });
    shape(c, [[49, 19], [53, 12], [61, 17], [57, 24]], r, { fill: '#c9685a', w: 2, gaps: 0 });
  },
  plant(c, r) {
    shape(c, spline([[6, 56], [14, 45], [32, 40], [50, 45], [58, 56], [32, 60]], true, 3), r, { fill: '#8d6b52', w: 2.4, gaps: 0 });
    stroke(c, [[32, 46], [31, 32], [33, 20]], r, { w: 3.2, color: '#4f6f4c' });
    shape(c, spline([[32, 27], [20, 25], [10, 11], [25, 12]], true, 2), r, { fill: '#8fae69', w: 2.2, gaps: 0 });
    shape(c, spline([[33, 21], [39, 8], [54, 5], [47, 19]], true, 2), r, { fill: '#7fa268', w: 2.2, gaps: 0 });
  },
  mine(c, r) {
    stroke(c, [[12, 36], [16, 10], [32, 4], [48, 10], [52, 36]], r, { w: 3.4, color: '#6d4f3a' });
    bloom(c, r, 21, 27, 6.5, '#dd8a92'); bloom(c, r, 43, 27, 6.5, '#aaa5cd'); bloom(c, r, 32, 21, 6.5, '#f5efda');
    shape(c, spline([[8, 35], [32, 38], [56, 35], [50, 57], [32, 60], [14, 57]], true, 3), r, { fill: '#c49c6e', w: 2.5, gaps: 0 });
    for (const y of [43, 50]) stroke(c, [[12, y], [32, y + 2], [52, y]], r, { w: 1.5 });
    for (const x of [22, 32, 42]) stroke(c, [[x, 39], [x, 57]], r, { w: 1.3 });
  },
  explore(c, r) {
    shape(c, [[5, 16], [22, 9], [41, 16], [59, 9], [59, 48], [41, 55], [22, 48], [5, 55]], r, { fill: '#eee5cd', w: 2.4, gaps: 0 });
    stroke(c, [[22, 10], [22, 47]], r, { w: 1.5 }); stroke(c, [[41, 17], [41, 54]], r, { w: 1.5 });
    shape(c, scallop(r, 13, 27, 6, 5, 6), r, { fill: '#7fa268', w: 1.6, gaps: 0 });
    c.setLineDash([]); for (const [x, y] of [[13, 42], [20, 39], [27, 41], [33, 37]]) { c.fillStyle = '#b5493d'; c.beginPath(); c.arc(x, y, 1.8, 0, 7); c.fill(); }
    stroke(c, [[43, 25], [52, 34]], r, { w: 3, color: '#b5493d' }); stroke(c, [[52, 25], [43, 34]], r, { w: 3, color: '#b5493d' });
  },
  gear(c, r) {
    const p = []; for (let i = 0; i < 32; i++) { const a = (i / 32) * 6.283, d = i % 4 < 2 ? 27 : 20; p.push([32 + Math.cos(a) * d, 32 + Math.sin(a) * d]); }
    shape(c, p, r, { fill: '#c49c6e', w: 3.4, gaps: 0 }); shape(c, spline(blob(r, 32, 32, 8, 8, 8, 0.04), true, 2), r, { fill: '#f1f4e2', w: 3.2, gaps: 0 });
  },
};
export function drawIcons() {
  document.querySelectorAll('[data-icon]').forEach((el, i) => { el.width = el.height = 160; const c = el.getContext('2d'); c.scale(2.5, 2.5); art[el.dataset.icon](c, rng(40 + i)); });
}
