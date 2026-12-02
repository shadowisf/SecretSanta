# 🎁 Secret Santa

A monthly office Secret Santa, running entirely on Cloudflare's free plan.

Everyone gets a **personal link**. They open it, pick a hand-wrapped parcel from the table, and a gift tag swings out with the name of the person they're gifting, with confetti. An admin screen manages people, runs the monthly draw and shows who got who, blurred until clicked so it's safe on a shared screen.

This month's theme is **DIY with Love**, so the UI looks like a crafting table: kraft paper, washi tape, stitched seams and twine. The theme text can be changed for each round.

- **Live site:** https://secret-santa.furchild.workers.dev
- **Admin:** https://secret-santa.furchild.workers.dev/admin
- **API:** https://santa-api.furchild.workers.dev

---

## How it works

**For coworkers**

1. Open your personal link (`/s/<token>`). It's permanent and works every month.
2. **Before the drawing day:** a "coming soon" page shows the theme, budget, drawing day and exchange day. Tap **I'm joining** or **I'm skipping for now**. You can change your answer until names are drawn.
3. **After the draw:** tap a parcel. It unwraps and reveals your giftee. Your pick is saved, so the link always shows the same person afterwards.
4. Not sure what to make? Chat with people who know your giftee (there are no hints, on purpose).

> The pick is just for fun: matches are fixed when the admin presses **Draw**. That keeps the draw fair and secret, so nobody can re-roll.

**For the organizer** (`/admin`)

- **People:** add people, edit their name and tag color (pencil button), deactivate them, copy each person's link, or issue a new link if one leaks.
- **Rounds:** every round, tagged **Draft**, **Ongoing** or **Past**. Start a **New round** (drawing day, exchange day, theme, budget; it's named after the exchange day's month, e.g. "Secret Santa: December 2026"). While it's a draft you see who's joining, skipping or hasn't answered; press **Draw** once at least 3 are joining, then watch who has picked (✅ / ⏳). **Edit details** works on draft and ongoing rounds. Only one round can be open at a time.
- **Who got who:** blurred until you click it.
- **Re-draw** (only while nobody has picked, unless you confirm resetting everyone) and **Close round**, which moves it to **Past**. Past rounds keep their pairings.

### The draw

Everyone active who said **I'm joining** (at least 3) is shuffled with `crypto.getRandomValues`, and each person gives to the next one in the list, with the last giving to the first. Because it's one big loop:

- nobody gets themselves
- no two people simply swap with each other

It also tries up to 200 shuffles to avoid repeating last month's pairs, and if that's impossible it keeps the shuffle with the fewest repeats. See [`packages/shared/src/draw.ts`](packages/shared/src/draw.ts).

---

## Tech stack

