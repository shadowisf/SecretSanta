import { asc, count, eq, or } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { Hono } from "hono";
import {
  createPersonSchema,
  createRoundSchema,
  loginSchema,
  PERSON_COLORS,
  redrawSchema,
  updatePersonSchema,
  type AdminAssignment,
  type AdminPerson,
  type DrawResponse,
  type SessionResponse,
} from "@santa/shared";
import { assignments, hints, people, rounds } from "../db/schema";
import type { AppEnv } from "../env";
import { newId, randomToken, timingSafeEqualStrings } from "../lib/crypto";
import { fail, parseJson } from "../lib/http";
import { clearFailedLogins, isLoginBlocked, recordFailedLogin } from "../lib/rateLimit";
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

// Rounds

adminRoutes.get("/rounds", async (c) => c.json({ rounds: await listRounds(c.var.db) }));

adminRoutes.post("/rounds", async (c) => {
  const db = c.var.db;
  const input = await parseJson(c, createRoundSchema);
  if (await getOpenRound(db)) fail(409, "Close the current round before starting a new one.");
  const id = newId();
  await db.insert(rounds).values({ id, ...input, status: "draft", createdAt: Date.now() });
  return c.json({ round: await getAdminRound(db, id) }, 201);
});

adminRoutes.post("/rounds/:id/draw", async (c) => {
  const db = c.var.db;
  const round = await getRoundOr404(db, c.req.param("id"));
  if (round.status !== "draft") fail(409, "This round has already been drawn.");
  const repeats = await performDraw(db, round);
  const body: DrawResponse = { round: await getAdminRound(db, round.id), repeats };
  return c.json(body);
});

adminRoutes.post("/rounds/:id/redraw", async (c) => {
  const db = c.var.db;
  const { force } = await parseJson(c, redrawSchema);
  const round = await getRoundOr404(db, c.req.param("id"));
  if (round.status !== "drawn") fail(409, "Only a drawn round can be re-drawn.");
  const repeats = await performDraw(db, round, { redraw: true, force });
  const body: DrawResponse = { round: await getAdminRound(db, round.id), repeats };
  return c.json(body);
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
    db.delete(hints).where(eq(hints.roundId, round.id)),
    db.delete(assignments).where(eq(assignments.roundId, round.id)),
    db.delete(rounds).where(eq(rounds.id, round.id)),
  ]);
  return c.json({ ok: true });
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
      receiverId: receiver.id,
      receiverName: receiver.name,
      receiverColor: receiver.color,
      pickedAt: assignments.pickedAt,
    })
    .from(assignments)
    .innerJoin(giver, eq(assignments.giverId, giver.id))
    .innerJoin(receiver, eq(assignments.receiverId, receiver.id))
    .where(eq(assignments.roundId, round.id))
    .orderBy(asc(giver.name));

  const list: AdminAssignment[] = rows.map((r) => ({
    giver: { id: r.giverId, name: r.giverName, color: r.giverColor },
    receiver: { id: r.receiverId, name: r.receiverName, color: r.receiverColor },
    pickedAt: r.pickedAt,
  }));
  return c.json({ assignments: list });
});
