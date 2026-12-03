import { and, asc, count, desc, eq, or } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { Hono } from "hono";
import {
  createPersonSchema,
  createRoundSchema,
  DEFAULT_LOOK_ID,
  lookInputSchema,
  loginSchema,
  PERSON_COLORS,
  redrawSchema,
  updatePersonSchema,
  redrawMarkSchema,
  updateRoundSchema,
  type AdminAssignment,
  type AdminPerson,
  type AdminPersonDetail,
  type AdminRsvps,
  type DrawResponse,
  type SessionResponse,
} from "@santa/shared";
import { assignments, looks, people, rounds, rsvps } from "../db/schema";
import type { AppEnv } from "../env";
import { newId, randomToken, timingSafeEqualStrings } from "../lib/crypto";
import { fail, parseJson } from "../lib/http";
import { clearFailedLogins, isLoginBlocked, recordFailedLogin } from "../lib/rateLimit";
import { listLooks, lookExists, toLook } from "../lib/looks";
import { getAdminRound, getOpenRound, getRoundOr404, listRounds, performDraw } from "../lib/rounds";
import { devAutoLogin, endSession, requireAdmin, startSession } from "../lib/session";

export const adminRoutes = new Hono<AppEnv>();

// ---- Auth (no session needed) ----

adminRoutes.post("/login", async (c) => {
  const db = c.var.db;
  const ip = c.req.header("CF-Connecting-IP") ?? "unknown";
  const now = Date.now();

  if (await isLoginBlocked(db, ip, now)) {
    fail(429, "Too many wrong passwords. Try again in 15 minutes.");
  }
  const { password } = await parseJson(c, loginSchema);
  const expected = c.env.ADMIN_PASSWORD;
  if (!expected) fail(500, "The server isn't configured yet (missing ADMIN_PASSWORD)");

  if (!(await timingSafeEqualStrings(password, expected))) {
    await recordFailedLogin(db, ip, now);
    fail(401, "That password isn't right.");
  }
  await clearFailedLogins(db, ip);
  await startSession(c);
  return c.json({ ok: true });
});

adminRoutes.post("/logout", (c) => {
  endSession(c);
  return c.json({ ok: true });
});

// ---- Everything below needs an admin session ----

adminRoutes.use("*", requireAdmin);

adminRoutes.get("/session", (c) =>
  c.json({ ok: true, devAutoLogin: devAutoLogin(c) } satisfies SessionResponse),
);

// People

const personColumns = {
  id: people.id,
  name: people.name,
  token: people.token,
  color: people.color,
  active: people.active,
  createdAt: people.createdAt,
};

async function getPersonOr404(db: AppEnv["Variables"]["db"], id: string): Promise<AdminPerson> {
  const person = await db.select(personColumns).from(people).where(eq(people.id, id)).get();
  if (!person) fail(404, "Person not found");
  return person;
}

adminRoutes.get("/people", async (c) => {
  const list: AdminPerson[] = await c.var.db
    .select(personColumns)
    .from(people)
    .orderBy(asc(people.createdAt));
  return c.json({ people: list });
});

