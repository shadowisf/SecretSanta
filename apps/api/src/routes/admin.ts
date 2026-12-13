import { and, asc, count, desc, eq, ne, or } from "drizzle-orm";
import type { Context } from "hono";
import { alias } from "drizzle-orm/sqlite-core";
import { Hono } from "hono";
import {
  createAdminSchema,
  createGroupSchema,
  createPersonSchema,
  newLookSchema,
  permissionsSchema,
  withDefaults,
  updateAdminSchema,
  type AdminAccount,
  createRoundSchema,
  DEFAULT_LOOK_ID,
  lookInputSchema,
  loginSchema,
  SUPER_ADMIN_USERNAME,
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
import {
  admins,
  assignments,
  giftPhotos,
  looks,
  groups,
  people,
  rounds,
  rsvps,
} from "../db/schema";
import type { AppEnv } from "../env";
import { newId, randomToken, timingSafeEqualStrings } from "../lib/crypto";
import { fail, parseJson } from "../lib/http";
import { clearFailedLogins, isLoginBlocked, recordFailedLogin } from "../lib/rateLimit";
import { listLooks, lookExists, toLook } from "../lib/looks";
import { adminMay, getPermissions, requirePermission, savePermissions } from "../lib/permissions";
import { hashPassword, verifyPassword, wasteTime } from "../lib/passwords";
import { photoResponse } from "../lib/photos";
import { getAdminRound, getOpenRound, getRoundOr404, listRounds, performDraw } from "../lib/rounds";
import { assertGroup, groupScope, requireSuper, targetGroup } from "../lib/access";
import {
  adminPasswordKey,
  devAutoLogin,
  endSession,
  requireAdmin,
  startSession,
  SUPER_ADMIN,
  type AdminIdentity,
} from "../lib/session";

export const adminRoutes = new Hono<AppEnv>();

// ---- Auth (no session needed) ----

adminRoutes.post("/login", async (c) => {
  const db = c.var.db;
  const ip = c.req.header("CF-Connecting-IP") ?? "unknown";
  const now = Date.now();

  if (await isLoginBlocked(db, ip, now)) {
    fail(429, "Too many wrong passwords. Try again in 15 minutes.");
  }
  const { username, password } = await parseJson(c, loginSchema);
  const expected = c.env.ADMIN_PASSWORD;
  if (!expected) fail(500, "The server isn't configured yet (missing ADMIN_PASSWORD)");
  const secret = c.env.SESSION_SECRET ?? "";

  // The Super Admin is "santa" with ADMIN_PASSWORD; each admin has their own username and password.
  let who: AdminIdentity | null = null;
  const name = username.toLowerCase();
  if (name === SUPER_ADMIN_USERNAME) {
    if (await timingSafeEqualStrings(password, expected)) who = SUPER_ADMIN;
  } else {
    const admin = await db.select().from(admins).where(eq(admins.username, name)).get();
    if (!admin) {
      await wasteTime(secret, password); // same work either way, so usernames can't be probed
    } else if (admin.passwordHash && admin.passwordSalt) {
      if (
        await verifyPassword(secret, password, {
          passwordHash: admin.passwordHash,
          passwordSalt: admin.passwordSalt,
        })
      ) {
        who = { role: "admin", adminId: admin.id, groupId: admin.groupId, name: admin.name };
      }
    } else if (admin.passwordKey) {
      // Made before usernames: check the older keyed hash once, then switch to the salted one.
      if (await timingSafeEqualStrings(await adminPasswordKey(c, password), admin.passwordKey)) {
        await db
          .update(admins)
          .set({ ...(await hashPassword(secret, password)), passwordKey: null })
          .where(eq(admins.id, admin.id));
        who = { role: "admin", adminId: admin.id, groupId: admin.groupId, name: admin.name };
      }
    }
  }
  if (!who) {
    await recordFailedLogin(db, ip, now);
    fail(401, "That username or password isn't right.");
  }
  await clearFailedLogins(db, ip);
  await startSession(c, who);
  return c.json({ ok: true });
});

adminRoutes.post("/logout", (c) => {
  endSession(c);
  return c.json({ ok: true });
});

// ---- Everything below needs an admin session ----

adminRoutes.use("*", requireAdmin);

adminRoutes.get("/session", async (c) => {
  const who = c.var.admin;
  const visible = await c.var.db
    .select({ id: groups.id, name: groups.name })
    .from(groups)
    .where(who.role === "admin" ? eq(groups.id, who.groupId!) : undefined)
    .orderBy(asc(groups.createdAt));
  return c.json({
    ok: true,
    devAutoLogin: devAutoLogin(c),
    role: who.role,
    name: who.name,
    groupId: who.groupId,
    groups: visible,
    permissions: await getPermissions(c.var.db),
  } satisfies SessionResponse);
});

// Permissions: what admins and givers may do (the Super Admin sets them; everyone can read them,
// so the admin screens can hide what isn't allowed)

adminRoutes.get("/permissions", async (c) =>
  c.json({ permissions: await getPermissions(c.var.db) }),
);

adminRoutes.put("/permissions", async (c) => {
  requireSuper(c);
  const permissions = withDefaults(await parseJson(c, permissionsSchema));
  await savePermissions(c.var.db, permissions);
  return c.json({ permissions });
});

// Groups and admin accounts (Super Admin only)

adminRoutes.post("/groups", async (c) => {
  requireSuper(c);
  const { name } = await parseJson(c, createGroupSchema);
  const id = newId();
  await c.var.db.insert(groups).values({ id, name, createdAt: Date.now() });
  return c.json({ group: { id, name } }, 201);
});

adminRoutes.patch("/groups/:id", async (c) => {
  requireSuper(c);
  const { name } = await parseJson(c, createGroupSchema);
  const id = c.req.param("id");
  await c.var.db.update(groups).set({ name }).where(eq(groups.id, id));
  return c.json({ group: { id, name } });
});

/** A "that value already exists" database error (Drizzle wraps D1's in `cause`). */
const isUniqueError = (err: unknown) =>
  /UNIQUE/i.test(`${String(err)} ${String((err as { cause?: unknown })?.cause ?? "")}`);

const adminAccountColumns = {
  id: admins.id,
  name: admins.name,
  username: admins.username,
  groupId: admins.groupId,
  createdAt: admins.createdAt,
};

adminRoutes.get("/admins", async (c) => {
  requireSuper(c);
  const list: AdminAccount[] = await c.var.db
    .select(adminAccountColumns)
    .from(admins)
    .orderBy(asc(admins.createdAt));
  return c.json({ admins: list });
});

adminRoutes.post("/admins", async (c) => {
  requireSuper(c);
  const db = c.var.db;
  const input = await parseJson(c, createAdminSchema);
  const groupId = await targetGroup(c, input.groupId);
  const id = newId();
  try {
    await db.insert(admins).values({
      id,
      name: input.name,
      username: input.username,
      groupId,
      ...(await hashPassword(c.env.SESSION_SECRET ?? "", input.password)),
      createdAt: Date.now(),
    });
  } catch (err) {
    if (isUniqueError(err)) fail(409, "That username is taken. Pick another one.");
    throw err;
  }
  const admin = await db.select(adminAccountColumns).from(admins).where(eq(admins.id, id)).get();
  return c.json({ admin }, 201);
});

adminRoutes.patch("/admins/:id", async (c) => {
  requireSuper(c);
  const db = c.var.db;
  const id = c.req.param("id");
  const input = await parseJson(c, updateAdminSchema);
  const changes: Partial<typeof admins.$inferInsert> = {};
  if (input.name) changes.name = input.name;
  if (input.username) changes.username = input.username;
  if (input.password) {
    Object.assign(changes, await hashPassword(c.env.SESSION_SECRET ?? "", input.password), {
      passwordKey: null,
    });
  }
  try {
    await db.update(admins).set(changes).where(eq(admins.id, id));
  } catch (err) {
    if (isUniqueError(err)) fail(409, "That username is taken. Pick another one.");
    throw err;
  }
  const admin = await db.select(adminAccountColumns).from(admins).where(eq(admins.id, id)).get();
  if (!admin) fail(404, "Admin not found");
  return c.json({ admin });
});

adminRoutes.delete("/admins/:id", async (c) => {
  requireSuper(c);
  await c.var.db.delete(admins).where(eq(admins.id, c.req.param("id")));
  return c.json({ ok: true });
});

// People

const personColumns = {
  id: people.id,
  groupId: people.groupId,
  name: people.name,
  token: people.token,
  color: people.color,
  active: people.active,
  createdAt: people.createdAt,
};

async function getPersonOr404(c: Context<AppEnv>, id: string): Promise<AdminPerson> {
  const person = await c.var.db.select(personColumns).from(people).where(eq(people.id, id)).get();
  if (!person) fail(404, "Person not found");
  assertGroup(c, person.groupId, "That person");
  return person;
}

adminRoutes.get("/people", async (c) => {
  const group = groupScope(c);
  const list: AdminPerson[] = await c.var.db
    .select(personColumns)
    .from(people)
    .where(group ? eq(people.groupId, group) : undefined)
    .orderBy(asc(people.createdAt));
  return c.json({ people: list });
});

adminRoutes.get("/people/:id", async (c) => {
  const db = c.var.db;
  const person = await getPersonOr404(c, c.req.param("id"));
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
  const open = await getOpenRound(db, person.groupId);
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
  await requirePermission(c, "managePeople");
  const db = c.var.db;
  const input = await parseJson(c, createPersonSchema);
  const groupId = await targetGroup(c, input.groupId);
  const total = await db.select({ n: count() }).from(people).get();
  const person = {
    id: newId(),
    groupId,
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
  await requirePermission(c, "managePeople");
  const db = c.var.db;
  const id = c.req.param("id");
  const input = await parseJson(c, updatePersonSchema);
  await getPersonOr404(c, id);
  await db.update(people).set(input).where(eq(people.id, id));
  return c.json({ person: await getPersonOr404(c, id) });
});

adminRoutes.post("/people/:id/rotate-token", async (c) => {
  await requirePermission(c, "managePeople");
  const db = c.var.db;
  const id = c.req.param("id");
  await getPersonOr404(c, id);
  await db.update(people).set({ token: randomToken() }).where(eq(people.id, id));
  return c.json({ person: await getPersonOr404(c, id) });
});

adminRoutes.delete("/people/:id", async (c) => {
  await requirePermission(c, "deletePeople");
  const db = c.var.db;
  const id = c.req.param("id");
  await getPersonOr404(c, id);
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

/** Who's credited for a theme: "Santa" for the Super Admin, otherwise the admin's name. */
const authorName = (c: Context<AppEnv>) =>
  c.var.admin.role === "super" ? "Santa" : c.var.admin.name;

adminRoutes.get("/looks", async (c) => c.json({ looks: await listLooks(c.var.db) }));

adminRoutes.post("/looks", async (c) => {
  await requirePermission(c, "manageThemes");
  const db = c.var.db;
  const { groupId: requested, ...input } = await parseJson(c, newLookSchema);
  // Every theme is visible to and usable by everyone. An admin's themes are marked as their
  // group's, which only decides who may edit or delete them; the Super Admin's belong to no group.
  void requested;
  const groupId = c.var.admin.role === "super" ? null : c.var.admin.groupId!;
  const id = newId();
  await db
    .insert(looks)
    .values({ id, groupId, author: authorName(c), ...input, createdAt: Date.now() });
  return c.json(
    { look: toLook((await db.select().from(looks).where(eq(looks.id, id)).get())!) },
    201,
  );
});

adminRoutes.patch("/looks/:id", async (c) => {
  await requirePermission(c, "manageThemes");
  const db = c.var.db;
  const input = await parseJson(c, lookInputSchema);
  const id = c.req.param("id");
  const existing = await db.select().from(looks).where(eq(looks.id, id)).get();
  if (!existing) fail(404, "Theme not found");
  if (c.var.admin.role === "admin" && existing.groupId !== c.var.admin.groupId) {
    // An admin editing a theme their group didn't make (a starter, or another group's) gets their
    // own copy, so nobody else's look changes; their rounds using it switch to the copy. The copy
    // is visible to everyone too.
    const copyId = newId();
    const groupId = c.var.admin.groupId!;
    await db.batch([
      db
        .insert(looks)
        .values({ id: copyId, groupId, author: authorName(c), ...input, createdAt: Date.now() }),
      db
        .update(rounds)
        .set({ look: copyId })
        .where(and(eq(rounds.look, id), eq(rounds.groupId, groupId))),
    ]);
    return c.json({
      look: toLook((await db.select().from(looks).where(eq(looks.id, copyId)).get())!),
    });
  }
  await db.update(looks).set(input).where(eq(looks.id, id));
  return c.json({ look: toLook((await db.select().from(looks).where(eq(looks.id, id)).get())!) });
});

adminRoutes.delete("/looks/:id", async (c) => {
  await requirePermission(c, "deleteThemes");
  const db = c.var.db;
  const id = c.req.param("id");
  if (id === DEFAULT_LOOK_ID)
    fail(409, "The Default theme can't be deleted (you can still edit it).");
  const existing = await db.select().from(looks).where(eq(looks.id, id)).get();
  if (!existing) fail(404, "Theme not found");
  if (c.var.admin.role === "admin") {
    // Admins can remove only their own group's themes, and not while another group uses one.
    if (existing.groupId !== c.var.admin.groupId) {
      fail(403, "You can only delete themes your group made.");
    }
    const usedElsewhere = await db
      .select({ id: rounds.id })
      .from(rounds)
      .where(and(eq(rounds.look, id), ne(rounds.groupId, c.var.admin.groupId!)))
      .get();
    if (usedElsewhere) fail(409, "Another group is using this theme, so it can't be deleted.");
  }
  // Rounds using it go back to Default.
  await db.batch([
    db.update(rounds).set({ look: DEFAULT_LOOK_ID }).where(eq(rounds.look, id)),
    db.delete(looks).where(eq(looks.id, id)),
  ]);
  return c.json({ ok: true });
});

// Rounds

adminRoutes.get("/rounds", async (c) =>
  c.json({ rounds: await listRounds(c.var.db, groupScope(c)) }),
);

/** A round this admin may touch (another group's rounds don't exist for them). */
async function roundFor(c: Context<AppEnv>, id: string) {
  const round = await getRoundOr404(c.var.db, id);
  assertGroup(c, round.groupId, "That round");
  return round;
}

adminRoutes.post("/rounds", async (c) => {
  await requirePermission(c, "manageRounds");
  const db = c.var.db;
  const { groupId: requested, ...input } = await parseJson(c, createRoundSchema);
  const groupId = await targetGroup(c, requested);
  if (!(await lookExists(db, input.look))) fail(400, "That theme doesn't exist.");
  if (await getOpenRound(db, groupId)) {
    fail(409, "Close this group's current round before starting a new one.");
  }
  const id = newId();
  await db.insert(rounds).values({ id, groupId, ...input, status: "draft", createdAt: Date.now() });
  return c.json({ round: await getAdminRound(db, id) }, 201);
});

adminRoutes.patch("/rounds/:id", async (c) => {
  await requirePermission(c, "manageRounds");
  const db = c.var.db;
  const changes = await parseJson(c, updateRoundSchema);
  const round = await roundFor(c, c.req.param("id"));
  if (changes.look && !(await lookExists(db, changes.look))) {
    fail(400, "That theme doesn't exist.");
  }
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
  await requirePermission(c, "drawRounds");
  const db = c.var.db;
  const round = await roundFor(c, c.req.param("id"));
  if (round.status !== "draft" && round.status !== "scheduled") {
    fail(409, "This round has already been drawn.");
  }
  const repeats = await performDraw(db, round);
  const body: DrawResponse = { round: await getAdminRound(db, round.id), repeats };
  return c.json(body);
});

adminRoutes.post("/rounds/:id/redraw", async (c) => {
  await requirePermission(c, "drawRounds");
  const db = c.var.db;
  const { force } = await parseJson(c, redrawSchema);
  const round = await roundFor(c, c.req.param("id"));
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
  await requirePermission(c, "drawRounds");
  const db = c.var.db;
  const round = await roundFor(c, c.req.param("id"));
  if (round.status !== "draft") fail(409, "Only a draft round can be scheduled.");
  if (!round.drawDate) fail(409, "Set a drawing day first, so it knows when to draw.");
  await db.update(rounds).set({ status: "scheduled" }).where(eq(rounds.id, round.id));
  return c.json({ round: await getAdminRound(db, round.id) });
});

adminRoutes.post("/rounds/:id/unschedule", async (c) => {
  await requirePermission(c, "drawRounds");
  const db = c.var.db;
  const round = await roundFor(c, c.req.param("id"));
  if (round.status !== "scheduled") fail(409, "This round isn't scheduled.");
  await db.update(rounds).set({ status: "draft" }).where(eq(rounds.id, round.id));
  return c.json({ round: await getAdminRound(db, round.id) });
});

// Back to draft: an active round's pairings are deleted and links show "coming soon" again, with
// joining and skipping open. Everyone's joining/skipping answers are kept, so it can simply be
// drawn again (with any changes) later.
adminRoutes.post("/rounds/:id/undraw", async (c) => {
  await requirePermission(c, "drawRounds");
  const db = c.var.db;
  const round = await roundFor(c, c.req.param("id"));
  if (round.status !== "drawn") fail(409, "Only an active round can go back to draft.");
  await db.batch([
    db.delete(giftPhotos).where(eq(giftPhotos.roundId, round.id)),
    db.delete(assignments).where(eq(assignments.roundId, round.id)),
    db.update(rounds).set({ status: "draft" }).where(eq(rounds.id, round.id)),
  ]);
  return c.json({ round: await getAdminRound(db, round.id) });
});

adminRoutes.post("/rounds/:id/close", async (c) => {
  await requirePermission(c, "drawRounds");
  const db = c.var.db;
  const round = await roundFor(c, c.req.param("id"));
  if (round.status === "closed") fail(409, "This round is already closed.");
  await db.update(rounds).set({ status: "closed" }).where(eq(rounds.id, round.id));
  return c.json({ round: await getAdminRound(db, round.id) });
});

adminRoutes.delete("/rounds/:id", async (c) => {
  await requirePermission(c, "deleteRounds");
  const db = c.var.db;
  const round = await roundFor(c, c.req.param("id"));
  await db.batch([
    db.delete(rsvps).where(eq(rsvps.roundId, round.id)),
    db.delete(giftPhotos).where(eq(giftPhotos.roundId, round.id)),
    db.delete(assignments).where(eq(assignments.roundId, round.id)),
    db.delete(rounds).where(eq(rounds.id, round.id)),
  ]);
  return c.json({ ok: true });
});

adminRoutes.get("/rounds/:id/rsvps", async (c) => {
  const db = c.var.db;
  const round = await roundFor(c, c.req.param("id"));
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
  const round = await roundFor(c, c.req.param("id"));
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
      photoAt: giftPhotos.updatedAt,
    })
    .from(assignments)
    .innerJoin(giver, eq(assignments.giverId, giver.id))
    .innerJoin(receiver, eq(assignments.receiverId, receiver.id))
    .leftJoin(
      giftPhotos,
      and(eq(giftPhotos.roundId, assignments.roundId), eq(giftPhotos.giverId, giver.id)),
    )
    .where(eq(assignments.roundId, round.id))
    .orderBy(asc(giver.name));

  const [seeMatches, seePhotos] = [await adminMay(c, "seeMatches"), await adminMay(c, "seePhotos")];
  const list: AdminAssignment[] = rows.map((r) => ({
    giver: { id: r.giverId, name: r.giverName, color: r.giverColor, token: r.giverToken },
    receiver: seeMatches
      ? { id: r.receiverId, name: r.receiverName, color: r.receiverColor }
      : null,
    pickedAt: r.pickedAt,
    redrawMarked: r.redrawMarked,
    hasPhoto: seePhotos && r.photoAt !== null,
  }));
  return c.json({ assignments: list });
});

// The organizer sees gift photos as they come in.
adminRoutes.get("/rounds/:id/photos/:personId", async (c) => {
  await requirePermission(c, "seePhotos");
  const db = c.var.db;
  const photo = await db
    .select({ mime: giftPhotos.mime, data: giftPhotos.data })
    .from(giftPhotos)
    .where(
      and(
        eq(giftPhotos.roundId, c.req.param("id")),
        eq(giftPhotos.giverId, c.req.param("personId")),
      ),
    )
    .get();
  if (!photo) fail(404, "No photo for them yet.");
  return photoResponse(photo);
});

/**
 * Marks (or unmarks) one person for a redraw in a drawn round: their link then shows the parcel
 * table again, and their next pick swaps them with someone who hasn't picked yet.
 */
adminRoutes.patch("/rounds/:id/assignments/:personId", async (c) => {
  await requirePermission(c, "drawRounds");
  const db = c.var.db;
  const { marked } = await parseJson(c, redrawMarkSchema);
  const round = await roundFor(c, c.req.param("id"));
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
