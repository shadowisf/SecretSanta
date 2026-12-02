import { and, count, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import {
  hintSchema,
  TOKEN_PATTERN,
  type HintResponse,
  type MeResponse,
  type PickResponse,
  type Receiver,
} from "@santa/shared";
import { assignments, hints, people } from "../db/schema";
import type { AppEnv, Db } from "../env";
import { fail, parseJson } from "../lib/http";
import { getDrawnRound, type RoundRow } from "../lib/rounds";

export const publicRoutes = new Hono<AppEnv>();

const UNKNOWN_LINK =
  "We couldn't find that Secret Santa link. Double-check the link you were sent, or ask the organizer for a new one.";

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

async function hintFor(db: Db, roundId: string, personId: string) {
  const row = await db
    .select({ text: hints.text })
    .from(hints)
    .where(and(eq(hints.roundId, roundId), eq(hints.personId, personId)))
    .get();
  return row?.text ?? null;
}

async function receiverInfo(db: Db, round: RoundRow, receiverId: string): Promise<Receiver> {
  const receiver = await db
    .select({ name: people.name, color: people.color })
    .from(people)
    .where(eq(people.id, receiverId))
    .get();
  if (!receiver) fail(500, "Your match could not be found");
  return { ...receiver, hint: await hintFor(db, round.id, receiverId) };
}

/** The open round and this person's assignment in it, or a 409 explaining why they can't act. */
async function requireParticipation(db: Db, personId: string) {
  const round = await getDrawnRound(db);
  if (!round) fail(409, "There's no Secret Santa round open right now.");
  const assignment = await myAssignment(db, round.id, personId);
  if (!assignment) fail(409, "You're not part of this round's draw. Ask the organizer.");
  return { round, assignment };
}

publicRoutes.get("/:token", async (c) => {
  const db = c.var.db;
  const person = await personByToken(db, c.req.param("token"));
  const round = await getDrawnRound(db);

  const body: MeResponse = {
    person: { name: person.name, color: person.color },
    round: null,
    participating: false,
    participantCount: 0,
    hasPicked: false,
    receiver: null,
    myHint: null,
  };
  if (!round) return c.json(body);

  const [assignment, total, myHint] = await Promise.all([
    myAssignment(db, round.id, person.id),
    db.select({ n: count() }).from(assignments).where(eq(assignments.roundId, round.id)).get(),
    hintFor(db, round.id, person.id),
  ]);

  body.round = {
    id: round.id,
    label: round.label,
    theme: round.theme,
    budget: round.budget,
    exchangeDate: round.exchangeDate,
  };
  body.participantCount = total?.n ?? 0;
  body.participating = !!assignment;
  body.myHint = myHint;
  if (assignment?.pickedAt) {
    body.hasPicked = true;
    body.receiver = await receiverInfo(db, round, assignment.receiverId);
  }
  return c.json(body);
});

publicRoutes.post("/:token/pick", async (c) => {
  const db = c.var.db;
  const person = await personByToken(db, c.req.param("token"));
  const { round, assignment } = await requireParticipation(db, person.id);

  // Idempotent: keeps the first pick time if they open the parcel twice.
  await db
    .update(assignments)
    .set({ pickedAt: sql`coalesce(${assignments.pickedAt}, ${Date.now()})` })
    .where(eq(assignments.id, assignment.id));

  const body: PickResponse = { receiver: await receiverInfo(db, round, assignment.receiverId) };
  return c.json(body);
});

publicRoutes.put("/:token/hint", async (c) => {
  const db = c.var.db;
  const person = await personByToken(db, c.req.param("token"));
  const { text } = await parseJson(c, hintSchema);
  const { round } = await requireParticipation(db, person.id);

  if (text === "") {
    await db.delete(hints).where(and(eq(hints.roundId, round.id), eq(hints.personId, person.id)));
  } else {
    await db
      .insert(hints)
      .values({ roundId: round.id, personId: person.id, text, updatedAt: Date.now() })
      .onConflictDoUpdate({
        target: [hints.roundId, hints.personId],
        set: { text, updatedAt: Date.now() },
      });
  }

  const body: HintResponse = { hint: text };
  return c.json(body);
});
