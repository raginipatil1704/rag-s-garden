# The Garden

A shared, hand-drawn world. Draw a flower, choose a spot, plant it, and everyone else sees it grow.

## Try it on this computer

    node server.js

Open http://localhost:5173. Flowers are saved in `data/`. To let people on the same Wi-Fi join, run
`node server.js --lan` and share `http://<your computer's IP>:5173`.

## Put it online with Supabase

1. Create a project at supabase.com.
2. Open **SQL Editor**, paste all of `supabase/schema.sql`, and run it. It creates the table, the image bucket, the access rules and live updates.
3. In the project's API settings, copy the project URL and the **anon / publishable** key into `js/config.js`. Never use the `service_role` or secret key there.
4. Host the folder on any static host (GitHub Pages, Netlify, Vercel). `server.js` is not needed online.

There is no login, so anyone with the link can plant. Visitors cannot edit or remove flowers. To remove one, delete its
row in the `flowers` table and its image in the `flowers` bucket; the row's removal shows up live.

## Where things are

| File | What it does |
| --- | --- |
| `js/ink.js`, `js/sprites.js`, `js/icons.js` | The pen-and-ink drawing of scenery and icons |
| `js/world.js` | The landscape layout, and where flowers may be planted |
| `js/scene.js`, `js/camera.js` | Drawing each frame, animation, movement and zoom |
| `js/studio.js` | The flower canvas and transparent PNG export |
| `js/store.js` | Saving and live sharing (Supabase or the local server) |
| `js/main.js` | Panels, planting and input |

Once people have planted flowers, avoid changing `js/world.js`: moved scenery can end up on top of them.
