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

## One-Time D1 Setup (Short Replay Links)
Inside `cloudflare/`:
```bash
npx wrangler d1 create abbp-replays
```
Copy the printed `database_id` into `wrangler.jsonc` (replacing `REPLACE_WITH_D1_DATABASE_ID`), then create the table:
```bash
npx wrangler d1 execute abbp-replays --remote --file=./schema.sql
```
Replays are deduplicated by content hash (`id`), store `game_version` for future compatibility warnings, and do not auto-expire.

## Files
- `wrangler.jsonc` — Cloudflare Workers, Durable Objects (`Lobby`, `Game`), D1 (`REPLAYS_DB`), static assets, and pre-deploy build config.
- `schema.sql` — One-table D1 schema for shared replays (`id`, `created_at`, `game_version`, `replay_data`).
- `src/worker.entry.ts` — Cloudflare Worker & Durable Object entry importing the shared TypeScript game engine (`../../src/game/`).
- `public/` — Populated automatically during deploy from the root Vite build (`../scripts/wrangler-build.mjs`).
