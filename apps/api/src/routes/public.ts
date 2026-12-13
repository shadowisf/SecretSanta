import { and, asc, count, desc, eq, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { Hono } from "hono";
import {
  rsvpSchema,
  secureRandomInt,
  TOKEN_PATTERN,
  type GalleryResponse,
  type MeResponse,
  type PickResponse,
  type Receiver,
  type RsvpResponse,
  type RsvpStatus,
} from "@santa/shared";
import { assignments, giftPhotos, people, rounds, rsvps } from "../db/schema";
import type { AppEnv, Db } from "../env";
import { newId } from "../lib/crypto";
import { fail, parseJson } from "../lib/http";
import { lookOrDefault } from "../lib/looks";
import { getPermissions } from "../lib/permissions";
import { photoResponse, readPhoto } from "../lib/photos";
import { getDrawnRound, getOpenRound } from "../lib/rounds";

export const publicRoutes = new Hono<AppEnv>();

const UNKNOWN_LINK =
  "We couldn't find that Secret Santa link. Double-check the link you were sent, or ask the organizer for a new one.";

async function rsvpFor(db: Db, roundId: string, personId: string): Promise<RsvpStatus | null> {
  const row = await db
    .select({ joining: rsvps.joining })
    .from(rsvps)
    .where(and(eq(rsvps.roundId, roundId), eq(rsvps.personId, personId)))
    .get();
  return row ? (row.joining ? "joining" : "skipping") : null;
}

async function personByToken(db: Db, token: string) {
  if (!TOKEN_PATTERN.test(token)) fail(404, UNKNOWN_LINK);
  const person = await db.select().from(people).where(eq(people.token, token)).get();
  if (!person) fail(404, UNKNOWN_LINK);
  return person;
}

function myAssignment(db: Db, roundId: string, personId: string) {
  return db
    .select()
    .from(assignments)
    .where(and(eq(assignments.roundId, roundId), eq(assignments.giverId, personId)))
    .get();
}

type AssignmentRow = typeof assignments.$inferSelect;

/**
 * A redraw for someone the organizer marked: swap matches with a random person who hasn't opened
 * their parcel (so nobody who has seen their giftee is affected), clear the mark, and return the new
 * giftee. If nobody is left to swap with, they keep their giftee (the mark is still cleared).
 *
 * Safe when several people pick at the same moment: the swap only goes through if, at the instant
 * it's written, both rows are exactly as we read them (see trySwap). Otherwise it's retried on
 * fresh data, so nobody's giftee is ever changed after they've seen it, and no name is handed out
 * twice (the (round, receiver) unique index backs that up as well).
 */
async function redrawSwap(db: Db, roundId: string, mineId: string): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const all = await db.select().from(assignments).where(eq(assignments.roundId, roundId));
    const mine = all.find((a) => a.id === mineId);
    if (!mine) fail(409, "You're not part of this round's draw. Ask the organizer.");
    // Another request for the same person (e.g. a double tap) already did the redraw.
    if (!mine.redrawMarked) return mine.receiverId;

    const receiverOf = new Map(all.map((a) => [a.giverId, a.receiverId]));
    // Swapping with `other`: I give to their giftee, they give to mine. Nobody may get themselves.
    const candidates = all.filter(
      (other) =>
        other.id !== mine.id &&
        other.pickedAt === null &&
        other.receiverId !== mine.giverId &&
        mine.receiverId !== other.giverId,
    );
    if (candidates.length === 0) {
      const kept = await db
        .update(assignments)
        .set({ redrawMarked: false, pickedAt: Date.now() })
        .where(and(eq(assignments.id, mine.id), eq(assignments.redrawMarked, true)))
        .returning({ receiverId: assignments.receiverId })
        .get();
      if (kept) return kept.receiverId;
      continue; // changed under us: look again
    }
    // Prefer swaps that don't leave two people simply giving to each other.
    const noPairs = candidates.filter(
      (other) =>
        receiverOf.get(other.receiverId) !== mine.giverId &&
        receiverOf.get(mine.receiverId) !== other.giverId,
    );
    const pool = noPairs.length > 0 ? noPairs : candidates;
    const other = pool[secureRandomInt(pool.length)]!;
    if (await trySwap(db, mine, other)) return other.receiverId;
  }
  fail(409, ALREADY_PICKED);
}

