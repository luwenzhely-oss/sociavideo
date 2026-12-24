# SocialVideo Ads — Cloudflare Workers + D1

Cloudflare deployment edition of SocialVideo Ads. The React/Vite frontend is served as Workers Static Assets; API routes run in a Cloudflare Worker; ad and event data are stored in D1.

## Features retained
- URL recognition for YouTube, TikTok, Instagram, Facebook, X and LinkedIn.
- Platform embeds / safe link-out fallback.
- 10-second pre-roll gate and homepage banner.
- Text, image and video ad formats.
- Admin login, ad create / activate / pause / delete, and event summaries.

## Requirements
- Node.js 20+
- Cloudflare account with Workers Free access
- GitHub repository (optional for Git integration)

## Deploy using Wrangler CLI
1. Install dependencies: `npm install`
2. Authenticate: `npx wrangler login`
3. Create D1: `npx wrangler d1 create socialvideo-ads-db`
4. Copy the returned database_id into `wrangler.toml`, replacing `REPLACE_WITH_YOUR_D1_DATABASE_ID`.
5. Create schema: `npx wrangler d1 migrations apply socialvideo-ads-db --remote`
6. Set secrets (choose your own strong values):
   - `npx wrangler secret put ADMIN_USER`
   - `npx wrangler secret put ADMIN_PASSWORD`
   - `npx wrangler secret put SESSION_SECRET` (use a long random value)
7. Deploy: `npm run deploy`

## Deploy from Cloudflare Dashboard + GitHub
1. Create a D1 database named `socialvideo-ads-db` in Workers & Pages > D1 SQL Database.
2. Open the database Settings and copy its Database ID. Replace the placeholder in `wrangler.toml`, then commit the change to GitHub.
3. In D1 Console, run the SQL in `migrations/0001_initial.sql` once.
4. In Workers & Pages, create a Worker from the GitHub repository (Workers Builds / Connect to Git).
5. Build command: `npm install && npm run build`. Deploy command: `npx wrangler deploy`.
6. In Worker Settings > Variables and Secrets, add these as encrypted secrets: `ADMIN_USER`, `ADMIN_PASSWORD`, `SESSION_SECRET`.
7. Trigger a new deployment. Test `/api/health`.

## Notes
- Never commit credentials or `.env` files. Admin secrets belong in Cloudflare encrypted secrets.
- Workers Free currently has request and CPU limits; D1 Free has daily row read/write limits. Check current official limits before launch.
- This is an MVP. Before commercial operation, add rate limiting / abuse protection, stronger session management, privacy and cookie disclosures, ad impression validation, monitoring, and backups/export procedures.
- Third-party platforms may restrict embeds or require their own embed scripts / policies. The app does not download or re-host their videos.
