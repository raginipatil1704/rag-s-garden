// The drawing canvas: freehand strokes, eraser, undo/redo, transparent PNG export.
export class Studio {
  constructor(canvas, onChange) {
    this.cv = canvas; this.S = canvas.width; this.onChange = onChange;
    this.c = canvas.getContext('2d', { willReadFrequently: true });
    this.color = '#d9707c'; this.size = 16; this.erasing = false;
    this.done = []; this.undone = []; this.live = null; this.pid = null;
    canvas.addEventListener('pointerdown', e => this.down(e));
    canvas.addEventListener('pointermove', e => this.move(e));
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, e => this.up(e));
  }
  point(e) {
    const b = this.cv.getBoundingClientRect();
    const pressure = e.pointerType === 'pen' && e.pressure ? 0.35 + e.pressure * 1.1 : 1;
    return [((e.clientX - b.left) / b.width) * this.S, ((e.clientY - b.top) / b.height) * this.S, pressure];
  }
  down(e) {
    if (this.pid !== null || e.button > 0) return;
    e.preventDefault(); this.pid = e.pointerId;
    try { this.cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    this.live = { color: this.color, size: this.size, erase: this.erasing, pts: [this.point(e)] };
    this.segment(this.live, 0);
  }
  move(e) {
    if (e.pointerId !== this.pid) return;
    e.preventDefault();
    const more = e.getCoalescedEvents?.() || [];
    for (const m of more.length ? more : [e]) {
      const p = this.point(m), q = this.live.pts.at(-1);
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 2) continue;
      this.live.pts.push(p); this.segment(this.live, this.live.pts.length - 1);
    }
  }
  up(e) {
    if (e.pointerId !== this.pid) return;
    this.pid = null; this.done.push(this.live); this.undone = []; this.live = null; this.onChange();
  }
  // Draws only the newest piece of a stroke; replaying every piece gives the same result.
  segment(s, i) {
    const c = this.c, p = s.pts[i];
    c.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
    c.strokeStyle = c.fillStyle = s.color; c.lineCap = c.lineJoin = 'round';
    if (i === 0) { c.beginPath(); c.arc(p[0], p[1], (s.size * p[2]) / 2, 0, 7); c.fill(); }
    else {
      const a = s.pts[i - 1], z = s.pts[i - 2] || a, mid = (u, v) => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2];
      const m0 = i === 1 ? a : mid(z, a), m1 = mid(a, p);
      c.lineWidth = s.size * p[2];
      c.beginPath(); c.moveTo(m0[0], m0[1]); c.quadraticCurveTo(a[0], a[1], m1[0], m1[1]); c.lineTo(p[0], p[1]); c.stroke();
    }
    c.globalCompositeOperation = 'source-over';
  }
  replay() {
    this.c.clearRect(0, 0, this.S, this.S);
    const from = this.done.findLastIndex(s => s.clear);
    this.done.slice(from + 1).forEach(s => s.pts.forEach((_, i) => this.segment(s, i)));
    this.onChange();
  }
  undo() { if (this.done.length && !this.live) { this.undone.push(this.done.pop()); this.replay(); } }
  redo() { if (this.undone.length && !this.live) { this.done.push(this.undone.pop()); this.replay(); } }
  clear() { if (!this.empty && !this.live) { this.done.push({ clear: true }); this.undone = []; this.replay(); } }
  reset() { this.done = []; this.undone = []; this.replay(); }
  get empty() { return !this.done.length || !!this.done.at(-1).clear; }

  // Trimmed transparent canvas, padded so the stem's foot is at bottom centre. Null if nothing is visible.
  export(max = 560) {
    const S = this.S, d = this.c.getImageData(0, 0, S, S).data;
    let l = S, r = -1, t = S, b = -1;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (d[(y * S + x) * 4 + 3] > 12) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
    if (r < 0) return null;
    let sum = 0, n = 0;
    for (let y = Math.max(t, b - Math.max(5, (b - t) * 0.05)) | 0; y <= b; y++) for (let x = l; x <= r; x++) if (d[(y * S + x) * 4 + 3] > 12) { sum += x; n++; }
    const foot = sum / n, half = Math.ceil(Math.max(foot - l, r - foot)) + 3, h = b - t + 4;
    const k = Math.min(1, max / Math.max(half * 2, h)), o = document.createElement('canvas');
    o.width = Math.max(1, Math.round(half * 2 * k)); o.height = Math.max(1, Math.round(h * k));
    const q = o.getContext('2d'); q.imageSmoothingQuality = 'high'; q.scale(k, k);
    q.drawImage(this.cv, -(foot - half), -(t - 3));
    return o;
  }
}
