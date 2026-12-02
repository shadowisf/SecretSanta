import { eq, sql } from "drizzle-orm";
import { loginAttempts } from "../db/schema";
import type { Db } from "../env";

export const MAX_FAILED_LOGINS = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;

export async function isLoginBlocked(db: Db, ip: string, now: number): Promise<boolean> {
  const row = await db.select().from(loginAttempts).where(eq(loginAttempts.ip, ip)).get();
  return !!row && now - row.windowStart < LOGIN_WINDOW_MS && row.count >= MAX_FAILED_LOGINS;
}

/** Counts a failed login, starting a fresh 15-minute window if the old one has expired. */
export async function recordFailedLogin(db: Db, ip: string, now: number): Promise<void> {
  const expired = sql`${now} - ${loginAttempts.windowStart} >= ${LOGIN_WINDOW_MS}`;
  await db
    .insert(loginAttempts)
    .values({ ip, count: 1, windowStart: now })
    .onConflictDoUpdate({
      target: loginAttempts.ip,
      set: {
        count: sql`CASE WHEN ${expired} THEN 1 ELSE ${loginAttempts.count} + 1 END`,
        windowStart: sql`CASE WHEN ${expired} THEN ${now} ELSE ${loginAttempts.windowStart} END`,
      },
    });
}

export async function clearFailedLogins(db: Db, ip: string): Promise<void> {
  await db.delete(loginAttempts).where(eq(loginAttempts.ip, ip));
}