| Part     | What                                                                                            |
| -------- | ----------------------------------------------------------------------------------------------- |
| Frontend | Next.js (App Router) on Cloudflare Workers via vinext, Tailwind CSS v4, Motion, canvas-confetti |
| Backend  | [Hono](https://hono.dev) on Cloudflare Workers                                                  |
| Database | Cloudflare D1 (SQLite) with Drizzle ORM and migrations                                          |
| Shared   | Zod schemas, types and the draw algorithm                                                       |
| Tests    | Vitest (API tests run in the real Workers runtime)                                              |
| Tooling  | TypeScript (strict), npm workspaces, ESLint, Prettier, Wrangler                                 |

```
secret-santa/
├─ apps/
│  ├─ web/          # Next.js frontend → Worker "secret-santa"
│  └─ api/          # Hono API → Worker "santa-api", bound to D1
└─ packages/
   └─ shared/       # Zod schemas, types, constants, draw algorithm
```

### How the frontend talks to the API

Each `*.workers.dev` subdomain counts as a separate site for browser cookies, so the browser never calls `santa-api` directly. That keeps the admin cookie first-party, which Safari in particular requires.

```
Browser ──► secret-santa.furchild.workers.dev ──(Service Binding "API")──► santa-api ──► D1
             /api/santa/*  is forwarded as-is
```

The web app's catch-all route [`app/api/[...path]/route.ts`](apps/web/app/api/[...path]/route.ts) forwards `/api/santa/*` to the API Worker over the binding.

### API

All routes live under `/santa`.

| Method       | Path                                   | Does                                                                |
| ------------ | -------------------------------------- | ------------------------------------------------------------------- |
| GET          | `/santa/me/:token`                     | Your name, the current round, and your giftee (only after you pick) |
| PUT          | `/santa/me/:token/rsvp`                | `{ "joining": true/false }` while the round is a draft              |
| POST         | `/santa/me/:token/pick`                | Records your pick (safe to repeat) and returns your giftee          |
| POST         | `/santa/admin/login` · `/logout`       | Admin session                                                       |
| GET / POST   | `/santa/admin/people`                  | List / add people                                                   |
| PATCH/DELETE | `/santa/admin/people/:id`              | Edit name/color, (de)activate / delete (if never drawn)             |
| POST         | `/santa/admin/people/:id/rotate-token` | New personal link                                                   |
| GET / POST   | `/santa/admin/rounds`                  | List / create rounds                                                |
| PATCH        | `/santa/admin/rounds/:id`              | Edit a draft or ongoing round's details                             |
| GET          | `/santa/admin/rounds/:id/rsvps`        | Who's joining, skipping or hasn't answered                          |
| POST         | `/santa/admin/rounds/:id/draw`         | Run the draw                                                        |
| POST         | `/santa/admin/rounds/:id/redraw`       | Re-draw (`{ "force": true }` if people already picked)              |
| POST         | `/santa/admin/rounds/:id/close`        | Close the round                                                     |
| DELETE       | `/santa/admin/rounds/:id`              | Delete a round, its pairings and answers                            |
| GET          | `/santa/admin/rounds/:id/assignments`  | Who got who and who has picked                                      |

### Security

- The admin password is a Wrangler secret (`ADMIN_PASSWORD`), compared in constant time.
- The admin session is an HMAC-signed cookie (`SESSION_SECRET`, **at least 32 characters**). It is `HttpOnly`, `Secure`, `SameSite=Lax` and lasts 7 days.
- Login is rate-limited to 5 failed attempts per IP every 15 minutes.
- Personal tokens are 32 random bytes. Because tokens live in URLs, every page and API response sends `Referrer-Policy: no-referrer` and `X-Robots-Tag: noindex`, and API responses are never cached (`Cache-Control: no-store`).
- Public routes never reveal anyone else's pairing.

---

## Running it locally

Requires **Node 22+**.

```bash
npm install

# local secrets for the API
cp apps/api/.dev.vars.example apps/api/.dev.vars   # then edit both values

# create the local D1 database
npm run db:migrate:local

# start the web app; the API Worker runs alongside it automatically
npm run dev
```

Locally, `/admin` opens without a password: `.dev.vars` sets `DEV_AUTO_LOGIN=true`, which only the local dev server reads. Remove that line to test the real login screen. Never set it on the deployed Worker.

The dev server runs both Workers together, so the Service Binding and the local D1 database work like they do in production. To pass Vite flags such as `--port`, run it directly: `cd apps/web && npx vite dev --port 5199`.

### Checks

```bash
npm test            # draw algorithm + API integration tests
npm run typecheck
npm run lint
npm run format:check
```

### Changing the database

Edit [`apps/api/src/db/schema.ts`](apps/api/src/db/schema.ts), then:

```bash
npm run db:generate -w apps/api      # writes a new migration into apps/api/drizzle
npm run db:migrate:local
```

---

## Deploying

One-time setup:

```bash
npx wrangler login
npx wrangler secret put ADMIN_PASSWORD -c apps/api/wrangler.jsonc
openssl rand -base64 48 | npx wrangler secret put SESSION_SECRET -c apps/api/wrangler.jsonc
```

Each release:

```bash
npm run db:migrate:remote   # only when there are new migrations
npm run deploy              # deploys the API first, then the web app (it binds to the API)
```

> `compatibility_date` is set to `2026-11-30` in both `wrangler.jsonc` files, because the local runtime doesn't support newer dates yet. Raise it once local dev supports a newer date.

---

## Running a month

1. **People:** make sure everyone taking part is active.
2. **Rounds:** click **New round**, fill in the details, then press **Draw**.
3. Send each person their link privately (**Copy link** in People).
4. Watch the ✅ / ⏳ list fill up.
5. After the exchange, **Close round**. It's tagged **Past**, and next month's draw avoids repeating its pairs.
