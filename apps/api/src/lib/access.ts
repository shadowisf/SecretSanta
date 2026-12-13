import { eq } from "drizzle-orm";
import type { Context } from "hono";
import { groups } from "../db/schema";
import type { AppEnv } from "../env";
import { fail } from "./http";

/**
 * Which group a list should show: an admin always sees only their own; the Super Admin
 * sees everything, or one group if they pick it (?group=...).
 */
export function groupScope(c: Context<AppEnv>): string | null {
  const who = c.var.admin;
  if (who.role === "admin") return who.groupId;
  return c.req.query("group") || null;
}

/** Stops an admin from touching another group's things (as if they didn't exist). */
export function assertGroup(c: Context<AppEnv>, groupId: string, what = "That") {
  const who = c.var.admin;
  if (who.role === "admin" && who.groupId !== groupId) fail(404, `${what} wasn't found.`);
}

export function requireSuper(c: Context<AppEnv>) {
  if (c.var.admin.role !== "super") fail(403, "Only the Super Admin can do that.");
}

/** The group a new person, round or theme goes into. */
export async function targetGroup(c: Context<AppEnv>, requested?: string): Promise<string> {
  const who = c.var.admin;
  if (who.role === "admin") return who.groupId!;
  if (!requested) fail(400, "Choose an group.");
  const found = await c.var.db
    .select({ id: groups.id })
    .from(groups)
    .where(eq(groups.id, requested))
    .get();
  if (!found) fail(400, "That group doesn't exist.");
  return found.id;
}
