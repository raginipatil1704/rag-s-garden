import { Camera } from './camera.js';
import { Scene, FLOWER } from './scene.js';
import { Studio } from './studio.js';
import { openStore, newId } from './store.js';
import { land, findSpot } from './world.js';
import { drawIcons } from './icons.js';

const $ = id => document.getElementById(id);
const memory = { // only preferences and "which flowers are mine"; the garden itself lives in the store
  get(k, d) { try { return JSON.parse(localStorage.getItem('garden:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('garden:' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};

// Kalam is used on the wooden sign, so wait briefly for it.
await Promise.race([Promise.all(['700 22px Kalam', '400 16px Kalam'].map(f => document.fonts.load(f))).catch(() => {}), new Promise(r => setTimeout(r, 1800))]);

const world = $('world'), cam = new Camera(), scene = new Scene(world, cam);
cam.z = innerWidth < 700 ? 0.72 : 0.95; cam.clamp();
drawIcons();

let toastTimer;
function toast(text, ms = 3200) {
  $('toast').textContent = text; $('toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), ms);
}

/* ---------- shared garden ---------- */
let store = null, people = 1, online = false, ready = false;
const count = () => {
  const n = scene.flowers.length;
  $('count').textContent = !ready ? 'The shared garden is out of reach' : !online ? 'Reconnecting…' :
    `${n ? `${n} flower${n > 1 ? 's' : ''}` : 'No flowers yet'}${people > 1 ? `, ${people} visitors here now` : ''}`;
};
async function sync() {
  try {
    const all = await store.load(), alive = new Set(all.map(f => f.id));
    const known = [...scene.byId.keys()];
    all.forEach(f => scene.addFlower(f, ready));
    if (ready) known.forEach(id => { if (!alive.has(id)) scene.removeFlower(id); });
    ready = true;
  } catch (e) {
    console.error('Could not load the garden:', e);
    if (!ready) { toast('Could not reach the shared garden. Trying again…', 5000); setTimeout(sync, 6000); }
  }
  count();
}
(async function connect() {
  try {
    store = await openStore();
    scene.imageUrl = store.imageUrl;
    store.listen({
      flower(f) {
        if (scene.addFlower(f, true)) { count(); if (!mine().includes(f.id)) toast(`${f.name || 'Someone'} just planted a flower`); }
      },
      gone(id) { if (scene.selected?.id === id) closeCard(); scene.removeFlower(id); count(); },
      people(n) { people = Math.max(1, n); count(); },
      status(ok) { const back = ok && !online; online = ok; count(); if (back) sync(); }, // catch up on anything missed
    });
    sync();
  } catch (e) { console.error(e); count(); setTimeout(connect, 8000); }
})();
const mine = () => memory.get('mine', []);

/* ---------- panels ---------- */
let mode = 'wander', draft = null; // draft: { canvas, blob } of a finished drawing
const panels = ['settings', 'mine'];
function closePanels() { panels.forEach(p => { $(p).hidden = true; }); $('gear').setAttribute('aria-expanded', 'false'); }
function setMode(m) {
  mode = m; closePanels(); closeCard();
  $('studio').hidden = m !== 'draw'; $('placing').hidden = m !== 'place';
  document.body.classList.toggle('busy', m !== 'wander');
  if (m !== 'place') scene.ghost = null;
  $('pocket').hidden = studio.empty;
}

/* ---------- studio ---------- */
const COLORS = ['#2f362d', '#ffffff', '#c9443f', '#d9707c', '#f0b3ba', '#e58a3c', '#f0c548', '#8f5f3e', '#3f6e47', '#7fa84f', '#4d9aa3', '#4c69a8', '#7f62b5', '#c06aa8', '#8c948a'];
const refresh = () => {
  const e = studio.empty;
  $('undo').disabled = !studio.done.length; $('redo').disabled = !studio.undone.length;
  $('clear').disabled = $('toGarden').disabled = e; $('hint').hidden = !e;
  draft = e ? null : studio.export();
  if (!draft) $('toGarden').disabled = true;
  const c = $('preview').getContext('2d'); c.clearRect(0, 0, 180, 180);
  const s = scene.sp;
  c.fillStyle = s.pal.grass; c.fillRect(0, 0, 180, 180); c.fillStyle = s.pal.dark; c.beginPath(); c.ellipse(90, 152, 74, 20, 0, 0, 7); c.fill();
  c.drawImage(s.tuft[1].img, 14, 88, 62, 62); c.drawImage(s.tuft[2].img, 112, 92, 62, 62);
  if (draft) { const k = 124 / Math.max(draft.width, draft.height); c.drawImage(draft, 90 - (draft.width * k) / 2, 154 - draft.height * k, draft.width * k, draft.height * k); }
};
const studio = new Studio($('pad'), () => refresh());
const setTool = erase => { studio.erasing = erase; $('brush').setAttribute('aria-pressed', !erase); $('eraser').setAttribute('aria-pressed', erase); };
const setColor = (col, el) => {
  studio.color = col; setTool(false); $('dot').style.background = col === '#ffffff' ? '#bfc7b8' : col;
  [...$('colors').children].forEach(b => b.setAttribute('aria-pressed', b === el));
};
const NAMES = ['Ink', 'White', 'Red', 'Rose', 'Pink', 'Orange', 'Yellow', 'Brown', 'Dark green', 'Green', 'Teal', 'Blue', 'Purple', 'Magenta', 'Grey'];
COLORS.forEach((col, i) => {
  const b = document.createElement('button'); b.style.background = col; b.ariaLabel = b.title = NAMES[i];
  b.onclick = () => setColor(col, b); $('colors').append(b);
});
setColor(COLORS[3], $('colors').children[3]);
$('custom').oninput = e => setColor(e.target.value, null);
$('custom').onclick = e => setColor(e.target.value, null);
$('size').oninput = e => { studio.size = +e.target.value; const d = Math.max(4, studio.size * 0.45); $('dot').style.width = $('dot').style.height = d + 'px'; };
$('size').oninput({ target: $('size') });
$('brush').onclick = () => setTool(false); $('eraser').onclick = () => setTool(true);
$('undo').onclick = () => studio.undo(); $('redo').onclick = () => studio.redo(); $('clear').onclick = () => studio.clear();
$('name').value = memory.get('name', '');
$('tDraw').onclick = $('back').onclick = () => { if (planting) return; setMode('draw'); refresh(); };
$('studioClose').onclick = () => setMode('wander');
$('toGarden').onclick = () => startPlacing();
$('tPlant').onclick = () => {
  if (studio.empty) { setMode('draw'); refresh(); toast('Draw a flower first, then plant it'); } else { refresh(); startPlacing(); }
};

/* ---------- choosing a spot ---------- */
let planting = false;
function startPlacing() {
  if (!draft) return toast('There is nothing on the paper yet');
  const pad = $('pad').getBoundingClientRect(), fromStudio = mode === 'draw';
  const start = fromStudio ? { x: pad.left + pad.width / 2, y: pad.top + pad.height * 0.9, h: pad.height * 0.8 } : null;
  memory.set('name', $('name').value.trim());
  setMode('place');
  const z = Math.max(0.95, Math.min(1.5, cam.z)), spot = findSpot(cam.x, cam.y + 40, scene.flowers);
  scene.ghost = { ...spot, img: draft, size: +$('fsize').value, tilt: +$('ftilt').value, flipped: false, born: -1e9, wiggle: -1e9, hidden: !!start };
  // keep the spot above the placing panel
  cam.flyTo(spot.x, spot.y + 45 / z, z, 800);
  world.focus({ preventScroll: true });
  if (start) flyIn(start, scene.ghost);
}
// The drawing leaves the paper and arcs into the garden.
function flyIn(from, ghost) {
  const c = document.createElement('canvas'); c.width = draft.width; c.height = draft.height; c.getContext('2d').drawImage(draft, 0, 0);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now(), ms = calm ? 1 : 950;
  Object.assign(c.style, { position: 'fixed', left: 0, top: 0, zIndex: 6, pointerEvents: 'none', transformOrigin: '0 0' });
  document.body.append(c);
  (function step(now) {
    const t = Math.min(1, Math.max(0, (now - t0) / ms)), e = 1 - (1 - t) ** 2.4, to = cam.toScreen(ghost.x, ghost.y);
    const side = Math.max(c.width, c.height), k0 = from.h / side, k1 = (FLOWER * ghost.size * cam.z) / side, k = k0 + (k1 - k0) * e;
    const x = from.x + (to.x - from.x) * e, y = from.y + (to.y - from.y) * e - Math.sin(Math.PI * e) * innerHeight * 0.2;
    c.style.transform = `translate(${x - (c.width * k) / 2}px, ${y - c.height * k}px) scale(${k})`;
    if (t < 1 && scene.ghost === ghost) requestAnimationFrame(step); else { c.remove(); ghost.hidden = false; }
  })(t0);
}
$('fsize').oninput = e => { if (scene.ghost) scene.ghost.size = +e.target.value; };
$('ftilt').oninput = e => { if (scene.ghost) scene.ghost.tilt = +e.target.value; };
$('flip').onclick = () => { if (scene.ghost) scene.ghost.flipped = !scene.ghost.flipped; };
$('plant').onclick = async () => {
  const g = scene.ghost; if (!g || planting) return;
  if (g.problem) return toast(g.problem);
  if (!ready) return toast('The shared garden is out of reach right now. Your drawing is safe, try again in a moment.');
  planting = true; $('plant').disabled = true; $('plant').textContent = 'Planting…';
  try {
    const png = await new Promise(r => draft.toBlob(r, 'image/png'));
    const meta = { id: newId(), name: $('name').value.trim() || null, message: $('message').value.trim() || null, x: Math.round(g.x), y: Math.round(g.y), size: g.size, tilt: g.tilt, flipped: g.flipped };
    memory.set('mine', [...mine(), meta.id]); // first, so the live echo is recognised as ours
    let f;
    try { f = await store.plant(meta, png); } catch (e) { memory.set('mine', mine().filter(i => i !== meta.id)); throw e; }
    studio.reset(); $('message').value = ''; $('fsize').value = 1; $('ftilt').value = 0;
    setMode('wander'); scene.addFlower(f, true); count();
    toast('Planted! Everyone can see it now');
  } catch (e) {
    console.error(e); toast(`It would not plant: ${e.message}. Your drawing is safe, please try again.`, 6000);
  }
  planting = false; $('plant').disabled = false; $('plant').textContent = 'Plant it here';
};

/* ---------- flower card, my creations, explore ---------- */
let cardFor = null;
const date = d => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
function openCard(f) {
  closePanels(); cardFor = scene.selected = f; f.wiggle = scene.time;
  $('cardImg').src = scene.imageUrl(f); $('cardImg').crossOrigin = 'anonymous'; $('cardImg').alt = `Flower drawn by ${f.name || 'a visitor'}`;
  $('cardName').textContent = f.name || 'A secret gardener'; $('cardMsg').textContent = f.message || ''; $('cardMsg').hidden = !f.message;
  $('cardDate').textContent = `Planted ${date(f.created_at)}`; $('cardDate').dateTime = f.created_at;
  $('card').hidden = false; followCard();
}
function closeCard() { cardFor = scene.selected = null; $('card').hidden = true; }
function followCard() {
  if (!cardFor) return;
  const el = $('card'), w = el.offsetWidth, h = el.offsetHeight, fh = scene.dims(cardFor)[1] * cam.z, p = cam.toScreen(cardFor.x, cardFor.y);
  if (p.x < -80 || p.x > cam.w + 80 || p.y < -20 || p.y - fh > cam.h + 40) { if (!cam.trip) closeCard(); return; }
  let x = p.x - w / 2, y = p.y - fh - h - 14;
  if (y < 12) { y = Math.max(12, p.y - fh / 2 - h / 2); x = p.x + 40 + fh * 0.3; if (x + w > cam.w - 10) x = p.x - w - 40 - fh * 0.3; }
  el.style.transform = `translate(${Math.round(Math.min(cam.w - w - 10, Math.max(10, x)))}px, ${Math.round(Math.min(cam.h - h - 10, y))}px)`;
}
$('cardClose').onclick = closeCard;
function visit(f) { closeCard(); closePanels(); cam.flyTo(f.x, f.y - 120, Math.max(1.15, Math.min(cam.z, 1.6)), 1300); openCard(f); }

$('tMine').onclick = () => {
  const open = $('mine').hidden; closePanels(); closeCard(); if (!open) return;
  const list = $('mineList'), own = mine().map(id => scene.byId.get(id)).filter(Boolean).reverse(); list.replaceChildren();
  const item = (src, text, fn) => { const b = document.createElement('button'), i = document.createElement('img'); i.src = src; i.alt = ''; b.append(i, text); b.onclick = fn; list.append(b); };
  if (!studio.empty && draft) item(draft.toDataURL(), 'Not planted yet', () => { startPlacing(); });
  own.forEach(f => item(scene.imageUrl(f), date(f.created_at), () => visit(f)));
  if (!list.children.length) { const p = document.createElement('p'); p.textContent = 'Flowers you plant from this device will gather here. Tap one to walk back to it.'; list.append(p); }
  $('mine').hidden = false;
};
$('mineClose').onclick = closePanels;

let tour = [], sight = 0;
const SIGHTS = [[3340, 1130, 'The lily pond'], [1995, 1720, 'The old signpost'], [2350, 900, 'The north path'], [3000, 2100, 'The south meadow']];
$('tExplore').onclick = () => {
  if (scene.flowers.length) {
    tour = tour.filter(f => scene.byId.get(f.id) === f);
    if (!tour.length) tour = [...scene.flowers].sort(() => Math.random() - 0.5);
    let next = tour.pop(); if (next === cardFor && tour.length) next = tour.pop();
    visit(next);
  } else { const [x, y, n] = SIGHTS[sight++ % SIGHTS.length]; closePanels(); cam.flyTo(x, y, 0.95, 1600); toast(n); }
};

/* ---------- settings ---------- */
$('gear').onclick = () => { const open = $('settings').hidden; closePanels(); $('settings').hidden = !open; $('gear').setAttribute('aria-expanded', open); };
const season = v => { scene.setSeason(v); memory.set('season', v); refresh(); };
$('season').onchange = e => season(e.target.value);
$('labels').onchange = e => { scene.labels = e.target.checked; memory.set('labels', scene.labels); };
$('motion').onchange = e => { scene.motion = e.target.checked; memory.set('motion', scene.motion); };
$('labels').checked = scene.labels = memory.get('labels', true);
$('motion').checked = scene.motion = memory.get('motion', !matchMedia('(prefers-reduced-motion: reduce)').matches);
$('season').value = memory.get('season', 'spring'); if ($('season').value !== 'spring') scene.setSeason($('season').value);
$('share').onclick = async () => { try { await navigator.clipboard.writeText(location.href); toast('Link copied. Send it to a friend'); } catch { toast(location.href, 7000); } };

/* ---------- walking around ---------- */
const fingers = new Map(); let moved = 0, grabbing = false, pinch = null, speed = [0, 0], last = 0;
const middle = () => { const [a, b] = [...fingers.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
world.addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  closePanels(); cam.stop(); try { world.setPointerCapture(e.pointerId); } catch { /* gone */ }
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (fingers.size === 1) { moved = 0; speed = [0, 0]; grabbing = mode === 'place' && scene.onGhost(e.clientX, e.clientY); }
  if (fingers.size === 2) { pinch = middle(); moved = 99; grabbing = false; }
  world.classList.add('drag');
});
world.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId);
  if (!f) { if (e.pointerType === 'mouse') { scene.hover = mode === 'wander' ? scene.flowerAt(e.clientX, e.clientY) : null; world.classList.toggle('point', !!scene.hover); } return; }
  const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY;
  if (fingers.size === 2) { const m = middle(); cam.pan(m.x - pinch.x, m.y - pinch.y); cam.zoomAt(m.x, m.y, m.d / pinch.d); pinch = m; return; }
  if (fingers.size > 2) return;
  moved += Math.hypot(dx, dy); if (moved < 7) return;
  if (grabbing && scene.ghost) { scene.ghost.x += dx / cam.z; scene.ghost.y += dy / cam.z; return; }
  cam.pan(dx, dy);
  const dt = Math.max(8, e.timeStamp - last); last = e.timeStamp;
  speed = [speed[0] * 0.6 + (dx / dt) * 0.4, speed[1] * 0.6 + (dy / dt) * 0.4];
});
const lift = e => {
  if (!fingers.delete(e.pointerId)) return;
  if (fingers.size) return;
  world.classList.remove('drag');
  if (e.type === 'pointerup' && moved < 7) {
    if (mode === 'place' && scene.ghost && !planting) { if (!grabbing) Object.assign(scene.ghost, cam.toWorld(e.clientX, e.clientY)); }
    else if (mode === 'wander') { const f = scene.flowerAt(e.clientX, e.clientY); if (f) openCard(f); else closeCard(); }
  } else if (!grabbing && moved < 99999 && e.timeStamp - last < 60) cam.fling(...speed);
  grabbing = false;
};
world.addEventListener('pointerup', lift); world.addEventListener('pointercancel', lift);
addEventListener('wheel', e => { if (e.target !== world) { if (e.ctrlKey) e.preventDefault(); return; } e.preventDefault(); cam.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.01 : 0.0014))); }, { passive: false });
for (const n of ['gesturestart', 'gesturechange']) document.addEventListener(n, e => e.preventDefault());
const zoom = k => cam.flyTo(cam.x, cam.y, Math.min(cam.maxZ, cam.z * k), 260);
$('zin').onclick = () => zoom(1.35); $('zout').onclick = () => zoom(1 / 1.35);

