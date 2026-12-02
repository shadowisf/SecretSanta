import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import type { RoundStatus } from "@santa/shared";

export const people = sqliteTable("people", {
  id: text("id").primaryKey(),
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
    label: text("label").notNull(),
    theme: text("theme").notNull(),
    budget: text("budget").notNull().default(""),
    exchangeDate: text("exchange_date").notNull(),
    /** Planned day names get drawn (ISO date). Null for rounds made before this existed. */
    drawDate: text("draw_date"),
    status: text("status").$type<RoundStatus>().notNull().default("draft"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    // Only one round may be in `drawn` status at a time.
    uniqueIndex("rounds_one_drawn")
      .on(t.status)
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

/** Failed admin logins per IP, for brute-force protection. */
export const loginAttempts = sqliteTable("login_attempts", {
  ip: text("ip").primaryKey(),
  count: integer("count").notNull(),
  windowStart: integer("window_start").notNull(),
});
