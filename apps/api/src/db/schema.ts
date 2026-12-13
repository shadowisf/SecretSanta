import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import type { LookColors, LookTouches, RoundStatus } from "@santa/shared";

/**
 * Groups (e.g. Furchild, a coworker's group): each has its own people, rounds, links, gift
 * photos and custom themes, and never sees another's. The Super Admin manages all of them.
 */
export const groups = sqliteTable("groups", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: integer("created_at").notNull(),
});

/**
 * Admins of one group each. They sign in with a username and their own password (the Super Admin
 * with "santa" and ADMIN_PASSWORD). Passwords are only ever stored hashed.
 */
export const admins = sqliteTable("admins", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** What they sign in with (lowercase, unique; "santa" is the Super Admin's). */
  username: text("username").notNull().unique(),
  groupId: text("group_id")
    .notNull()
    .references(() => groups.id),
  /** PBKDF2-SHA256 of the password with a per-admin salt (see lib/passwords.ts). */
  passwordHash: text("password_hash"),
  passwordSalt: text("password_salt"),
  /**
   * The older keyed hash, for admins made before usernames existed. Replaced by passwordHash the
   * first time they sign in.
   */
  passwordKey: text("password_key"),
  createdAt: integer("created_at").notNull(),
});

export const people = sqliteTable("people", {
  id: text("id").primaryKey(),
  /** Which group they belong to (always set explicitly; there's no default). */
  groupId: text("group_id").notNull(),
  name: text("name").notNull(),
  token: text("token").notNull().unique(),
  color: text("color"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at").notNull(),
});

export const rounds = sqliteTable(
  "rounds",
  {
    id: text("id").primaryKey(),
    /** Which group runs it (always set explicitly; there's no default). */
    groupId: text("group_id").notNull(),
    label: text("label").notNull(),
    theme: text("theme").notNull(),
    budget: text("budget").notNull().default(""),
    exchangeDate: text("exchange_date").notNull(),
    /** Planned day names get drawn (ISO date). Null for rounds made before this existed. */
    drawDate: text("draw_date"),
    /** The id of the round's look (a row in `looks`); admin and links follow it. */
    look: text("look").notNull().default("default"),
    status: text("status").$type<RoundStatus>().notNull().default("draft"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    // Only one round per group may be in `drawn` status at a time.
    uniqueIndex("rounds_one_drawn")
      .on(t.groupId, t.status)
      .where(sql`status = 'drawn'`),
  ],
);

export const assignments = sqliteTable(
  "assignments",
  {
    id: text("id").primaryKey(),
    roundId: text("round_id")
      .notNull()
      .references(() => rounds.id, { onDelete: "cascade" }),
    giverId: text("giver_id")
      .notNull()
      .references(() => people.id),
    receiverId: text("receiver_id")
      .notNull()
      .references(() => people.id),
    pickedAt: integer("picked_at"),
    /**
     * The organizer marked this (already picked) person for a redraw: their link shows the parcel
     * table again, and their next pick swaps them with someone who hasn't picked. Used up then.
     */
    redrawMarked: integer("redraw_marked", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [
    uniqueIndex("assignments_round_giver").on(t.roundId, t.giverId),
    uniqueIndex("assignments_round_receiver").on(t.roundId, t.receiverId),
  ],
);

/** Each person's answer to a draft round: joining (true) or skipping for now (false). */
export const rsvps = sqliteTable(
  "rsvps",
  {
    roundId: text("round_id")
      .notNull()
      .references(() => rounds.id, { onDelete: "cascade" }),
    personId: text("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    joining: integer("joining", { mode: "boolean" }).notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.roundId, t.personId] }), index("rsvps_person").on(t.personId)],
);

/**
 * A photo of the gift someone prepared for their giftee, one per person per round. Shared with
 * everyone from the exchange day on (see GET /me/:token/gallery). Stored as base64 JPEG/WebP,
 * shrunk in the browser first (about 100–300 KB).
 */
export const giftPhotos = sqliteTable(
  "gift_photos",
  {
    roundId: text("round_id")
      .notNull()
      .references(() => rounds.id, { onDelete: "cascade" }),
    giverId: text("giver_id")
      .notNull()
      .references(() => people.id),
    mime: text("mime").notNull(),
    data: text("data").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.roundId, t.giverId] })],
);

/** App-wide settings set by the Super Admin, as JSON by key (e.g. "permissions"). */
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).notNull(),
  updatedAt: integer("updated_at").notNull(),
});

/** Visual themes the organizer manages in the Theme tab. Rounds point at one by id. */
export const looks = sqliteTable("looks", {
  id: text("id").primaryKey(),
  /** The group a custom theme belongs to; null for the shared starting themes. */
  groupId: text("group_id"),
  /** Who made it: "Santa" (the Super Admin, and every theme from before authors existed) or the
   * admin's name. */
  author: text("author").notNull(),
  name: text("name").notNull(),
  blurb: text("blurb").notNull().default(""),
  /** The six base colors (JSON); the web app derives the rest. */
  colors: text("colors", { mode: "json" }).$type<LookColors>().notNull(),
  headingFont: text("heading_font").notNull(),
  bodyFont: text("body_font").notNull(),
  object: text("object").notNull(),
  patterns: text("patterns").notNull(),
  /** The name card's style (see CARD_STYLES). */
  card: text("card").notNull().default("tag"),
  /** The list-item marker (see BULLET_STYLES). */
  bullet: text("bullet").notNull().default("button"),
  /** Decorative touches, each on or off (JSON; see LOOK_TOUCHES). */
  touches: text("touches", { mode: "json" })
    .$type<LookTouches>()
    .notNull()
    // The stored default predates "snow" (a missing touch counts as off); left as is so the
    // column doesn't need rebuilding.
    .default({ tilt: true, giftTilt: true, tape: true, seam: true, dashed: true } as LookTouches),
  /** Gift ideas under the reveal: heading, intro line, and the list (JSON). */
  ideasTitle: text("ideas_title").notNull().default("Gift ideas"),
  ideasIntro: text("ideas_intro").notNull().default("A few ideas to get you started:"),
  ideas: text("ideas", { mode: "json" }).$type<string[]>().notNull().default([]),
  createdAt: integer("created_at").notNull(),
});

/** Failed admin logins per IP, for brute-force protection. */
export const loginAttempts = sqliteTable("login_attempts", {
  ip: text("ip").primaryKey(),
  count: integer("count").notNull(),
  windowStart: integer("window_start").notNull(),
});