const keys = new Set(), WALK = { arrowleft: [1, 0], a: [1, 0], arrowright: [-1, 0], d: [-1, 0], arrowup: [0, 1], w: [0, 1], arrowdown: [0, -1], s: [0, -1] };
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(), typing = e.target.matches('input, select');
  if (k === 'escape') { if (!$('settings').hidden || !$('mine').hidden) closePanels(); else if (cardFor) closeCard(); else if (!planting) setMode('wander'); return; }
  if (mode === 'draw' && !(typing && e.target.type === 'text') && !e.target.matches('#name, #message') && (e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); k === 'y' || e.shiftKey ? studio.redo() : studio.undo(); return; }
  if (typing || e.ctrlKey || e.metaKey || e.altKey || mode === 'draw') return;
  if (WALK[k]) { e.preventDefault(); keys.add(k); } else if (k === '+' || k === '=') zoom(1.35); else if (k === '-') zoom(1 / 1.35);
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
addEventListener('resize', () => scene.resize());

/* ---------- heartbeat ---------- */
let then = performance.now(), told = '';
requestAnimationFrame(function beat(now) {
  const dt = Math.min(50, Math.max(0, now - then)); then = now;
  for (const k of keys) cam.pan(WALK[k][0] * dt * 0.65, WALK[k][1] * dt * 0.65);
  cam.update(dt); scene.frame(dt); followCard();
  if (scene.ghost) {
    const why = scene.ghost.problem || 'Tap where it should grow, or drag it.';
    if (why !== told) { told = why; $('spot').textContent = why; $('spot').classList.toggle('no', !!scene.ghost.problem); }
  }
  requestAnimationFrame(beat);
});
refresh();
