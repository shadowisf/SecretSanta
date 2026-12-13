import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import * as schema from "./db/schema";
import type { AppEnv } from "./env";
import { eq } from "drizzle-orm";
import { getCookie } from "hono/cookie";
import { DEFAULT_LOOK_ID, TOKEN_PATTERN } from "@santa/shared";
import { people } from "./db/schema";
import { lookOrDefault } from "./lib/looks";
import { runAutomations } from "./lib/schedule";
import { devAutoLogin, SESSION_COOKIE, verifySession } from "./lib/session";
import { getOpenRound } from "./lib/rounds";
import { adminRoutes } from "./routes/admin";
import { publicRoutes } from "./routes/public";

const app = new Hono<AppEnv>();

app.use("*", async (c, next) => {
  c.set("db", drizzle(c.env.DB, { schema }));
  await next();
  // Responses are per-person and tokens live in URLs: never cache, index or leak referrers.
  c.header("Cache-Control", "no-store");
  c.header("X-Robots-Tag", "noindex");
  c.header("Referrer-Policy", "no-referrer");
  c.header("X-Content-Type-Options", "nosniff");
});

app.get("/", (c) => c.json({ service: "santa-api", ok: true }));

const santa = new Hono<AppEnv>();
// The theme pages are drawn in right now: the open round's (or Default between rounds). Everyone
// sees the same one, so the site can put it into the page on the server and never flash another.
// Which group: a participant's (?token=), or the signed-in admin's (the Super Admin can pass
// ?group=). With neither, the Default theme.
santa.get("/look", async (c) => {
  const db = c.var.db;
  let groupId: string | null = null;
  const token = c.req.query("token");
  if (token && TOKEN_PATTERN.test(token)) {
    const person = await db
      .select({ groupId: people.groupId })
      .from(people)
      .where(eq(people.token, token))
      .get();
    groupId = person?.groupId ?? null;
  } else {
    const secret = c.env.SESSION_SECRET;
    const who = secret
      ? await verifySession(secret, getCookie(c, SESSION_COOKIE), Date.now())
      : null;
    if (who?.role === "admin") groupId = who.groupId;
    else if (who || devAutoLogin(c)) groupId = c.req.query("group") || null;
  }
  const round = groupId ? await getOpenRound(db, groupId) : undefined;
  return c.json({ look: await lookOrDefault(db, round?.look ?? DEFAULT_LOOK_ID) });
});
santa.route("/me", publicRoutes);
santa.route("/admin", adminRoutes);
app.route("/santa", santa);

app.notFound((c) => c.json({ error: "Not found" }, 404));

app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: "Something went wrong. Please try again." }, 500);
});

export default {
  fetch: app.fetch,
  // Hourly (see "triggers" in wrangler.jsonc): draws scheduled rounds and moves rounds along.
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(
      runAutomations(drizzle(env.DB, { schema })).then((done) => {
        if (done.length) console.log("automations:", done.join("; "));
      }),
    );
  },
} satisfies ExportedHandler<Env>;
