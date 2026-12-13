import { eq } from "drizzle-orm";
import type { Context } from "hono";
import { withDefaults, type AdminPermission, type Permissions } from "@santa/shared";
import { settings } from "../db/schema";
import type { AppEnv, Db } from "../env";
import { fail } from "./http";

const KEY = "permissions";

/** What admins and givers may do (anything never set counts as allowed). */
export async function getPermissions(db: Db): Promise<Permissions> {
  const row = await db.select().from(settings).where(eq(settings.key, KEY)).get();
  return withDefaults(row?.value as Partial<Permissions> | undefined);
}

export async function savePermissions(db: Db, permissions: Permissions) {
  await db
    .insert(settings)
    .values({ key: KEY, value: permissions, updatedAt: Date.now() })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: permissions, updatedAt: Date.now() },
    });
}

const WHAT: Record<AdminPermission, string> = {
  managePeople: "add or edit people",
  deletePeople: "delete people",
  manageRounds: "create or edit rounds",
  deleteRounds: "delete rounds",
  drawRounds: "draw or schedule rounds",
  seeMatches: "see who got who",
  seePhotos: "see gift photos",
  manageThemes: "create or edit themes",
  deleteThemes: "delete themes",
};

/** Whether the signed-in admin may do this (the Super Admin always may). */
export async function adminMay(c: Context<AppEnv>, permission: AdminPermission) {
  if (c.var.admin.role === "super") return true;
  return (await getPermissions(c.var.db)).admin[permission];
}

/** Stops an admin from doing what the Super Admin hasn't allowed. */
export async function requirePermission(c: Context<AppEnv>, permission: AdminPermission) {
  if (!(await adminMay(c, permission))) {
    fail(403, `You don't have permission to ${WHAT[permission]}. Ask the Super Admin.`);
  }
}