const ALREADY_PICKED = "This person has already been picked. Please try again.";

/**
 * The last check before a name is shown: nobody else in the round may have the same giftee. The
 * draw and the (round, receiver) unique index already make that impossible, so this should never
 * fire; it's here so that if it ever did, nobody is shown a name someone else also has.
 */
async function assertOnlySanta(db: Db, roundId: string, receiverId: string) {
  const santas = await db
    .select({ n: count() })
    .from(assignments)
    .where(and(eq(assignments.roundId, roundId), eq(assignments.receiverId, receiverId)))
    .get();
  if ((santas?.n ?? 0) !== 1) fail(409, ALREADY_PICKED);
}

/**
 * Swaps two people's giftees in one all-or-nothing batch, but only if both rows are still exactly
 * as read: I'm still marked and still have my giftee; they still haven't picked and still have
 * theirs. Each row is deleted only if it matches, then re-inserted under the same id, so if either
 * changed in the meantime its row is still there, the insert clashes with it and the whole batch
 * is rolled back. Returns false in that case (nothing was changed).
 *
 * (Delete and re-insert rather than update in place: an in-place swap would briefly give one
 * person two Santas, which the (round, receiver) unique index rejects.)
 */
async function trySwap(db: Db, mine: AssignmentRow, other: AssignmentRow): Promise<boolean> {
  try {
    await db.batch([
      // Their new giftee needs a new photo (the old one was for someone else).
      db
        .delete(giftPhotos)
        .where(and(eq(giftPhotos.roundId, mine.roundId), eq(giftPhotos.giverId, mine.giverId))),
      db
        .delete(assignments)
        .where(
          and(
            eq(assignments.id, mine.id),
            eq(assignments.receiverId, mine.receiverId),
            eq(assignments.redrawMarked, true),
          ),
        ),
      db
        .delete(assignments)
        .where(
          and(
            eq(assignments.id, other.id),
            eq(assignments.receiverId, other.receiverId),
            isNull(assignments.pickedAt),
          ),
        ),
      db.insert(assignments).values([
        { ...mine, receiverId: other.receiverId, pickedAt: Date.now(), redrawMarked: false },
        { ...other, receiverId: mine.receiverId },
      ]),
    ]);
    return true;
  } catch (err) {
    if (/constraint/i.test(String((err as Error)?.message ?? err))) return false;
    throw err;
  }
}

function myPhoto(db: Db, roundId: string, personId: string) {
  return db
    .select({ mime: giftPhotos.mime, data: giftPhotos.data })
    .from(giftPhotos)
    .where(and(eq(giftPhotos.roundId, roundId), eq(giftPhotos.giverId, personId)))
    .get();
}

/** Whether someone (other than this person) in the round still hasn't opened their gift. */
async function hasUnpickedSanta(db: Db, roundId: string, personId: string) {
  const row = await db
    .select({ id: assignments.id })
    .from(assignments)
    .where(
      and(
        eq(assignments.roundId, roundId),
        isNull(assignments.pickedAt),
        sql`${assignments.receiverId} <> ${personId}`,
      ),
    )
    .get();
  return !!row;
}

async function receiverInfo(db: Db, receiverId: string): Promise<Receiver> {
  const receiver = await db
    .select({ name: people.name, color: people.color })
    .from(people)
    .where(eq(people.id, receiverId))
    .get();
  if (!receiver) fail(500, "Your match could not be found");
  return receiver;
}

/** The open round and this person's assignment in it, or a 409 explaining why they can't act. */
async function requireParticipation(db: Db, person: { id: string; groupId: string }) {
  const personId = person.id;
  const round = await getDrawnRound(db, person.groupId);
  if (!round) fail(409, "There's no Secret Santa round open right now.");
  const assignment = await myAssignment(db, round.id, personId);
  if (!assignment) fail(409, "You're not part of this round's draw. Ask the organizer.");
  return { round, assignment };
}

