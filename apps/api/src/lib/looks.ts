import { asc, eq } from "drizzle-orm";
import { DEFAULT_GIFT_IDEAS, DEFAULT_LOOK_ID, type Look } from "@santa/shared";
import { looks } from "../db/schema";
import type { Db } from "../env";

type LookRow = typeof looks.$inferSelect;

export function toLook(row: LookRow): Look {
  return {
    id: row.id,
    name: row.name,
    blurb: row.blurb,
    colors: row.colors,
    headingFont: row.headingFont as Look["headingFont"],
    bodyFont: row.bodyFont as Look["bodyFont"],
    object: row.object as Look["object"],
    patterns: row.patterns as Look["patterns"],
    card: row.card as Look["card"],
    bullet: row.bullet as Look["bullet"],
    touches: row.touches,
    ideasTitle: row.ideasTitle,
    ideasIntro: row.ideasIntro,
    ideas: row.ideas.length >= 3 ? row.ideas : DEFAULT_GIFT_IDEAS.ideas,
    groupId: row.groupId,
    author: row.author ?? "Santa",
  };
}

/** Every theme: they're all visible to and usable by everyone, whoever made them. */
export async function listLooks(db: Db): Promise<Look[]> {
  const rows = await db.select().from(looks).orderBy(asc(looks.createdAt));
  return rows.map(toLook);
}

/** A look by id, falling back to Default (e.g. if a round's look was deleted). */
export async function lookOrDefault(db: Db, id: string): Promise<Look> {
  const row =
    (await db.select().from(looks).where(eq(looks.id, id)).get()) ??
    (await db.select().from(looks).where(eq(looks.id, DEFAULT_LOOK_ID)).get());
  if (!row) throw new Error("The Default look is missing");
  return toLook(row);
}

/** Whether a theme exists (any group can use any theme). */
export async function lookExists(db: Db, id: string): Promise<boolean> {
  return !!(await db.select({ id: looks.id }).from(looks).where(eq(looks.id, id)).get());
}