adminRoutes.get("/people/:id", async (c) => {
  const db = c.var.db;
  const person = await getPersonOr404(db, c.req.param("id"));
  const giftee = alias(people, "giftee");
  const santa = alias(people, "santa");
  const santaAssignment = alias(assignments, "santa_assignment");

  // Each round they were drawn in: who they gave to, and who drew them.
  const rows = await db
    .select({
      roundId: rounds.id,
      label: rounds.label,
      status: rounds.status,
      exchangeDate: rounds.exchangeDate,
      pickedAt: assignments.pickedAt,
      gifteeId: giftee.id,
      gifteeName: giftee.name,
      gifteeColor: giftee.color,
      santaId: santa.id,
      santaName: santa.name,
      santaColor: santa.color,
    })
    .from(assignments)
    .innerJoin(rounds, eq(rounds.id, assignments.roundId))
    .innerJoin(giftee, eq(giftee.id, assignments.receiverId))
    .leftJoin(
      santaAssignment,
      and(eq(santaAssignment.roundId, rounds.id), eq(santaAssignment.receiverId, person.id)),
    )
    .leftJoin(santa, eq(santa.id, santaAssignment.giverId))
    .where(eq(assignments.giverId, person.id))
    .orderBy(desc(rounds.createdAt));

  const history: AdminPersonDetail["history"] = rows.map((r) => ({
    round: { id: r.roundId, label: r.label, status: r.status, exchangeDate: r.exchangeDate },
    giftee: { id: r.gifteeId, name: r.gifteeName, color: r.gifteeColor },
    santa: r.santaId ? { id: r.santaId, name: r.santaName!, color: r.santaColor } : null,
    pickedAt: r.pickedAt,
  }));

  let current: AdminPersonDetail["current"] = null;
  const open = await getOpenRound(db);
  if (open) {
    const answer = await db
      .select({ joining: rsvps.joining })
      .from(rsvps)
      .where(and(eq(rsvps.roundId, open.id), eq(rsvps.personId, person.id)))
      .get();
    const drawn = history.find((h) => h.round.id === open.id);
    current = {
      round: { id: open.id, label: open.label, status: open.status, drawDate: open.drawDate },
      rsvp: answer ? (answer.joining ? "joining" : "skipping") : null,
      inDraw: !!drawn,
      giftee: drawn?.giftee ?? null,
      pickedAt: drawn?.pickedAt ?? null,
    };
  }

  const body: AdminPersonDetail = {
    person,
    roundsJoined: history.length,
    timesPicked: history.filter((h) => h.pickedAt !== null).length,
    current,
    history,
  };
  return c.json(body);
});

adminRoutes.post("/people", async (c) => {
  const db = c.var.db;
  const input = await parseJson(c, createPersonSchema);
  const total = await db.select({ n: count() }).from(people).get();
  const person = {
    id: newId(),
    name: input.name,
    token: randomToken(),
    color: input.color ?? PERSON_COLORS[(total?.n ?? 0) % PERSON_COLORS.length]!,
    active: true,
    createdAt: Date.now(),
  };
  await db.insert(people).values(person);
  return c.json({ person: person satisfies AdminPerson }, 201);
});

adminRoutes.patch("/people/:id", async (c) => {
  const db = c.var.db;
  const id = c.req.param("id");
  const input = await parseJson(c, updatePersonSchema);
  await getPersonOr404(db, id);
  await db.update(people).set(input).where(eq(people.id, id));
  return c.json({ person: await getPersonOr404(db, id) });
});

adminRoutes.post("/people/:id/rotate-token", async (c) => {
  const db = c.var.db;
  const id = c.req.param("id");
  await getPersonOr404(db, id);
  await db.update(people).set({ token: randomToken() }).where(eq(people.id, id));
  return c.json({ person: await getPersonOr404(db, id) });
});

adminRoutes.delete("/people/:id", async (c) => {
  const db = c.var.db;
  const id = c.req.param("id");
  await getPersonOr404(db, id);
  const used = await db
    .select({ id: assignments.id })
    .from(assignments)
    .where(or(eq(assignments.giverId, id), eq(assignments.receiverId, id)))
    .get();
  if (used) fail(409, "They're part of a draw, so they can't be deleted. Deactivate them instead.");
  await db.delete(people).where(eq(people.id, id));
  return c.json({ ok: true });
});

// Looks (themes)

adminRoutes.get("/looks", async (c) => c.json({ looks: await listLooks(c.var.db) }));

adminRoutes.post("/looks", async (c) => {
  const db = c.var.db;
  const input = await parseJson(c, lookInputSchema);
  const id = newId();
  await db.insert(looks).values({ id, ...input, createdAt: Date.now() });
  return c.json(
    { look: toLook((await db.select().from(looks).where(eq(looks.id, id)).get())!) },
    201,
  );
});

adminRoutes.patch("/looks/:id", async (c) => {
  const db = c.var.db;
  const input = await parseJson(c, lookInputSchema);
  const id = c.req.param("id");
  if (!(await lookExists(db, id))) fail(404, "Theme not found");
  await db.update(looks).set(input).where(eq(looks.id, id));
  return c.json({ look: toLook((await db.select().from(looks).where(eq(looks.id, id)).get())!) });
});

