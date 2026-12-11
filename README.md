# Spell Ahoy!

A Vietnamese spelling game with a pirate wardrobe, a treasure map, and optional Google account sync. This repository is ready to upload to GitHub. The `public/` directory can also be hosted on its own for guest-only play.

## Game modes

- **Learn** opens a Vietnamese onset picker and a syllable chart with simple vowels, longer rimes, and tone variants. Tapping a chart tile plays its spelling sequence through the browser's Vietnamese speech voice, if available.
- **Practice** is the topic-based spelling game. Its guided word and tile recordings are bundled with the site.
- **Challenge** is a placeholder for the future rules.

## 1. Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm test
npm run migrate:local
npm run dev
```

Open http://localhost:8787. Guests can play without Google credentials. Their progress, reward, and outfit are saved in that browser.

## 2. Deploy on Cloudflare

Log in to Wrangler and create a D1 database.

```sh
npx wrangler login
npx wrangler d1 create spell-ahoy
```

Copy the database ID into `wrangler.toml` in place of the placeholder. The `DB` binding is used by the Worker to store sessions and game progress.

```sh
npm run migrate:remote
npm run deploy
```

Save the Worker URL that Wrangler prints. You can also use a custom domain configured for this Worker. Pick one canonical origin for Google sign-in.

## 3. Enable Google sign-in

1. Open [Google Auth Platform](https://console.cloud.google.com/auth/overview), select your project, and configure Branding and Audience. If your app is in testing, add the accounts you want to sign in with as test users.
2. Create an OAuth client of type **Web application**. Add `https://YOUR-WORKER-HOST/auth/callback` as an **Authorized redirect URI**. It must match the deployed origin and path exactly, with no trailing slash. For local testing, also add `http://localhost:8787/auth/callback`.
3. Set the three Worker secrets below. Paste the client ID, the client secret, and the bare Worker origin when prompted. The origin must have no trailing slash or path. Example origin format: `https://spell-ahoy.YOUR-SUBDOMAIN.workers.dev`.

```sh
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
npx wrangler secret put APP_ORIGIN
```

For local sign-in, copy `.dev.vars.example` to `.dev.vars` and enter the client values there. Keep `.dev.vars` and the OAuth client secret out of GitHub. Launch the site on the exact local origin in `APP_ORIGIN`.

On the home screen, choose **Sign in with Google**. The game requests only an OpenID account identifier and does not store Google access tokens. Progress is saved in D1 after sign-in and can be loaded from another device using the same Google account. Signing in to an account without a save imports the current browser's guest progress. Sign-out returns to the separate guest save on that browser.

## 4. Upload to GitHub

Extract the ZIP. Push the contents of the `spell-ahoy/` folder to your own GitHub repository, or upload that folder's contents using GitHub's file upload. Keep the directory structure.

The **Test** workflow runs on pushes and pull requests. For the optional **Deploy to Cloudflare** workflow, commit the D1 database ID and add these GitHub Actions repository secrets:

- `CLOUDFLARE_ACCOUNT_ID` for the account that owns the Worker and D1 database
- `CLOUDFLARE_API_TOKEN` with access to deploy the Worker and run its D1 migrations

Run **Actions → Deploy to Cloudflare → Run workflow**. Keep the Google secrets in Cloudflare. The GitHub workflow does not need them.

## Verification

`npm test` checks guest-compatible client syntax, progress validation and merging, and the Worker flow from a simulated Google callback through authenticated save and sign-out. After setting up real accounts, test sign-in, finish a word, and confirm progress from a second browser. The ZIP contains no deployed credentials.

- [Cloudflare Workers static assets configuration](https://developers.cloudflare.com/workers/static-assets/binding/)
- [Google OAuth for web server apps](https://developers.google.com/identity/protocols/oauth2/web-server)
