import { z } from "zod";

const name = z.string().trim().min(1, "Name is required").max(60, "Name is too long");
const color = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Color must look like #AABBCC");

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required").max(60),
  password: z.string().min(1, "Password is required").max(200),
});

/** The Super Admin's username (their password is ADMIN_PASSWORD). */
export const SUPER_ADMIN_USERNAME = "santa";

const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,30}$/, "Usernames are 3–30 letters, numbers, dots, dashes or underscores")
  .refine((u) => u !== SUPER_ADMIN_USERNAME, "That username is taken");

/** Which group something is created in (Super Admin only; admins always use their own). */
const groupId = z.string().trim().min(1).max(60);

export const createPersonSchema = z.object({
  name,
  color: color.optional(),
  groupId: groupId.optional(),
});

export const updatePersonSchema = z
  .object({
    name: name.optional(),
    color: color.optional(),
    active: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const createRoundSchema = z
  .object({
    label: z.string().trim().min(1, "Month label is required").max(60),
    theme: z.string().trim().min(1, "Theme is required").max(80),
    budget: z.string().trim().max(80).default(""),
    drawDate: z.iso.date("Drawing day must be a date (YYYY-MM-DD)"),
    exchangeDate: z.iso.date("Exchange date must be a date (YYYY-MM-DD)"),
    groupId: groupId.optional(),
    look: z.string().min(1).max(60).default("default"),
  })
  // ISO dates compare correctly as strings.
  .refine((r) => r.drawDate <= r.exchangeDate, {
    message: "The drawing day must be on or before the exchange day.",
    path: ["drawDate"],
  });

export const redrawSchema = z.object({
  force: z.boolean().default(false),
});

/** Editing a draft or ongoing round; any subset of its details. */
export const updateRoundSchema = z
  .object({
    label: z.string().trim().min(1, "Month label is required").max(60),
    theme: z.string().trim().min(1, "Theme is required").max(80),
    budget: z.string().trim().max(80),
    drawDate: z.iso.date("Drawing day must be a date (YYYY-MM-DD)"),
    exchangeDate: z.iso.date("Exchange date must be a date (YYYY-MM-DD)"),
    look: z.string().min(1).max(60),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

/** A participant's answer to a coming-soon round. */
export const rsvpSchema = z.object({ joining: z.boolean() });

/** Marks (or unmarks) one person for a redraw in a round. */
export const redrawMarkSchema = z.object({ marked: z.boolean() });

const adminPassword = z
  .string()
  .min(8, "Passwords need at least 8 characters")
  .max(200, "That password is too long");

export const createGroupSchema = z.object({
  name: z.string().trim().min(1, "Give the group a name").max(60),
});

export const createAdminSchema = z.object({
  name: z.string().trim().min(1, "Give the admin a name").max(60),
  username,
  groupId,
  password: adminPassword,
});

export const updateAdminSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    username: username.optional(),
    password: adminPassword.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

export type LoginInput = z.infer<typeof loginSchema>;
export type CreatePersonInput = z.infer<typeof createPersonSchema>;
export type UpdatePersonInput = z.infer<typeof updatePersonSchema>;
export type CreateRoundInput = z.input<typeof createRoundSchema>;
export type RedrawInput = z.input<typeof redrawSchema>;
export type UpdateRoundInput = z.infer<typeof updateRoundSchema>;
export type RsvpInput = z.infer<typeof rsvpSchema>;