adminRoutes.delete("/looks/:id", async (c) => {
  const db = c.var.db;
  const id = c.req.param("id");
  if (id === DEFAULT_LOOK_ID)
    fail(409, "The Default theme can't be deleted (you can still edit it).");
  if (!(await lookExists(db, id))) fail(404, "Theme not found");
  // Rounds using it go back to Default.
  await db.batch([
    db.update(rounds).set({ look: DEFAULT_LOOK_ID }).where(eq(rounds.look, id)),
    db.delete(looks).where(eq(looks.id, id)),
  ]);
  return c.json({ ok: true });
});

// Rounds

adminRoutes.get("/rounds", async (c) => c.json({ rounds: await listRounds(c.var.db) }));

adminRoutes.post("/rounds", async (c) => {
  const db = c.var.db;
  const input = await parseJson(c, createRoundSchema);
  if (!(await lookExists(db, input.look))) fail(400, "That theme doesn't exist.");
  if (await getOpenRound(db)) fail(409, "Close the current round before starting a new one.");
  const id = newId();
  await db.insert(rounds).values({ id, ...input, status: "draft", createdAt: Date.now() });
  return c.json({ round: await getAdminRound(db, id) }, 201);
});

adminRoutes.patch("/rounds/:id", async (c) => {
  const db = c.var.db;
  const changes = await parseJson(c, updateRoundSchema);
  if (changes.look && !(await lookExists(db, changes.look))) fail(400, "That theme doesn't exist.");
  const round = await getRoundOr404(db, c.req.param("id"));
  if (round.status === "closed") fail(409, "Past rounds can't be edited.");
  const drawDate = changes.drawDate ?? round.drawDate;
  const exchangeDate = changes.exchangeDate ?? round.exchangeDate;
  if (drawDate && drawDate > exchangeDate) {
    fail(400, "The drawing day must be on or before the exchange day.");
  }
  await db.update(rounds).set(changes).where(eq(rounds.id, round.id));
  return c.json({ round: await getAdminRound(db, round.id) });
});

adminRoutes.post("/rounds/:id/draw", async (c) => {
  const db = c.var.db;
  const round = await getRoundOr404(db, c.req.param("id"));
  if (round.status !== "draft" && round.status !== "scheduled") {
    fail(409, "This round has already been drawn.");
  }
  const repeats = await performDraw(db, round);
  const body: DrawResponse = { round: await getAdminRound(db, round.id), repeats };
  return c.json(body);
});

adminRoutes.post("/rounds/:id/redraw", async (c) => {
  const db = c.var.db;
  const { force } = await parseJson(c, redrawSchema);
  const round = await getRoundOr404(db, c.req.param("id"));
  if (round.status !== "drawn" && round.status !== "exchange") {
    fail(409, "Only a drawn round can be re-drawn.");
  }
  const repeats = await performDraw(db, round, { redraw: true, force });
  const body: DrawResponse = { round: await getAdminRound(db, round.id), repeats };
  return c.json(body);
});

// Schedule: the round stays "coming soon", and names are drawn automatically at 9am (UAE time) on
// its drawing day, as long as at least 3 people are joining by then (see lib/schedule.ts).
adminRoutes.post("/rounds/:id/schedule", async (c) => {
  const db = c.var.db;
  const round = await getRoundOr404(db, c.req.param("id"));
  if (round.status !== "draft") fail(409, "Only a draft round can be scheduled.");
  if (!round.drawDate) fail(409, "Set a drawing day first, so it knows when to draw.");
  await db.update(rounds).set({ status: "scheduled" }).where(eq(rounds.id, round.id));
  return c.json({ round: await getAdminRound(db, round.id) });
});

adminRoutes.post("/rounds/:id/unschedule", async (c) => {
  const db = c.var.db;
  const round = await getRoundOr404(db, c.req.param("id"));
  if (round.status !== "scheduled") fail(409, "This round isn't scheduled.");
  await db.update(rounds).set({ status: "draft" }).where(eq(rounds.id, round.id));
  return c.json({ round: await getAdminRound(db, round.id) });
});

// Back to draft: an active round's pairings are deleted and links show "coming soon" again, with
// joining and skipping open. Everyone's joining/skipping answers are kept, so it can simply be
// drawn again (with any changes) later.
adminRoutes.post("/rounds/:id/undraw", async (c) => {
  const db = c.var.db;
  const round = await getRoundOr404(db, c.req.param("id"));
  if (round.status !== "drawn") fail(409, "Only an active round can go back to draft.");
  await db.batch([
    db.delete(assignments).where(eq(assignments.roundId, round.id)),
    db.update(rounds).set({ status: "draft" }).where(eq(rounds.id, round.id)),
  ]);
  return c.json({ round: await getAdminRound(db, round.id) });
});

