import { z } from "zod";

/**
 * What admins and givers (participants) are allowed to do, set by the Super Admin in the
 * Permission tab. The Super Admin can always do everything. Everything starts allowed.
 */
export const ADMIN_PERMISSIONS = [
  {
    key: "managePeople",
    name: "Add and edit people",
    hint: "Add people, edit them, switch them on or off, make new links.",
  },
  { key: "deletePeople", name: "Delete people", hint: "Remove people who aren't in a draw." },
  {
    key: "manageRounds",
    name: "Create and edit rounds",
    hint: "Start rounds and change their details and theme.",
  },
  {
    key: "deleteRounds",
    name: "Delete rounds",
    hint: "Remove a round with its pairings and answers.",
  },
  {
    key: "drawRounds",
    name: "Draw and schedule",
    hint: "Draw names, schedule draws, re-draw, mark for redraw, mark as draft and close rounds.",
  },
  {
    key: "seeMatches",
    name: "See who got who",
    hint: "See each giver's giftee in the round view.",
  },
  {
    key: "seePhotos",
    name: "See gift photos",
    hint: "See the photos givers share, as they come in.",
  },
  {
    key: "manageThemes",
    name: "Create and edit themes",
    hint: "Make new themes and edit their own.",
  },
  { key: "deleteThemes", name: "Delete themes", hint: "Remove themes their group made." },
] as const;

export const GIVER_PERMISSIONS = [
  {
    key: "joinLate",
    name: "Join after the draw",
    hint: "People who never answered can still join once names are drawn.",
  },
  { key: "sharePhotos", name: "Share gift photos", hint: "Add a photo of the gift they prepared." },
  {
    key: "seeGallery",
    name: "See the gift gallery",
    hint: "See everyone's gift photos from the exchange day on.",
  },
  {
    key: "seeIdeas",
    name: "See gift ideas",
    hint: "Show the theme's gift ideas under the reveal.",
  },
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number]["key"];
export type GiverPermission = (typeof GIVER_PERMISSIONS)[number]["key"];

const flags = <K extends string>(keys: readonly { key: K }[]) =>
  z.object(
    Object.fromEntries(keys.map((k) => [k.key, z.boolean().default(true)])) as Record<
      K,
      z.ZodDefault<z.ZodBoolean>
    >,
  );

export const permissionsSchema = z.object({
  admin: flags(ADMIN_PERMISSIONS).default({} as never),
  giver: flags(GIVER_PERMISSIONS).default({} as never),
});

export interface Permissions {
  admin: Record<AdminPermission, boolean>;
  giver: Record<GiverPermission, boolean>;
}

/** Everything allowed: what a fresh install (or anything not set yet) starts with. */
export const DEFAULT_PERMISSIONS: Permissions = {
  admin: Object.fromEntries(ADMIN_PERMISSIONS.map((p) => [p.key, true])) as Permissions["admin"],
  giver: Object.fromEntries(GIVER_PERMISSIONS.map((p) => [p.key, true])) as Permissions["giver"],
};

/** Fills in anything missing (e.g. a permission added later) as allowed. */
export function withDefaults(saved: Partial<Permissions> | null | undefined): Permissions {
  return {
    admin: { ...DEFAULT_PERMISSIONS.admin, ...(saved?.admin ?? {}) },
    giver: { ...DEFAULT_PERMISSIONS.giver, ...(saved?.giver ?? {}) },
  };
}