publicRoutes.get("/:token", async (c) => {
  const db = c.var.db;
  const person = await personByToken(db, c.req.param("token"));
  // A draft round shows as "coming soon"; a drawn one is open for picking.
  const round = await getOpenRound(db, person.groupId);

  const body: MeResponse = {
    person: { name: person.name, color: person.color },
    round: null,
    participating: false,
    participantCount: 0,
    hasPicked: false,
    receiver: null,
    rsvp: null,
    canRsvp: false,
    canJoinLate: false,
    hasPhoto: false,
    can: { sharePhotos: true, seeGallery: true, seeIdeas: true },
  };
  const { giver } = await getPermissions(db);
  body.can = {
    sharePhotos: giver.sharePhotos,
    seeGallery: giver.seeGallery,
    seeIdeas: giver.seeIdeas,
  };
  if (!round) return c.json(body);

  body.round = {
    id: round.id,
    label: round.label,
    theme: round.theme,
    budget: round.budget,
    exchangeDate: round.exchangeDate,
    drawDate: round.drawDate,
    look: await lookOrDefault(db, round.look),
    // Scheduled rounds still read as "coming soon"; the exchange day is still open for picking.
    status: round.status === "drawn" || round.status === "exchange" ? "drawn" : "draft",
  };
  // Before the draw nobody has a match yet: just their joining/skipping answer.
  if (round.status === "draft" || round.status === "scheduled") {
    body.canRsvp = person.active;
    body.rsvp = await rsvpFor(db, round.id, person.id);
    return c.json(body);
  }

  const [assignment, total] = await Promise.all([
    myAssignment(db, round.id, person.id),
    db.select({ n: count() }).from(assignments).where(eq(assignments.roundId, round.id)).get(),
  ]);

  body.participantCount = total?.n ?? 0;
  body.participating = !!assignment;
  if (assignment) {
    body.hasPhoto = !!(await myPhoto(db, round.id, person.id));
  }
  // Never answered before the draw: they can still join, while someone is still waiting to pick.
  if (!assignment && person.active && !(await rsvpFor(db, round.id, person.id))) {
    body.canJoinLate = giver.joinLate && (await hasUnpickedSanta(db, round.id, person.id));
  }
  // Marked for a redraw: show the parcel table again, as if they hadn't picked yet.
  if (assignment?.pickedAt && !assignment.redrawMarked) {
    body.hasPicked = true;
    body.receiver = await receiverInfo(db, assignment.receiverId);
  }
  return c.json(body);
});

publicRoutes.post("/:token/pick", async (c) => {
  const db = c.var.db;
  const person = await personByToken(db, c.req.param("token"));
  const { round, assignment } = await requireParticipation(db, person);

  // Marked for a redraw: this pick swaps them with someone who hasn't picked yet.
  if (assignment.redrawMarked) {
    const receiverId = await redrawSwap(db, round.id, assignment.id);
    await assertOnlySanta(db, round.id, receiverId);
    const body: PickResponse = { receiver: await receiverInfo(db, receiverId) };
    return c.json(body);
  }

  // Idempotent: keeps the first pick time if they open the parcel twice. The giftee shown is the
  // one saved at the moment of the pick (read back from the same write), never an earlier read, so
  // a redraw swap landing in between can't make two people see the same name.
  const picked = await db
    .update(assignments)
    .set({ pickedAt: sql`coalesce(${assignments.pickedAt}, ${Date.now()})` })
    .where(eq(assignments.id, assignment.id))
    .returning({ receiverId: assignments.receiverId })
    .get();
  if (!picked) fail(409, "Something changed just now. Please try again.");
  await assertOnlySanta(db, round.id, picked.receiverId);

  const body: PickResponse = { receiver: await receiverInfo(db, picked.receiverId) };
  return c.json(body);
});

