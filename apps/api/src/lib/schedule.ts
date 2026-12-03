import { and, eq, sql } from "drizzle-orm";
import { AUTO_HOUR, AUTO_TIMEZONE, MIN_PARTICIPANTS } from "@santa/shared";
import { rounds, rsvps } from "../db/schema";
import type { Db } from "../env";
import { performDraw } from "./rounds";

/** Today's date ("2026-12-20") and the hour, in the UAE. */
export function localNow(now: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: AUTO_TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

/** Whether 9am on `day` (UAE time) has come. */
export function hasArrived(day: string, now: Date) {
  const { date, hour } = localNow(now);
  return date > day || (date === day && hour >= AUTO_HOUR);
}

/** The day after an ISO date. */
export function nextDay(day: string) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * The hourly job (a Cron Trigger). At 9am UAE time:
 *  - a scheduled round is drawn on its drawing day, if at least 3 people are joining (otherwise it
 *    stays scheduled and tries again every hour);
 *  - an active round turns to "exchange" on its exchange day;
 *  - and the day after that, it becomes past.
 * Returns what it did, for the logs and tests.
 */
export async function runAutomations(db: Db, now = new Date()) {
  const done: string[] = [];
  const open = await db
    .select()
    .from(rounds)
    .where(sql`${rounds.status} IN ('scheduled', 'drawn', 'exchange')`);

  for (const round of open) {
    try {
      if (round.status === "scheduled" && round.drawDate && hasArrived(round.drawDate, now)) {
        const joining = await db
          .select({ n: sql<number>`count(*)` })
          .from(rsvps)
          .where(and(eq(rsvps.roundId, round.id), eq(rsvps.joining, true)))
          .get();
        if ((joining?.n ?? 0) >= MIN_PARTICIPANTS) {
          await performDraw(db, round);
          done.push(`drew ${round.label}`);
        } else {
          done.push(`waiting on ${round.label}: only ${joining?.n ?? 0} joining`);
        }
      } else if (round.status === "drawn" && hasArrived(round.exchangeDate, now)) {
        await db
          .update(rounds)
          .set({ status: "exchange" })
          .where(and(eq(rounds.id, round.id), eq(rounds.status, "drawn")));
        done.push(`exchange day for ${round.label}`);
      } else if (round.status === "exchange" && hasArrived(nextDay(round.exchangeDate), now)) {
        await db
          .update(rounds)
          .set({ status: "closed" })
          .where(and(eq(rounds.id, round.id), eq(rounds.status, "exchange")));
        done.push(`closed ${round.label}`);
      }
    } catch (err) {
      // One round's trouble (e.g. a draw that can't work out) mustn't stop the others.
      done.push(`couldn't update ${round.label}: ${String(err)}`);
    }
  }
  return done;
}
