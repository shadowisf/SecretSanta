# Secret Santa — Build Plan

A monthly office Secret Santa web app. Each person gets a private link, opens it, picks a hand-wrapped parcel, and a cute animation reveals who they're gifting. An admin screen manages people, runs the monthly draw and shows who got who.

This month's theme: **DIY with Love**. The UI is designed around that crafty, handmade look; the theme _text_ is configurable per round.

---

## 1. What's already set up (Cloudflare)

| Item                  | Value                                  |
| --------------------- | -------------------------------------- |
| Cloudflare account ID | `c476f966f70f39eeafce093a1c98b388`     |
| Plan                  | Workers Free (no card)                 |
| D1 database name      | `secret-santa-db`                      |
| D1 database ID        | `877a97cd-fb5e-407a-912d-7a73c9b5f712` |
| workers.dev subdomain | `furchild.workers.dev`                 |

Target URLs:

- Frontend: `https://secret-santa.furchild.workers.dev`
- Backend API: `https://santa-api.furchild.workers.dev`

Everything runs on Cloudflare's free plan.

---

## 2. Tech stack

- **Language:** TypeScript everywhere (strict mode)
- **Monorepo:** npm workspaces
- **Frontend:** Next.js (App Router) deployed to Cloudflare Workers using **vinext** (Cloudflare's recommended way to run Next.js on Workers). If vinext causes trouble, fall back to the OpenNext Cloudflare adapter.
- **Styling:** Tailwind CSS
- **Animation:** Motion (formerly Framer Motion) + a small confetti/hearts burst
- **Backend:** **Hono** on Cloudflare Workers (our own API)
- **Database:** Cloudflare **D1** (SQLite) via **Drizzle ORM** + Drizzle migrations
- **Validation / shared types:** Zod schemas in a shared package
- **Tests:** Vitest (`@cloudflare/vitest-pool-workers` for API tests)
- **Deploy tool:** Wrangler CLI

### Project layout

```
secret-santa/
├─ apps/
│  ├─ web/          # Next.js frontend (vinext → Worker "secret-santa")
│  └─ api/          # Hono backend (Worker "santa-api"), bound to D1
├─ packages/
│  └─ shared/       # Zod schemas, TS types, constants shared by web + api
├─ package.json     # npm workspaces
└─ PLAN.md
```

### How the frontend talks to the backend

`*.workers.dev` subdomains count as **separate sites** for browser cookies, so the browser should not call `santa-api` directly (Safari would block the admin cookie).

Instead:

- The `secret-santa` (web) Worker has a **Service Binding** named `API` pointing to the `santa-api` Worker.
- The web app exposes a catch-all route `app/api/[...path]/route.ts` that forwards the request to `env.API.fetch(...)`.
- The browser only ever talks to `secret-santa.furchild.workers.dev`, so cookies stay first-party.
- `santa-api` keeps its own public URL so future projects can reuse the same backend (routes are namespaced under `/santa/...`).

---

## 3. How it works (user flows)

### Coworker (participant)

1. Admin sends each person their **personal link**: `/s/<token>`. The link is permanent and works every month.
2. Opening it shows this month's round: theme, budget, exchange date.
3. If they haven't picked yet: a table of hand-wrapped parcels appears. They tap one → pick animation → reveal of their giftee's name.
4. After picking, the page always shows their giftee (no re-picking).
5. They can write a short **hint** about themselves ("I love plants 🌱", max 140 chars), which their own Secret Santa will see.
6. If no round is open: a cosy "Next round coming soon" screen.

> The pick is theatrical: the match is already decided when the admin presses **Draw**. That's what keeps it fair and secret.

### Admin

1. Log in at `/admin` with the admin password.
2. **People tab:** add / rename / deactivate people, copy each person's link, regenerate a link if one leaks.
3. **This month tab:** create a round (month label, theme, budget, exchange date) → **Draw** → see status of who has picked (✅ / ⏳).
4. **Who got who:** a table that's **blurred until clicked**, so it's safe on a shared screen.
5. Re-draw (only allowed while nobody has picked, or with an explicit "reset everyone" confirm) and Close round.
6. **History tab:** past rounds and their pairings.

---

## 4. Data model (D1 / SQLite via Drizzle)

**people**

- `id` text PK (uuid)
- `name` text, not null
- `token` text, unique, not null — 32 random bytes, base64url
- `color` text — avatar/tag colour
- `active` integer (bool), default 1
- `created_at` integer (unix ms)

**rounds**

- `id` text PK (uuid)
- `label` text — e.g. "December 2026"
- `theme` text — e.g. "DIY with Love"
- `budget` text — free text, e.g. "Up to AED 50"
- `exchange_date` text (ISO date)
- `status` text — `draft` | `drawn` | `closed`
- `created_at` integer

**assignments**

- `id` text PK
- `round_id` → rounds.id
- `giver_id` → people.id
- `receiver_id` → people.id
- `picked_at` integer, nullable
- unique (`round_id`, `giver_id`), unique (`round_id`, `receiver_id`)

**hints**

- `round_id`, `person_id` (composite PK)
- `text` text (≤ 140 chars)
- `updated_at` integer

**login_attempts** (simple brute-force protection)

- `ip` text PK, `count` integer, `window_start` integer

Only one round may be in `drawn` status at a time.

---

## 5. Draw algorithm

- Participants = all `active` people at draw time. Require **at least 3**.
- Use `crypto.getRandomValues` (never `Math.random`).
- Shuffle participants (Fisher–Yates), then each person gives to the **next** person in the shuffled list, and the last gives to the first. One big loop means:
  - nobody gets themselves
  - no two people simply swap with each other
- **Avoid last month's pairs:** try up to 200 shuffles and keep the first one with zero giver→receiver pairs repeated from the previous round. If none is found, keep the one with the fewest repeats.
- Write all assignments in a single D1 batch.
- Put the algorithm in `packages/shared` or `apps/api/src/lib/draw.ts` with thorough unit tests (no self-pairs, everyone gives once and receives once, repeat-avoidance works, 3-person edge case).

---

## 6. API (Hono, namespaced under `/santa`)

### Public (identified by personal token)

| Method | Path                    | Does                                                                                                   |
| ------ | ----------------------- | ------------------------------------------------------------------------------------------------------ |
| GET    | `/santa/me/:token`      | Person's name, current round info, `hasPicked`, and — only if picked — receiver name + receiver's hint |
| POST   | `/santa/me/:token/pick` | Marks `picked_at` (idempotent), returns receiver name + hint                                           |
| PUT    | `/santa/me/:token/hint` | Saves this person's hint for the current round                                                         |

Unknown token → 404 with a friendly message. Never return anything about other people's assignments.

### Admin (requires session cookie)

| Method     | Path                                   | Does                                                        |
| ---------- | -------------------------------------- | ----------------------------------------------------------- |
| POST       | `/santa/admin/login`                   | Checks password, sets session cookie                        |
| POST       | `/santa/admin/logout`                  | Clears cookie                                               |
| GET / POST | `/santa/admin/people`                  | List / add people                                           |
| PATCH      | `/santa/admin/people/:id`              | Rename, activate/deactivate                                 |
| POST       | `/santa/admin/people/:id/rotate-token` | New personal link                                           |
| GET / POST | `/santa/admin/rounds`                  | List / create rounds                                        |
| POST       | `/santa/admin/rounds/:id/draw`         | Run the draw                                                |
| POST       | `/santa/admin/rounds/:id/redraw`       | Re-draw (blocked if anyone picked unless `{ force: true }`) |
| POST       | `/santa/admin/rounds/:id/close`        | Close round                                                 |
| GET        | `/santa/admin/rounds/:id/assignments`  | Who got who + picked status                                 |

### Auth & security

- Admin password stored as a Wrangler secret `ADMIN_PASSWORD`; compare in constant time.
- Session = HMAC-signed cookie using secret `SESSION_SECRET`; `HttpOnly`, `Secure`, `SameSite=Lax`, 7-day expiry.
- Login rate limit: max 5 failed attempts per IP per 15 minutes (`login_attempts` table).
- All request bodies validated with the shared Zod schemas.
- Frontend sends `Referrer-Policy: no-referrer` and `X-Robots-Tag: noindex` (tokens live in URLs).

---

## 7. Frontend pages

| Route        | Screen                                                                                             |
| ------------ | -------------------------------------------------------------------------------------------------- |
| `/`          | Friendly landing: "Your Secret Santa link is personal — check your messages." Small link to admin. |
| `/s/[token]` | Participant experience (pick → reveal → hint)                                                      |
| `/admin`     | Login, then dashboard with tabs: People · This month · History                                     |

### Visual design — "DIY with Love"

- **Feel:** a crafting table. Kraft paper, stitched seams, washi tape, twine, yarn, hand-lettering.
- **Palette:** kraft `#D9B98C`, cream paper `#FDF6EC`, berry red `#C8414B`, pine green `#2F5D50`, mustard `#E2A73B`, ink brown `#3B2F2A`.
- **Type:** hand-written display font for headings (e.g. Caveat or Gochi Hand), rounded friendly body font (e.g. Nunito).
- **Details:** subtle paper-grain texture (CSS/SVG noise), dashed "stitched" borders, tilted washi-tape strips holding cards, little hand-drawn hearts and buttons as decoration, name tags styled as luggage/gift tags on twine.
- Mobile-first: most people will open their link on their phone.

### Animations (Motion)

1. **Arrive:** parcels drop onto the table with a staggered spring bounce; gentle idle bob.
2. **Hover / tap:** parcel wiggles; tiny heart pops above it.
3. **Pick:** chosen parcel lifts to the centre and grows; the others slide away and fade.
4. **Unwrap:** ribbon unties (animated SVG path), paper flaps fold open.
5. **Reveal:** a gift tag swings out on its twine (spring rotation) with the name written in hand-lettering.
6. **Celebrate:** burst of paper hearts + confetti in the palette colours.
7. **After:** card slides up with the theme, budget, date, the receiver's hint, and a few DIY gift ideas (e.g. hand-painted mug, knitted coaster, pressed-flower bookmark, homemade candle, photo zine, embroidered keychain).

- Respect `prefers-reduced-motion`: replace the sequence with a simple fade reveal.
- Reveal text goes in an `aria-live` region; parcels are real buttons with focus styles.

---

## 8. Config (wrangler)

**apps/api/wrangler.jsonc** (key parts)

- `name`: `santa-api`
- `d1_databases`: binding `DB`, `database_name` `secret-santa-db`, `database_id` `877a97cd-fb5e-407a-912d-7a73c9b5f712`, `migrations_dir` pointing at the Drizzle migrations folder
- secrets (not in file): `ADMIN_PASSWORD`, `SESSION_SECRET`

**apps/web/wrangler.jsonc** (key parts)

- `name`: `secret-santa`
- `services`: binding `API` → service `santa-api`

---

## 9. Setup & deploy steps (run on the MacBook)

```bash
# one-time
npx wrangler login                     # opens browser, sign in to Cloudflare

# install
npm install

# database
npm run db:generate -w apps/api        # drizzle-kit generate
npx wrangler d1 migrations apply secret-santa-db --local   # for local dev
npx wrangler d1 migrations apply secret-santa-db --remote  # for production

# secrets
npx wrangler secret put ADMIN_PASSWORD -c apps/api/wrangler.jsonc
npx wrangler secret put SESSION_SECRET -c apps/api/wrangler.jsonc

# local dev
npm run dev                            # runs api + web together

# deploy (api first, because web binds to it)
npm run deploy -w apps/api
npm run deploy -w apps/web
```

---

## 10. Build order (milestones)

1. **Scaffold** the monorepo, TypeScript, Tailwind, lint/format, npm scripts.
2. **Database:** Drizzle schema + first migration; apply locally.
3. **Draw algorithm** + unit tests.
4. **API:** public + admin routes, auth, validation, rate limit; API tests.
5. **Web ↔ API proxy** via Service Binding.
6. **Participant page** with the full pick/reveal animation.
7. **Admin dashboard** (people, round, draw, blurred who-got-who, history).
8. **Deploy** both Workers; apply remote migrations; set secrets.
9. **Polish:** reduced-motion, mobile testing, empty/error states, copy.
10. **Smoke test:** add 4 fake people, draw, open each link, confirm no self-pairs and reveals match the admin table; then delete test data.

---

## 11. Decisions made / open

- ✅ Personal permanent links (not a shared picking screen)
- ✅ Everything on Cloudflare free plan, `furchild.workers.dev` address
- ✅ Hints included (easy to remove: drop the `hints` table, the PUT route and the hint UI)
- ⏳ Custom domain: not now; can be added later in Cloudflare
- ⏳ Optional later: email/WhatsApp share buttons per person, wishlist links, multiple admins