// Gift photos: once someone has picked, they can share a photo of the gift they prepared, while
// the round is active or on its exchange day. Everyone sees them from the exchange day on.

publicRoutes.put("/:token/photo", async (c) => {
  const db = c.var.db;
  if (!(await getPermissions(db)).giver.sharePhotos)
    fail(403, "Sharing gift photos is turned off.");
  const person = await personByToken(db, c.req.param("token"));
  const { round, assignment } = await requireParticipation(db, person);
  if (!assignment.pickedAt || assignment.redrawMarked) {
    fail(409, "Open your gift first, then you can share a photo of what you got them.");
  }
  const photo = readPhoto(await c.req.arrayBuffer());
  await db
    .insert(giftPhotos)
    .values({ roundId: round.id, giverId: person.id, ...photo, updatedAt: Date.now() })
    .onConflictDoUpdate({
      target: [giftPhotos.roundId, giftPhotos.giverId],
      set: { ...photo, updatedAt: Date.now() },
    });
  return c.json({ ok: true });
});

publicRoutes.delete("/:token/photo", async (c) => {
  const db = c.var.db;
  const person = await personByToken(db, c.req.param("token"));
  const { round } = await requireParticipation(db, person);
  await db
    .delete(giftPhotos)
    .where(and(eq(giftPhotos.roundId, round.id), eq(giftPhotos.giverId, person.id)));
  return c.json({ ok: true });
});

publicRoutes.get("/:token/photo", async (c) => {
  const db = c.var.db;
  const person = await personByToken(db, c.req.param("token"));
  const { round } = await requireParticipation(db, person);
  const photo = await myPhoto(db, round.id, person.id);
  if (!photo) fail(404, "No photo yet.");
  return photoResponse(photo);
});

/** The round whose photos are shared: one on its exchange day, else the latest past round. */
async function galleryRound(db: Db, groupId: string) {
  return (
    (await db
      .select()
      .from(rounds)
      .where(and(eq(rounds.groupId, groupId), eq(rounds.status, "exchange")))
      .get()) ??
    (await db
      .select()
      .from(rounds)
      .where(and(eq(rounds.groupId, groupId), eq(rounds.status, "closed")))
      .orderBy(desc(rounds.createdAt))
      .get())
  );
}

publicRoutes.get("/:token/gallery", async (c) => {
  const db = c.var.db;
  const token = c.req.param("token");
  const person = await personByToken(db, token); // only for people with a link
  const round = await galleryRound(db, person.groupId);
  const body: GalleryResponse = { round: null, items: [] };
  if (!round || !(await getPermissions(db)).giver.seeGallery) return c.json(body);
  const giver = alias(people, "giver");
  const receiver = alias(people, "receiver");
  const rows = await db
    .select({
      giverId: giver.id,
      giverName: giver.name,
      giverColor: giver.color,
      receiverName: receiver.name,
      receiverColor: receiver.color,
    })
    .from(giftPhotos)
    .innerJoin(
      assignments,
      and(eq(assignments.roundId, giftPhotos.roundId), eq(assignments.giverId, giftPhotos.giverId)),
    )
    .innerJoin(giver, eq(giver.id, giftPhotos.giverId))
    .innerJoin(receiver, eq(receiver.id, assignments.receiverId))
    .where(eq(giftPhotos.roundId, round.id))
    .orderBy(asc(giver.name));
  body.round = { label: round.label, status: round.status === "exchange" ? "exchange" : "closed" };
  body.items = rows.map((r) => ({
    giver: { name: r.giverName, color: r.giverColor },
    receiver: { name: r.receiverName, color: r.receiverColor },
    photo: `/me/${encodeURIComponent(token)}/gallery/${r.giverId}`,
  }));
  return c.json(body);
});

publicRoutes.get("/:token/gallery/:giverId", async (c) => {
  const db = c.var.db;
  const person = await personByToken(db, c.req.param("token"));
  const round = await galleryRound(db, person.groupId);
  if (!round) fail(404, "No photos to show yet.");
  const photo = await myPhoto(db, round.id, c.req.param("giverId"));
  if (!photo) fail(404, "Photo not found.");
  return photoResponse(photo);
});

