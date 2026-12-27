import { WORLD } from './world.js';

// Position (world centre) and zoom, with easing, inertia and fly-to.
export class Camera {
  constructor() { this.x = 2150; this.y = 1620; this.z = 0.9; this.vx = this.vy = 0; this.w = this.h = 1; this.trip = null; }
  get minZ() { return Math.max(this.w / WORLD.w, this.h / WORLD.h, 0.24); }
  get maxZ() { return 2.6; }
  resize(w, h) { this.w = w; this.h = h; this.clamp(); }
  clamp() {
    this.z = Math.min(this.maxZ, Math.max(this.minZ, this.z));
    const hw = this.w / 2 / this.z, hh = this.h / 2 / this.z;
    this.x = Math.min(WORLD.w - hw, Math.max(hw, this.x));
    this.y = Math.min(WORLD.h - hh, Math.max(hh, this.y));
  }
  toWorld(sx, sy) { return { x: this.x + (sx - this.w / 2) / this.z, y: this.y + (sy - this.h / 2) / this.z }; }
  toScreen(x, y) { return { x: (x - this.x) * this.z + this.w / 2, y: (y - this.y) * this.z + this.h / 2 }; }
  stop() { this.trip = null; this.vx = this.vy = 0; }
  pan(dx, dy) { this.trip = null; this.x -= dx / this.z; this.y -= dy / this.z; this.clamp(); }
  fling(vx, vy) { this.vx = vx; this.vy = vy; }
  zoomAt(sx, sy, factor) {
    this.stop();
    const before = this.toWorld(sx, sy);
    this.z = Math.min(this.maxZ, Math.max(this.minZ, this.z * factor));
    const after = this.toWorld(sx, sy);
    this.x += before.x - after.x; this.y += before.y - after.y;
    this.clamp();
  }
  flyTo(x, y, z = this.z, ms = 1100) {
    this.stop();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) ms = 1;
    this.trip = { x0: this.x, y0: this.y, z0: this.z, x, y, z: Math.max(this.minZ, z), t: 0, ms };
  }
  update(dt) {
    if (this.trip) {
      const p = this.trip; p.t = Math.min(1, p.t + dt / p.ms);
      const e = p.t < 0.5 ? 4 * p.t ** 3 : 1 - (-2 * p.t + 2) ** 3 / 2;
      this.x = p.x0 + (p.x - p.x0) * e; this.y = p.y0 + (p.y - p.y0) * e;
      this.z = p.z0 * (p.z / p.z0) ** e;
      if (p.t === 1) this.trip = null;
      this.clamp();
    } else if (Math.abs(this.vx) + Math.abs(this.vy) > 0.01) {
      this.x -= (this.vx * dt) / this.z; this.y -= (this.vy * dt) / this.z;
      const f = Math.exp(-dt / 210); this.vx *= f; this.vy *= f;
      this.clamp();
    }
  }
}
