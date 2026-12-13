# 🎁 Secret Santa

A monthly Secret Santa for teams and friend groups, running entirely on Cloudflare's free plan.

Everyone gets a **personal link**. Before the draw it shows a "coming soon" page where they say whether they're joining. After the draw they pick a wrapped gift from the table, and a name tag swings out with the person they're gifting, with confetti. On the exchange day everyone can share a photo of the gift they made, and see everyone else's.

Organizers get an admin screen to manage people, start and schedule rounds, design themes, and see who got who (blurred until clicked, so it's safe on a shared screen). One deployment serves several separate **groups**, each with its own admin.

- **Live site:** https://secret-santa.furchild.workers.dev
- **Admin:** https://secret-santa.furchild.workers.dev/admin
- **API:** https://santa-api.furchild.workers.dev

<br>

## How it works

### For participants

1. Open your personal link (`/s/<token>`). It's permanent and works every month.
2. **Before the draw:** see the theme, budget, drawing day and exchange day, and tap **I'm joining** or **I'm skipping for now**. You can change your answer until names are drawn.
3. **After the draw:** pick a gift. It unwraps and reveals your giftee, along with a few gift ideas from the theme. The link keeps showing the same person afterwards.
4. **Missed the draw?** If you never answered, you can still tap **I'm joining** and you're fitted into the chain (see [Joining late](#joining-late)).
5. **Gift photo:** once you've picked, share a photo of the gift you prepared. From the exchange day on, everyone sees all the photos: who gave what to whom.

> Picking a gift is just for fun: the pairings are fixed when names are drawn. That keeps the draw fair and secret, so nobody can re-roll.

### For organizers (`/admin`)

Sign in with a **username** and password.

| Tab            | What it's for                                                                                                                                                                                                                                                                                 |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Round**      | Start a round (drawing day, exchange day, group, theme, budget), with a live preview of the theme. Draw names yourself or **schedule** the round to draw itself. See who's joining, who has picked, who got who, and gift photos. Edit, re-draw, take back to draft, close or delete a round. |
| **People**     | Add people, edit their name and tag color, deactivate them, copy their link, or issue a new link if one leaks. Create groups.                                                                                                                                                                 |
| **Theme**      | Browse every theme and preview all of its screens. Create or edit themes: colors, fonts, gift style, wrapping patterns, name card, bullets, wording, falling snow and gift ideas. Themes are shared by every group.                                                                           |
| **Permission** | Super Admin only. Admin accounts, groups, and what admins and participants are allowed to do.                                                                                                                                                                                                 |

Every list has search and filters, and shows how many items match.

### Round lifecycle

```
draft ──► scheduled ──► active ──► exchange ──► past
  └────── (or draw now) ───┘
```

| Status        | Meaning                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **Draft**     | Links show "coming soon", people answer whether they're joining. Nothing happens automatically.                                |
| **Scheduled** | Same as draft, but names are drawn automatically at **9am (UAE time) on the drawing day**, once at least 3 people are joining. |
| **Active**    | Names are drawn: links show the gift table.                                                                                    |
| **Exchange**  | From 9am on the exchange day. Gift photos are shared with everyone.                                                            |
| **Past**      | The day after the exchange. Pairings are kept, and the next draw avoids repeating them.                                        |

An hourly Cron Trigger moves rounds along ([`apps/api/src/lib/schedule.ts`](apps/api/src/lib/schedule.ts)). Each group can have one open round at a time.

### The draw

Everyone active in the round's group who said **I'm joining** (at least 3) is shuffled with `crypto.getRandomValues`, and each person gives to the next one in the list, with the last giving to the first. Because it's one big loop:

- nobody gets themselves
- no two people simply swap with each other
- people are only ever paired within their own group

It also tries up to 200 shuffles to avoid repeating last round's pairs, and if that's impossible it keeps the shuffle with the fewest repeats. See [`packages/shared/src/draw.ts`](packages/shared/src/draw.ts).

### Joining late

Someone who never answered can join after the draw. They're fitted into the loop through a person who **hasn't opened their gift yet**: that person now gives to the newcomer, and the newcomer gives to that person's old giftee. Nobody who has already seen a name is changed.

### Groups, admins and permissions

- **Groups** keep separate circles apart (for example coworkers and friends). Every person and round belongs to one group.
- The **Super Admin** (username `santa`) sees and manages everything.
- **Admins** each run one group and only see its people, rounds and photos. Their workshop is titled with their name ("Mia's Workshop").
- The Super Admin decides what admins may do (add, edit or delete people and rounds, draw names, see matches, see photos, manage or delete themes) and what participants may do (join late, share photos, see the gallery, see gift ideas).

<br>

## Tech stack

| Part     | What                                                                                            |
| -------- | ----------------------------------------------------------------------------------------------- |
| Frontend | Next.js (App Router) on Cloudflare Workers via vinext, Tailwind CSS v4, Motion, canvas-confetti |
| Backend  | [Hono](https://hono.dev) on Cloudflare Workers, with an hourly Cron Trigger                     |
| Database | Cloudflare D1 (SQLite) with Drizzle ORM and migrations                                          |
| Shared   | Zod schemas, types, permissions, starter themes and the draw algorithm                          |
| Tests    | Vitest (API tests run in the real Workers runtime)                                              |
| Tooling  | TypeScript (strict), npm workspaces, ESLint, Prettier, Wrangler                                 |

```
secret-santa/
├─ apps/
│  ├─ web/          # Next.js frontend → Worker "secret-santa"
│  └─ api/          # Hono API + cron → Worker "santa-api", bound to D1
└─ packages/
   └─ shared/       # Zod schemas, types, constants, themes, draw algorithm
```

### How the frontend talks to the API

Each `*.workers.dev` subdomain counts as a separate site for browser cookies, so the browser never calls `santa-api` directly. That keeps the admin cookie first-party, which Safari in particular requires.

```
Browser ──► secret-santa.furchild.workers.dev ──(Service Binding "API")──► santa-api ──► D1
             /api/santa/*  is forwarded as-is
```

The web app's catch-all route [`app/api/[...path]/route.ts`](apps/web/app/api/[...path]/route.ts) forwards `/api/santa/*` to the API Worker over the binding. Pages are rendered with their theme on the server, so they never flash the wrong colors.

### API

All routes live under `/santa`.

**Participants** (the token is the person's link)

| Method         | Path                                | Does                                                                      |
| -------------- | ----------------------------------- | ------------------------------------------------------------------------- |
| GET            | `/santa/look`                       | The theme to draw pages in (`?token=` for a participant's group)          |
| GET            | `/santa/me/:token`                  | Your name, your group's current round, and your giftee once you've picked |
| PUT            | `/santa/me/:token/rsvp`             | `{ "joining": true/false }` before the draw                               |
| POST           | `/santa/me/:token/join`             | Join after the draw                                                       |
| POST           | `/santa/me/:token/pick`             | Records your pick (safe to repeat) and returns your giftee                |
| GET/PUT/DELETE | `/santa/me/:token/photo`            | Your gift photo                                                           |
| GET            | `/santa/me/:token/gallery`          | Everyone's gift photos, from the exchange day on                          |
| GET            | `/santa/me/:token/gallery/:giverId` | One photo from the gallery                                                |

**Admin** (needs the session cookie; admins are limited to their own group and their permissions)

| Method               | Path                                                   | Does                                                   |
| -------------------- | ------------------------------------------------------ | ------------------------------------------------------ |
| POST                 | `/santa/admin/login` · `/logout`                       | `{ "username", "password" }` / end the session         |
| GET                  | `/santa/admin/session`                                 | Who's signed in, their groups and permissions          |
| GET / PUT            | `/santa/admin/permissions`                             | What admins and participants may do (PUT: Super Admin) |
| POST / PATCH         | `/santa/admin/groups` · `/groups/:id`                  | Create / rename a group (Super Admin)                  |
| GET / POST           | `/santa/admin/admins`                                  | List / add admin accounts (Super Admin)                |
| PATCH / DELETE       | `/santa/admin/admins/:id`                              | Edit (name, username, password) / remove an admin      |
| GET / POST           | `/santa/admin/people`                                  | List / add people                                      |
| GET / PATCH / DELETE | `/santa/admin/people/:id`                              | A person's history / edit / delete (if never drawn)    |
| POST                 | `/santa/admin/people/:id/rotate-token`                 | New personal link                                      |
| GET / POST           | `/santa/admin/looks`                                   | List / create themes                                   |
| PATCH / DELETE       | `/santa/admin/looks/:id`                               | Edit / delete a theme                                  |
| GET / POST           | `/santa/admin/rounds`                                  | List / create rounds                                   |
| PATCH / DELETE       | `/santa/admin/rounds/:id`                              | Edit / delete a round                                  |
| POST                 | `/santa/admin/rounds/:id/draw` · `/redraw` · `/undraw` | Draw names, draw again, or go back to draft            |
| POST                 | `/santa/admin/rounds/:id/schedule` · `/unschedule`     | Draw automatically on the drawing day, or stop that    |
| POST                 | `/santa/admin/rounds/:id/close`                        | Close the round                                        |
| GET                  | `/santa/admin/rounds/:id/rsvps`                        | Who's joining, skipping or hasn't answered             |
| GET                  | `/santa/admin/rounds/:id/assignments`                  | Who got who and who has picked                         |
| PATCH                | `/santa/admin/rounds/:id/assignments/:personId`        | Mark someone to pick again                             |
| GET                  | `/santa/admin/rounds/:id/photos/:personId`             | A gift photo                                           |

### Security

- **Super Admin:** signs in as `santa` with the `ADMIN_PASSWORD` Wrangler secret, compared in constant time.
- **Admins:** each has their own username and password. Passwords are stored as PBKDF2-SHA256 hashes with a per-admin salt, keyed with the server secret. A wrong username takes as long to reject as a wrong password, so usernames can't be probed.
- **Sessions:** an HMAC-signed cookie (`SESSION_SECRET`, **at least 32 characters**), `HttpOnly`, `Secure`, `SameSite=Lax`, lasting 7 days. A deleted admin's session stops working.
- **Login rate limit:** 5 failed attempts per IP every 15 minutes.
- **Access:** admins only ever see their own group; anything else returns 404. Permissions are checked on the server for every action.
- **Personal links:** tokens are 32 random bytes. Because tokens live in URLs, every response sends `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex` and `X-Content-Type-Options: nosniff`, and API responses are never cached.
- **Photos:** checked by their actual file contents (JPEG, PNG or WebP), limited to 900 KB, and only shown to people in the same group from the exchange day on.
- Public routes never reveal anyone else's pairing.

<br>

## Running it locally

Requires **Node 22+**.

```bash
npm install

# local secrets for the API
cp apps/api/.dev.vars.example apps/api/.dev.vars   # then edit the values

# create the local D1 database
npm run db:migrate:local

# start the web app; the API Worker runs alongside it automatically
npm run dev
```

Locally, `/admin` opens as the Super Admin without signing in: `.dev.vars` sets `DEV_AUTO_LOGIN=true`, which only the local dev server reads. Remove that line to test the real sign-in screen. Never set it on the deployed Worker.

The dev server runs both Workers together, so the Service Binding and the local D1 database work like they do in production. To pass Vite flags such as `--port`, run it directly: `cd apps/web && npx vite dev --port 5199`. The local-only `/test` page previews every participant screen with sample data (it returns 404 on the deployed site).

### Checks

```bash
npm test            # draw algorithm, shared helpers and API integration tests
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

SQLite can't add a required column to a table that has rows, so add it as nullable, fill it in with an `UPDATE` in the same migration, and check the migration never overwrites existing data before running it remotely.

<br>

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

If a release adds data the current site can't display yet (a new theme style, for example), deploy the site before migrating.

> `compatibility_date` is set to `2026-11-30` in both `wrangler.jsonc` files, because the local runtime doesn't support newer dates yet. Raise it once local dev supports a newer date.

<br>

## Running a month

1. **People:** make sure everyone taking part is active and in the right group.
2. **Round:** click **New**, fill in the details and pick a theme. Then either press **Draw** on the day, or **Schedule** it to draw itself at 9am on the drawing day.
3. Send each person their link privately (the copy icon next to their name).
4. Watch who has picked fill up.
5. On the exchange day, photos are shared automatically, and the round becomes **Past** the day after. Next month's draw avoids repeating its pairs.