// Joining after the draw: someone who never answered taps "I'm joining" and goes straight to
// picking. They're fitted into the chain through someone who hasn't opened their gift yet: that
// person now gives to them, and they give to that person's old giftee. Nobody who has already seen
// a name is changed.
publicRoutes.post("/:token/join", async (c) => {
  const db = c.var.db;
  if (!(await getPermissions(db)).giver.joinLate) {
    fail(403, "Joining after the draw is turned off. Ask the organizer.");
  }
  const person = await personByToken(db, c.req.param("token"));
  const round = await getDrawnRound(db, person.groupId);
  if (!round) fail(409, "There's no Secret Santa round open right now.");
  if (!person.active) fail(409, "You're not on the list for this round. Ask the organizer.");
  if (await myAssignment(db, round.id, person.id)) return c.json({ ok: true }); // already in
  if (await rsvpFor(db, round.id, person.id)) {
    fail(409, "You already answered for this round. Ask the organizer to add you.");
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const all = await db.select().from(assignments).where(eq(assignments.roundId, round.id));
    if (all.some((a) => a.giverId === person.id)) return c.json({ ok: true });
    const hosts = all.filter((a) => a.pickedAt === null && a.receiverId !== person.id);
    if (hosts.length === 0) {
      fail(409, "Everyone has already opened their gift, so it's too late to join this round.");
    }
    const host = hosts[secureRandomInt(hosts.length)]!;
    try {
      // All or nothing, and only if the host still hasn't picked and still has the same giftee
      // (otherwise its row is still there, the re-insert clashes, and nothing changes).
      await db.batch([
        db
          .delete(assignments)
          .where(
            and(
              eq(assignments.id, host.id),
              eq(assignments.receiverId, host.receiverId),
              isNull(assignments.pickedAt),
            ),
          ),
        db.insert(assignments).values([
          { ...host, receiverId: person.id },
          {
            id: newId(),
            roundId: round.id,
            giverId: person.id,
            receiverId: host.receiverId,
            pickedAt: null,
            redrawMarked: false,
          },
        ]),
        db
          .insert(rsvps)
          .values({ roundId: round.id, personId: person.id, joining: true, updatedAt: Date.now() })
          .onConflictDoUpdate({
            target: [rsvps.roundId, rsvps.personId],
            set: { joining: true, updatedAt: Date.now() },
          }),
      ]);
      return c.json({ ok: true });
    } catch (err) {
      if (!/constraint/i.test(String((err as Error)?.message ?? err))) throw err;
      // someone picked or joined at the same moment: look again
    }
  }
  fail(409, "Lots of people are picking right now. Please try again in a moment.");
});

publicRoutes.put("/:token/rsvp", async (c) => {
  const db = c.var.db;
  const person = await personByToken(db, c.req.param("token"));
  const { joining } = await parseJson(c, rsvpSchema);
  const round = await getOpenRound(db, person.groupId);
  if (!round) fail(409, "There's no Secret Santa round coming up right now.");
  if (round.status !== "draft" && round.status !== "scheduled") {
    // After the draw, someone who never answered can still say they're skipping (joining goes
    // through POST /join instead, which puts them in the draw).
    const inDraw = await myAssignment(db, round.id, person.id);
    if (joining || inDraw) {
      fail(409, "Names have already been drawn for this round, so it's too late to change.");
    }
  }
  if (!person.active) fail(409, "You're not on the list for this round. Ask the organizer.");

  await db
    .insert(rsvps)
    .values({ roundId: round.id, personId: person.id, joining, updatedAt: Date.now() })
    .onConflictDoUpdate({
      target: [rsvps.roundId, rsvps.personId],
      set: { joining, updatedAt: Date.now() },
    });

  const body: RsvpResponse = { rsvp: joining ? "joining" : "skipping" };
  return c.json(body);
});
