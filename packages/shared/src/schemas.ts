import { z } from "zod";
import { HINT_MAX_LENGTH } from "./constants";

const name = z.string().trim().min(1, "Name is required").max(60, "Name is too long");
const color = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Colour must look like #AABBCC");

export const loginSchema = z.object({
  password: z.string().min(1, "Password is required").max(200),
});

export const createPersonSchema = z.object({
  name,
  color: color.optional(),
});

export const updatePersonSchema = z
  .object({
    name: name.optional(),
    color: color.optional(),
    active: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const createRoundSchema = z.object({
  label: z.string().trim().min(1, "Month label is required").max(60),
  theme: z.string().trim().min(1, "Theme is required").max(80),
  budget: z.string().trim().max(80).default(""),
  exchangeDate: z.iso.date("Exchange date must be a date (YYYY-MM-DD)"),
});

export const redrawSchema = z.object({
  force: z.boolean().default(false),
});

export const hintSchema = z.object({
  text: z.string().trim().max(HINT_MAX_LENGTH, `Keep it to ${HINT_MAX_LENGTH} characters`),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type CreatePersonInput = z.infer<typeof createPersonSchema>;
export type UpdatePersonInput = z.infer<typeof updatePersonSchema>;
export type CreateRoundInput = z.input<typeof createRoundSchema>;
export type RedrawInput = z.input<typeof redrawSchema>;
export type HintInput = z.infer<typeof hintSchema>;
