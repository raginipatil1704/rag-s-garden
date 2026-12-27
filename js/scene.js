// Draws the world every frame and knows which flower is under a finger.
import { INK } from './ink.js';
import { WORLD, land, cannotPlant } from './world.js';
import { makeSprites, RES } from './sprites.js';

export const FLOWER = 160;     // longest side of a size-1 flower, in world units
const THUMB = 340;       // planted drawings are kept in memory at this size

export class Scene {
  constructor(canvas, camera) {
    this.cv = canvas; this.c = canvas.getContext('2d', { alpha: false }); this.cam = camera;
    this.flowers = []; this.byId = new Map(); this.ghost = null; this.bursts = [];
    this.labels = true; this.motion = true; this.hover = null; this.time = 0;
    this.imageUrl = () => '';
    this.setSeason('spring');
    this.flies = Array.from({ length: 16 }, (_, i) => {
      const x = 700 + Math.random() * 3400, y = 500 + Math.random() * 2200;
      return { x, y, tx: x, ty: y, rest: 0, p: Math.random() * 6, col: ['#e9b872', '#d98d8d', '#a9a3cf', '#f3ead0', '#87b1bd'][i % 5] };
    });
    this.drift = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), s: 3 + Math.random() * 4, p: Math.random() * 6 }));
    this.clouds = Array.from({ length: 5 }, (_, i) => ({ x: i * 1150, y: 300 + (i * 977) % 2500, r: 260 + (i % 3) * 90 }));
    const g = document.createElement('canvas'); g.width = g.height = 256;
    const q = g.getContext('2d');
    for (let i = 0; i < 2600; i++) {
      q.fillStyle = Math.random() < 0.5 ? 'rgba(60,72,48,.09)' : 'rgba(255,253,232,.13)';
      q.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2.4, 1 + Math.random() * 1.6);
    }
    this.grain = this.c.createPattern(g, 'repeat');
    this.resize();
  }

  setSeason(s) { this.sp = makeSprites(s); this.soil = null; }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.dpr = Math.min(devicePixelRatio || 1, w < 700 ? 2 : 1.75);
    this.cv.width = Math.round(w * this.dpr); this.cv.height = Math.round(h * this.dpr);
    this.cam.resize(w, h); this.soil = null;
  }

  addFlower(f, grow = false) {
    if (this.byId.has(f.id)) return false;
    const n = { ...f, born: grow ? this.time : -1e9, img: null, state: 0, wiggle: -1e9 };
    this.byId.set(f.id, n);
    let i = this.flowers.findIndex(o => o.y > n.y);
    this.flowers.splice(i < 0 ? this.flowers.length : i, 0, n);
    if (grow) this.burst(n.x, n.y);
    return true;
  }
  removeFlower(id) { this.byId.delete(id); this.flowers = this.flowers.filter(f => f.id !== id); }

  load(f) {
    f.state = 1;
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => {
      const k = Math.min(1, THUMB / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      f.img = c;
      if (f.born > 0) f.born = this.time; // start growing once there is something to see
    };
    im.onerror = () => { f.state = 2; setTimeout(() => { f.state = 0; }, 8000); };
    im.src = this.imageUrl(f);
  }

  dims(f) {
    const im = f.img; if (!im) return [40, FLOWER * f.size];
    const k = (FLOWER * f.size) / Math.max(im.width, im.height);
    return [im.width * k, im.height * k];
  }

  burst(x, y) {
    for (let i = 0; i < 20; i++) {
      const a = -Math.PI * (0.1 + Math.random() * 0.8), v = 0.06 + Math.random() * 0.13;
      this.bursts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, col: ['#8d6b52', '#7fa268', '#e6bd66', '#dba0a4'][i % 4], s: 2 + Math.random() * 4 });
    }
  }

  flowerAt(sx, sy) {
    const p = this.cam.toWorld(sx, sy), pad = 10 / this.cam.z;
    let best = null, score = 1e9;
    for (const f of this.flowers) {
      const [w, h] = this.dims(f), a = (-f.tilt * Math.PI) / 180;
      const dx = p.x - f.x, dy = p.y - f.y, lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) > w * 0.46 + pad || ly > pad || ly < -h - pad) continue;
      const d = Math.abs(lx) + Math.abs(ly + h * 0.6) * 0.5;
      if (d < score) { score = d; best = f; }
    }
    return best;
  }
  onGhost(sx, sy) {
    const g = this.ghost; if (!g) return false;
    const p = this.cam.toWorld(sx, sy), [w, h] = this.dims(g), pad = 16 / this.cam.z;
    return Math.abs(p.x - g.x) < Math.max(w / 2, 24) + pad && p.y < g.y + pad * 1.5 && p.y > g.y - h - pad;
  }

  sprite(it, sway, c = this.c, z = this.cam.z) {
    const list = this.sp[it.kind], s = list[it.v % list.length], k = it.s;
    const sh = sway && s.sway ? s.sway * (Math.sin(this.time / 1300 + it.ph + it.x * 0.003) + 0.4 * Math.sin(this.time / 610 + it.ph)) : 0;
    c.save();
    c.transform(it.flip ? -k : k, 0, sh * k, k, it.x, it.y);
    const need = (k * z * this.dpr) / RES;
    c.drawImage(need < 0.27 ? s.small[1] : need < 0.55 ? s.small[0] : s.img, -s.ax, -s.ay, s.w, s.h);
    c.restore();
  }

  flower(f, alpha = 1) {
    const c = this.c, [w, h] = this.dims(f), age = (this.time - f.born) / 900;
    let g = 1;
    if (age < 1) { const t = Math.max(0, age); g = 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2; }
    const wig = Math.max(0, 1 - (this.time - f.wiggle) / 1100);
    const sway = (this.motion ? 0.035 * Math.sin(this.time / 1050 + f.x * 0.01) : 0) + wig * 0.17 * Math.sin((this.time - f.wiggle) / 75);
    c.save(); c.translate(f.x, f.y);
    c.fillStyle = 'rgba(52,70,50,.26)'; c.beginPath(); c.ellipse(4, 1, 15 + 9 * f.size, 5 + 2 * f.size, 0, 0, 7); c.fill();
    c.globalAlpha = alpha;
    c.save(); c.rotate((f.tilt * Math.PI) / 180); c.transform(f.flipped ? -g : g, 0, sway * g, g, 0, 0);
    if (f.img) c.drawImage(f.img, -w / 2, -h, w, h);
    else { c.strokeStyle = '#7d9669'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -16); c.stroke(); }
    c.restore();
    // a little soil and grass in front of the stem, so it sits in the ground
    c.globalAlpha = 1; c.lineCap = 'round';
    c.fillStyle = '#91725a'; c.strokeStyle = INK; c.lineWidth = 1.3;
    c.beginPath(); c.ellipse(0, 2, 10, 3.6, 0, 0, 7); c.fill(); c.stroke();
    c.strokeStyle = '#6b8460'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-9, 4); c.lineTo(-13, -6); c.moveTo(-6, 5); c.lineTo(-6, -4); c.moveTo(8, 4); c.lineTo(12, -7); c.stroke();
    c.restore();
  }

  butterfly(b, dt) {
    if (this.motion) {
      const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy);
      if (b.rest > 0) b.rest -= dt;
      else if (d < 8) {
        const local = this.flowers.length && Math.random() < 0.5 ? this.flowers[Math.floor(Math.random() * this.flowers.length)] : null;
        if (local && Math.hypot(local.x - b.x, local.y - b.y) < 900) { b.tx = local.x; b.ty = local.y - this.dims(local)[1] * 0.8; }
        else { b.tx = Math.min(WORLD.w - 100, Math.max(100, b.x + (Math.random() - 0.5) * 600)); b.ty = Math.min(WORLD.h - 100, Math.max(100, b.y + (Math.random() - 0.5) * 420)); }
        b.rest = Math.random() < 0.5 ? 1500 : 0;
      } else { const v = 0.055 * dt; b.x += (dx / d) * v; b.y += (dy / d) * v + Math.sin(this.time / 170 + b.p) * 0.5; }
    }
    const c = this.c, flap = 0.25 + 0.75 * Math.abs(Math.sin(this.time / (b.rest > 0 ? 420 : 95) + b.p));
    c.save(); c.translate(b.x, b.y); c.rotate(0.25); c.strokeStyle = INK; c.lineWidth = 1.5; c.fillStyle = b.col;
    for (const s of [-1, 1]) {
      c.save(); c.scale(s * flap, 1);
      c.beginPath(); c.moveTo(0, 1); c.bezierCurveTo(5, -14, 17, -11, 13, -1); c.bezierCurveTo(17, 8, 6, 12, 0, 2); c.fill(); c.stroke();
      c.restore();
    }
    c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, -5); c.lineTo(0, 6); c.stroke(); c.restore();
  }

  water() {
    const c = this.c, t = this.motion ? this.time / 1000 : 0;
    c.fillStyle = '#9cbcb6'; c.fill(land.pond);
    c.save(); c.clip(land.pond);
    c.strokeStyle = 'rgba(66,98,96,.33)'; c.lineWidth = 34; c.stroke(land.pond);
    c.strokeStyle = 'rgba(240,248,236,.7)'; c.lineWidth = 2.4; c.lineCap = 'round';
    for (let i = 0; i < 17; i++) {
      const x = 3070 + ((i * 173) % 590) + Math.sin(t * 0.5 + i) * 9, y = 960 + ((i * 97) % 380), l = 16 + (i % 4) * 9;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - 5, x + l, y); c.quadraticCurveTo(x + l * 1.4, y + 4, x + l * 1.8, y); c.stroke();
    }
    c.restore();
    c.strokeStyle = INK; c.lineWidth = 3; c.stroke(land.pond);
    for (const p of land.pads) {
      c.save(); c.translate(p.x, p.y + Math.sin(t + p.a) * 1.6); c.scale(1, 0.55); c.rotate(p.a);
      c.fillStyle = '#7f9f73'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, p.s, 0.35, 6.1); c.closePath(); c.fill(); c.stroke(); c.restore();
      if (p.bloom) { c.fillStyle = '#efc9cb'; c.lineWidth = 1.5; for (const a of [-0.8, 0.8, 0]) { c.beginPath(); c.ellipse(p.x + a * 6, p.y - 5 - (a ? 0 : 2), 4, 8, a * 0.8, 0, 7); c.fill(); c.stroke(); } }
    }
  }

  label(f, big) {
    if (!f.name && !(big && f.message)) return;
    const c = this.c, h = this.dims(f)[1], p = this.cam.toScreen(f.x, f.y - h - 8);
    const lines = [];
    if (f.name) lines.push([f.name, 700, 16]);
    if (big && f.message) lines.push([f.message.length > 30 ? f.message.slice(0, 29).trimEnd() + '…' : f.message, 400, 15]);
    c.textAlign = 'center'; c.lineJoin = 'round';
    lines.reverse().forEach(([t, wt, s], i) => {
      c.font = `${wt} ${s}px Kalam, "Nirmala UI", cursive`;
      c.strokeStyle = 'rgba(243,246,226,.88)'; c.lineWidth = 4.5; c.strokeText(t, p.x, p.y - i * 19);
      c.fillStyle = INK; c.fillText(t, p.x, p.y - i * 19);
    });
  }

  // Grass, paths and tufts never move, so they are painted once a little larger than
  // the screen and reused until the camera leaves that area or settles at a new zoom.
  groundLayer(x0, y0, x1, y1) {
    const z = this.cam.z, still = z === this.lastZ, L = this.soil;
    this.lastZ = z;
    const covers = L && L.x0 <= x0 + 0.5 && L.y0 <= y0 + 0.5 && L.x1 >= x1 - 0.5 && L.y1 >= y1 - 0.5;
    if (!covers || (L.z !== z && (still || z / L.z > 1.6))) this.paintGround(x0, y0, x1, y1, z);
    const s = this.soil;
    this.c.drawImage(s.cv, s.x0, s.y0, s.cv.width / s.k, s.cv.height / s.k);
  }
  paintGround(x0, y0, x1, y1, z) {
    const mx = (x1 - x0) * 0.22, my = (y1 - y0) * 0.22, pal = this.sp.pal, k = z * this.dpr;
    x0 = Math.max(0, x0 - mx); y0 = Math.max(0, y0 - my); x1 = Math.min(WORLD.w, x1 + mx); y1 = Math.min(WORLD.h, y1 + my);
    const cv = this.soil?.cv || document.createElement('canvas'), c = cv.getContext('2d', { alpha: false });
    cv.width = Math.ceil((x1 - x0) * k); cv.height = Math.ceil((y1 - y0) * k);
    c.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
    c.fillStyle = pal.grass; c.fillRect(x0, y0, x1 - x0 + 2, y1 - y0 + 2);
    c.globalAlpha = 0.5;
    for (const p of land.patches) if (p.x + p.rad > x0 && p.x - p.rad < x1 && p.y + p.rad > y0 && p.y - p.rad < y1) { c.fillStyle = pal[p.tone]; c.fill(p.path); }
    c.globalAlpha = 1;
    c.fillStyle = '#d5c6a0'; for (const r of land.roads) c.fill(r.fill);
    c.strokeStyle = 'rgba(94,78,56,.72)'; c.lineWidth = 2.4; c.lineCap = 'round';
    for (const r of land.roads) for (const e of r.edges) c.stroke(e);
    c.fillStyle = this.grain; c.fillRect(x0, y0, x1 - x0 + 2, y1 - y0 + 2);
    for (const i of land.ground) if (i.x > x0 - 40 && i.x < x1 + 40 && i.y > y0 - 20 && i.y < y1 + 40) this.sprite(i, false, c, z);
    this.soil = { cv, x0, y0, x1, y1, z, k };
  }

  frame(dt) {
    this.time += dt;
    const { c, cam, dpr } = this, z = cam.z, pal = this.sp.pal;
    const x0 = cam.x - cam.w / 2 / z, x1 = cam.x + cam.w / 2 / z, y0 = cam.y - cam.h / 2 / z, y1 = cam.y + cam.h / 2 / z;
    const seen = (o, mx, my) => o.x > x0 - mx && o.x < x1 + mx && o.y > y0 - 20 && o.y < y1 + my;
    c.setTransform(dpr * z, 0, 0, dpr * z, -x0 * dpr * z, -y0 * dpr * z);
    this.groundLayer(x0, y0, x1, y1);
    if (3780 > x0 && 2930 < x1 && 1420 > y0 && 840 < y1) this.water();

    // everything that stands up, back to front
    const fs = this.flowers, vis = []; let k = 0;
    const put = f => { if (!seen(f, 260, 300)) return; if (!f.state) this.load(f); this.flower(f); vis.push(f); };
    for (const i of land.items) {
      while (k < fs.length && fs[k].y <= i.y) put(fs[k++]);
      if (seen(i, 160, 420)) this.sprite(i, this.motion);
    }
    while (k < fs.length) put(fs[k++]);

    c.fillStyle = 'rgba(58,82,66,.075)';
    for (const q of this.clouds) {
      if (this.motion) q.x = q.x > WORLD.w + 700 ? -700 : q.x + dt * 0.014;
      c.beginPath(); c.ellipse(q.x, q.y, q.r * 1.5, q.r * 0.5, 0, 0, 7); c.ellipse(q.x + q.r, q.y - 70, q.r, q.r * 0.45, 0, 0, 7); c.fill();
    }
    for (const b of this.flies) this.butterfly(b, dt);

    this.bursts = this.bursts.filter(b => (b.t += dt) < 1100);
    for (const b of this.bursts) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 0.00032 * dt;
      c.globalAlpha = 1 - b.t / 1100; c.fillStyle = b.col; c.beginPath(); c.ellipse(b.x, b.y, b.s, b.s * 0.6, b.t / 150, 0, 7); c.fill();
    }
    c.globalAlpha = 1;

    if (this.ghost) {
      const g = this.ghost, why = g.problem = cannotPlant(g.x, g.y, fs), col = why ? '#b5493d' : '#3f6248';
      c.strokeStyle = col; c.lineWidth = 3 / Math.max(z, 0.7); c.setLineDash([9, 7]); c.lineDashOffset = -this.time / 60;
      c.beginPath(); c.ellipse(g.x, g.y, 38, 17, 0, 0, 7); c.stroke(); c.setLineDash([]);
      if (!g.hidden) this.flower(g, why ? 0.5 : 0.95);
    }

    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.labels && z > 0.62) for (const f of vis) if (f !== this.selected) this.label(f, z > 1.05 || f === this.hover);
    if (this.motion) {
      this.drift.forEach((d, i) => {
        d.y += dt * 0.000022 * (0.7 + d.s / 6); d.x += dt * 0.000012; if (d.y > 1.03) { d.y = -0.03; d.x = Math.random(); } if (d.x > 1.03) d.x = -0.03;
        c.save(); c.translate(d.x * cam.w + Math.sin(this.time / 1400 + d.p) * 22, d.y * cam.h); c.rotate(this.time / 1700 + d.p);
        c.fillStyle = pal.drift[i % pal.drift.length]; c.globalAlpha = 0.8; c.beginPath(); c.ellipse(0, 0, d.s, d.s * 0.55, 0, 0, 7); c.fill(); c.restore();
      });
    }
  }
}
