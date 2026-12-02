/** Longest hint a person can leave for their Secret Santa. */
export const HINT_MAX_LENGTH = 140;

/** A draw needs at least this many active people (fewer would force a swap or a self-pair). */
export const MIN_PARTICIPANTS = 3;

/** How many shuffles the draw tries while looking for one with no repeats from last round. */
export const DRAW_ATTEMPTS = 200;

/** Personal link tokens are 32 random bytes, base64url-encoded (43 characters, no padding). */
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const DEFAULT_THEME = "DIY with Love";

/** Palette from the "DIY with Love" design. */
export const PALETTE = {
  kraft: "#D9B98C",
  cream: "#FDF6EC",
  berry: "#C8414B",
  pine: "#2F5D50",
  mustard: "#E2A73B",
  ink: "#3B2F2A",
} as const;

/** Name-tag colours handed out to people in turn. */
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

export const DIY_GIFT_IDEAS = [
  "Hand-painted mug",
  "Knitted coaster set",
  "Pressed-flower bookmark",
  "Homemade candle",
  "Photo zine of the office",
  "Embroidered keychain",
  "Jar of homemade cookies",
  "Hand-bound mini notebook",
] as const;