adminRoutes.post("/rounds/:id/close", async (c) => {
  const db = c.var.db;
  const round = await getRoundOr404(db, c.req.param("id"));
  if (round.status === "closed") fail(409, "This round is already closed.");
  await db.update(rounds).set({ status: "closed" }).where(eq(rounds.id, round.id));
  return c.json({ round: await getAdminRound(db, round.id) });
});

adminRoutes.delete("/rounds/:id", async (c) => {
  const db = c.var.db;
  const round = await getRoundOr404(db, c.req.param("id"));
  await db.batch([
    db.delete(rsvps).where(eq(rsvps.roundId, round.id)),
    db.delete(assignments).where(eq(assignments.roundId, round.id)),
    db.delete(rounds).where(eq(rounds.id, round.id)),
  ]);
  return c.json({ ok: true });
});

adminRoutes.get("/rounds/:id/rsvps", async (c) => {
  const db = c.var.db;
  const round = await getRoundOr404(db, c.req.param("id"));
  // Every active person, plus their answer for this round if they've given one.
  const rows = await db
    .select({
      id: people.id,
      name: people.name,
      color: people.color,
      token: people.token,
      joining: rsvps.joining,
    })
    .from(people)
    .leftJoin(rsvps, and(eq(rsvps.personId, people.id), eq(rsvps.roundId, round.id)))
    .where(eq(people.active, true))
    .orderBy(asc(people.name));

  const body: AdminRsvps = { joining: [], skipping: [], noAnswer: [] };
  for (const { joining, ...person } of rows) {
    (joining === null ? body.noAnswer : joining ? body.joining : body.skipping).push(person);
  }
  return c.json(body);
});

adminRoutes.get("/rounds/:id/assignments", async (c) => {
  const db = c.var.db;
  const round = await getRoundOr404(db, c.req.param("id"));
  const giver = alias(people, "giver");
  const receiver = alias(people, "receiver");
  const rows = await db
    .select({
      giverId: giver.id,
      giverName: giver.name,
      giverColor: giver.color,
      giverToken: giver.token,
      receiverId: receiver.id,
      receiverName: receiver.name,
      receiverColor: receiver.color,
      pickedAt: assignments.pickedAt,
      redrawMarked: assignments.redrawMarked,
    })
    .from(assignments)
    .innerJoin(giver, eq(assignments.giverId, giver.id))
    .innerJoin(receiver, eq(assignments.receiverId, receiver.id))
    .where(eq(assignments.roundId, round.id))
    .orderBy(asc(giver.name));

  const list: AdminAssignment[] = rows.map((r) => ({
    giver: { id: r.giverId, name: r.giverName, color: r.giverColor, token: r.giverToken },
    receiver: { id: r.receiverId, name: r.receiverName, color: r.receiverColor },
    pickedAt: r.pickedAt,
    redrawMarked: r.redrawMarked,
  }));
  return c.json({ assignments: list });
});

/**
 * Marks (or unmarks) one person for a redraw in a drawn round: their link then shows the parcel
 * table again, and their next pick swaps them with someone who hasn't picked yet.
 */
adminRoutes.patch("/rounds/:id/assignments/:personId", async (c) => {
  const db = c.var.db;
  const { marked } = await parseJson(c, redrawMarkSchema);
  const round = await getRoundOr404(db, c.req.param("id"));
  if (round.status !== "drawn" && round.status !== "exchange") {
    fail(409, "Redraws only work while the round is active.");
  }
  const all = await db.select().from(assignments).where(eq(assignments.roundId, round.id));
  const mine = all.find((a) => a.giverId === c.req.param("personId"));
  if (!mine) fail(404, "That person isn't in this round's draw.");
  if (marked) {
    if (!mine.pickedAt)
      fail(409, "They haven't opened their parcel yet, so there's nothing to redraw.");
    if (!all.some((a) => a.id !== mine.id && a.pickedAt === null)) {
      fail(409, "Everyone else has opened their parcel, so there's nobody to swap with.");
    }
  }
  await db.update(assignments).set({ redrawMarked: marked }).where(eq(assignments.id, mine.id));
  return c.json({ redrawMarked: marked });
});
