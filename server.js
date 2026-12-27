// Zero-dependency local server: serves the site and keeps a shared garden in ./data.
// node server.js          only this computer
// node server.js --lan    anyone on the same Wi-Fi
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 5173, HOST = process.argv.includes('--lan') ? '0.0.0.0' : '127.0.0.1';
const DATA = path.resolve(process.env.GARDEN_DATA || path.join(__dirname, 'data')), IMG = path.join(DATA, 'images'), DB = path.join(DATA, 'flowers.json');
fs.mkdirSync(IMG, { recursive: true });
const flowers = fs.existsSync(DB) ? JSON.parse(fs.readFileSync(DB, 'utf8')) : [];
const clients = new Set();
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const send = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
const tell = (event, data) => clients.forEach(c => c.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
const file = (res, p, cache) => fs.readFile(p, (err, buf) => {
  if (err) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': cache }); res.end(buf);
});

function plant(b) {
  const num = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi;
  const text = (v, n) => v == null || (typeof v === 'string' && v.length <= n);
  if (!UUID.test(b.id) || flowers.some(f => f.id === b.id)) throw new Error('Bad flower id');
  if (!num(b.x, 0, 4800) || !num(b.y, 0, 3200) || !num(b.size, 0.4, 2) || !num(b.tilt, -60, 60)) throw new Error('That spot is not in the garden');
  if (!text(b.name, 24) || !text(b.message, 140)) throw new Error('Name or message is too long');
  const png = Buffer.from(String(b.image || ''), 'base64');
  if (png.length > 700000 || png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('The drawing must be a PNG under 700 KB');
  const f = { id: b.id, name: b.name || null, message: b.message || null, x: b.x, y: b.y, size: b.size, tilt: b.tilt, flipped: !!b.flipped, created_at: new Date().toISOString() };
  fs.writeFileSync(path.join(IMG, `${f.id}.png`), png);
  flowers.push(f);
  fs.writeFileSync(DB + '.tmp', JSON.stringify(flowers)); fs.renameSync(DB + '.tmp', DB);
  return f;
}

http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/api/flowers' && req.method === 'GET') return send(res, 200, flowers);
  if (url === '/api/flowers' && req.method === 'POST') {
    let body = '', big = false;
    req.on('data', d => { if (big) return; body += d; if (body.length > 1100000) { big = true; send(res, 413, { error: 'Drawing is too large' }); } });
    req.on('end', () => { if (big) return; try { const f = plant(JSON.parse(body)); send(res, 201, f); tell('flower', f); } catch (e) { send(res, 400, { error: e.message }); } });
    return;
  }
  if (url === '/api/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    clients.add(res); tell('people', clients.size);
    req.on('close', () => { clients.delete(res); tell('people', clients.size); });
    return;
  }
  const img = url.match(/^\/api\/images\/([0-9a-f-]{36})\.png$/);
  if (img) return file(res, path.join(IMG, `${img[1]}.png`), 'max-age=31536000');
  // Only the website itself is public, never .git, data or this file.
  if (url === '/' || url === '/index.html') return file(res, path.join(__dirname, 'index.html'), 'no-cache');
  if (/^\/(js|css)\/[\w-]+\.(js|css)$/.test(url)) return file(res, path.join(__dirname, url), 'no-cache');
  res.writeHead(404); res.end('Not found');
}).listen(PORT, HOST, () => console.log(`The Garden is open at http://localhost:${PORT}${HOST === '0.0.0.0' ? ' (and on your Wi-Fi address)' : ''}`));
setInterval(() => clients.forEach(c => c.write(': hi\n\n')), 25000);
