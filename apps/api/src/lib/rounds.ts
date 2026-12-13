import { and, desc, eq, getTableColumns, inArray, isNotNull, lt, ne, sql } from "drizzle-orm";
import { DrawError, drawPairs, type AdminRound } from "@santa/shared";
import { assignments, giftPhotos, people, rounds, rsvps } from "../db/schema";
import type { Db } from "../env";
import { newId } from "./crypto";
import { fail } from "./http";

export type RoundRow = typeof rounds.$inferSelect;

/** D1 allows at most 100 bound parameters per statement; each assignment row binds 5. */
const ASSIGNMENT_INSERT_CHUNK = 15;

const roundWithCounts = {
  ...getTableColumns(rounds),
  joiningCount:
    sql<number>`(SELECT count(*) FROM ${rsvps} WHERE ${rsvps.roundId} = ${rounds.id} AND ${rsvps.joining} = 1)`.mapWith(
      Number,
    ),
  participantCount: sql<number>`count(${assignments.id})`.mapWith(Number),
  pickedCount: sql<number>`count(${assignments.pickedAt})`.mapWith(Number),
};

/** Every round, or one group's (null = all groups, for the Super Admin). */
export async function listRounds(db: Db, groupId: string | null): Promise<AdminRound[]> {
  return db
    .select(roundWithCounts)
    .from(rounds)
    .leftJoin(assignments, eq(assignments.roundId, rounds.id))
    .where(groupId ? eq(rounds.groupId, groupId) : undefined)
    .groupBy(rounds.id)
    .orderBy(desc(rounds.createdAt));
}

export async function getAdminRound(db: Db, id: string): Promise<AdminRound> {
  const round = await db
    .select(roundWithCounts)
    .from(rounds)
    .leftJoin(assignments, eq(assignments.roundId, rounds.id))
    .where(eq(rounds.id, id))
    .groupBy(rounds.id)
    .get();
  if (!round) fail(404, "Round not found");
  return round;
}

export async function getRoundOr404(db: Db, id: string): Promise<RoundRow> {
  const round = await db.select().from(rounds).where(eq(rounds.id, id)).get();
  if (!round) fail(404, "Round not found");
  return round;
}

/** A group's round that is still being set up or played (not past), if any. */
export function getOpenRound(db: Db, groupId: string) {
  return db
    .select()
    .from(rounds)
    .where(
      and(
        eq(rounds.groupId, groupId),
        inArray(rounds.status, ["draft", "scheduled", "drawn", "exchange"]),
      ),
    )
    .orderBy(desc(rounds.createdAt))
    .get();
}

/** The group's round its participants can currently pick in. */
export function getDrawnRound(db: Db, groupId: string) {
  return db
    .select()
    .from(rounds)
    .where(and(eq(rounds.groupId, groupId), inArray(rounds.status, ["drawn", "exchange"])))
    .get();
}

/** Pairs from the most recent earlier round that was drawn, so the new draw can avoid them. */
async function previousPairs(db: Db, round: RoundRow) {
  const previous = await db
    .select({ id: rounds.id })
    .from(rounds)
    .where(
      and(
        ne(rounds.id, round.id),
        eq(rounds.groupId, round.groupId),
        lt(rounds.createdAt, round.createdAt),
        inArray(rounds.status, ["drawn", "exchange", "closed"]),
      ),
    )
    .orderBy(desc(rounds.createdAt))
    .get();
  if (!previous) return [];
  return db
    .select({ giverId: assignments.giverId, receiverId: assignments.receiverId })
    .from(assignments)
    .where(eq(assignments.roundId, previous.id));
}

/**
 * Draws (or re-draws) a round and writes everything in one D1 batch, which runs as a single
 * transaction. On a re-draw without `force`, the delete only happens if nobody has picked yet;
 * if someone picked in the meantime, the inserts hit the unique constraints and the whole batch
 * rolls back.
 */
export async function performDraw(
  db: Db,
  round: RoundRow,
  { redraw = false, force = false }: { redraw?: boolean; force?: boolean } = {},
): Promise<number> {
  // Only active people who said "I'm joining" for this round are in the draw.
  const participants = await db
    .select({ id: people.id })
    .from(people)
    .innerJoin(rsvps, and(eq(rsvps.personId, people.id), eq(rsvps.roundId, round.id)))
    // Only the round's own group: people are never matched with someone from another group.
    .where(
      and(eq(people.active, true), eq(rsvps.joining, true), eq(people.groupId, round.groupId)),
    );

  let result;
  try {
    result = drawPairs(
      participants.map((p) => p.id),
      await previousPairs(db, round),
    );
  } catch (err) {
    if (err instanceof DrawError) fail(409, err.message);
    throw err;
  }

  const rows = result.pairs.map((p) => ({ id: newId(), roundId: round.id, ...p }));
  const inserts = [];
  for (let i = 0; i < rows.length; i += ASSIGNMENT_INSERT_CHUNK) {
    inserts.push(db.insert(assignments).values(rows.slice(i, i + ASSIGNMENT_INSERT_CHUNK)));
  }

  const nobodyPicked = sql`NOT EXISTS (SELECT 1 FROM ${assignments} WHERE ${and(
    eq(assignments.roundId, round.id),
    isNotNull(assignments.pickedAt),
  )})`;

  try {
    await db.batch([
      // New pairings: photos of gifts for the old giftees no longer fit (there are none unless
      // someone had already picked).
      db.delete(giftPhotos).where(force ? eq(giftPhotos.roundId, round.id) : sql`0`),
      db
        .delete(assignments)
        .where(
          force
            ? eq(assignments.roundId, round.id)
            : and(eq(assignments.roundId, round.id), nobodyPicked),
        ),
      ...inserts,
      db.update(rounds).set({ status: "drawn" }).where(eq(rounds.id, round.id)),
    ] as const);
  } catch (err) {
    if (String(err).includes("UNIQUE constraint failed")) {
      fail(
        409,
        redraw
          ? "Someone has already picked. Re-draw with “reset everyone” to start over."
          : "Another round is already drawn, or this round was drawn at the same time.",
      );
    }
    throw err;
  }

  return result.repeats;
}
