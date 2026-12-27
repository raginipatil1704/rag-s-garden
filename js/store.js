// The shared garden. Supabase when config.js is filled in, otherwise the local server.
// Both give: load(), plant(meta, png), listen({flower, gone, people, status}), imageUrl(flower)
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const SDKS = ['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm', 'https://esm.sh/@supabase/supabase-js@2.121.0'];
const BUCKET = 'flowers';

export function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

async function supabaseStore() {
  const { createClient } = await import(SDKS[0]).catch(() => import(SDKS[1]));
  const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  return {
    imageUrl: f => db.storage.from(BUCKET).getPublicUrl(`${f.id}.png`).data.publicUrl,
    async load() {
      const all = [];
      for (let from = 0; ; from += 1000) {
        const page = must(await db.from('flowers').select('*').order('created_at').order('id').range(from, from + 999));
        all.push(...page);
        if (page.length < 1000) return all;
      }
    },
    async plant(meta, png) {
      must(await db.storage.from(BUCKET).upload(`${meta.id}.png`, png, { contentType: 'image/png', cacheControl: '31536000' }));
      return must(await db.from('flowers').insert(meta).select().single());
    },
    listen({ flower, gone, people, status }) {
      const ch = db.channel('garden', { config: { presence: { key: newId() } } });
      ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'flowers' }, m => flower(m.new))
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'flowers' }, m => gone(m.old.id))
        .on('presence', { event: 'sync' }, () => people(Object.keys(ch.presenceState()).length))
        .subscribe(s => {
          status(s === 'SUBSCRIBED');
          if (s === 'SUBSCRIBED') ch.track({ here: true });
        });
    },
  };
}

function localStore() {
  const json = async r => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || `Server said ${r.status}`); return d; };
  return {
    local: true,
    imageUrl: f => `/api/images/${f.id}.png`,
    load: async () => json(await fetch('/api/flowers')),
    async plant(meta, png) {
      const image = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(png); });
      return json(await fetch('/api/flowers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...meta, image }) }));
    },
    listen({ flower, people, status }) {
      const es = new EventSource('/api/events');
      es.addEventListener('flower', e => flower(JSON.parse(e.data)));
      es.addEventListener('people', e => people(+e.data));
      es.onopen = () => status(true); es.onerror = () => status(false);
    },
  };
}

export const openStore = async () => (SUPABASE_URL && SUPABASE_ANON_KEY ? supabaseStore() : localStore());
