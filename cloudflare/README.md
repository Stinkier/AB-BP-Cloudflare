# AB&BP Online — Cloudflare Deployment

Two-player online tactical lane card game (all 590 Bird and Pig cards, full Collection & Deckbuilder, custom deck sharing/importing, and Play vs Bot) running on Cloudflare Workers + Durable Objects.

## Deploy
1. Install Node.js LTS (once).
2. Unpack the full project folder, open a terminal inside `cloudflare/`, and run:
   ```bash
   npm install
   npx wrangler login
   npx wrangler deploy
   ```
   `wrangler deploy` automatically builds the latest frontend from the root project into `cloudflare/public/` and compiles `src/worker.entry.ts` using the shared game engine in `../src/game/`.

## Files
- `wrangler.jsonc` — Cloudflare Workers, Durable Objects (`Lobby`, `Game`), static assets, and pre-deploy build config.
- `src/worker.entry.ts` — Cloudflare Worker & Durable Object entry importing the shared TypeScript game engine (`../../src/game/`).
- `public/` — Populated automatically during deploy from the root Vite build (`../scripts/wrangler-build.mjs`).
