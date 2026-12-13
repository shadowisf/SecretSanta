/** A draw needs at least this many active people (fewer would force a swap or a self-pair). */
export const MIN_PARTICIPANTS = 3;

/**
 * Automatic steps (drawing a scheduled round, the exchange day, moving to past) happen at this
 * hour, in this time zone.
 */
export const AUTO_HOUR = 9;
export const AUTO_TIMEZONE = "Asia/Dubai";

/** How many shuffles the draw tries while looking for one with no repeats from last round. */
export const DRAW_ATTEMPTS = 200;

/** Personal link tokens are 32 random bytes, base64url-encoded (43 characters, no padding). */
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** Palette from the "DIY with Love" design. */
export const PALETTE = {
  kraft: "#D9B98C",
  cream: "#FDF6EC",
  berry: "#C8414B",
  pine: "#2F5D50",
  mustard: "#E2A73B",
  ink: "#3B2F2A",
} as const;

/** Name-tag colors handed out to people in turn. */
export const PERSON_COLORS = [
  "#C8414B",
  "#2F5D50",
  "#E2A73B",
  "#7A5C99",
  "#3E7CB1",
  "#D9734E",
  "#5E8C61",
  "#B5577E",
] as const;

/** Every round is shown as "Secret Santa: <label>", e.g. "Secret Santa: December 2026". */
export const ROUND_NAME_PREFIX = "Secret Santa";

/** The display name of a round. Labels that already start with the prefix aren't doubled. */
export function roundName(label: string): string {
  const trimmed = label.trim();
  return trimmed.toLowerCase().startsWith(ROUND_NAME_PREFIX.toLowerCase())
    ? trimmed
    : `${ROUND_NAME_PREFIX}: ${trimmed}`;
}

/** Gift photos are shrunk in the browser to fit this box (px) before upload… */
export const GIFT_PHOTO_MAX_SIDE = 1200;
/** …and the API refuses anything bigger than this (bytes). */
export const GIFT_PHOTO_MAX_BYTES = 900_000;
