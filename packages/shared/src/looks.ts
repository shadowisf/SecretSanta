import { z } from "zod";

/**
 * Looks (visual themes) live in the database so the organizer can add, edit and delete them. Each
 * round uses one. A look is six base colors plus a font pair, the gift object and its wrapping
 * patterns; the web app derives the rest (hover shades, soft text, text on buttons…) from these.
 */

/** The look every round starts with. It can be edited but not deleted. */
export const DEFAULT_LOOK_ID = "default";

/** Heading/body fonts a look can use (all loaded by the web app's root layout). */
export const LOOK_FONTS = [
  { key: "nunito", name: "Nunito (rounded)" },
  { key: "caveat", name: "Caveat (handwritten)" },
  { key: "mountains", name: "Mountains of Christmas" },
  { key: "lora", name: "Lora (serif)" },
  { key: "dancing", name: "Dancing Script" },
  { key: "quicksand", name: "Quicksand" },
  { key: "kalam", name: "Kalam (marker)" },
  { key: "sniglet", name: "Sniglet (bubbly)" },
  { key: "baloo", name: "Baloo 2" },
  { key: "fredoka", name: "Fredoka" },
  { key: "comfortaa", name: "Comfortaa" },
  { key: "playfair", name: "Playfair Display" },
] as const;
export type LookFont = (typeof LOOK_FONTS)[number]["key"];

/** What the gift is: they all unwrap the same way (untie, lid off, card rises out). */
export const GIFT_OBJECTS = [
  { key: "parcel", name: "Wrapped parcel" },
  { key: "bag", name: "Gift bag" },
  { key: "tin", name: "Cookie tin" },
  { key: "snowy-tin", name: "Snowy cookie tin" },
  { key: "house", name: "Gingerbread house" },
  { key: "jar", name: "Candy jar" },
  { key: "lantern", name: "Lantern" },
  { key: "chest", name: "Jewelry chest" },
  { key: "sack", name: "Santa's sack" },
  { key: "crate", name: "Wooden crate" },
  { key: "stocking", name: "Stocking" },
  { key: "pumpkin", name: "Pumpkin" },
  { key: "envelope", name: "Envelope" },
  { key: "bundle", name: "Cloth bundle" },
] as const;
export type GiftObject = (typeof GIFT_OBJECTS)[number]["key"];

/** The card with the giftee's name that rises out of the gift. */
export const CARD_STYLES = [
  { key: "card", name: "Plain card" },
  { key: "tag", name: "Gift tag" },
  { key: "postcard", name: "Postcard" },
  { key: "letter", name: "Sealed letter" },
  { key: "ornament", name: "Ornament" },
  { key: "ticket", name: "Ticket" },
  { key: "cookie", name: "Iced cookie" },
  { key: "frosted", name: "Frosted card" },
  { key: "scroll", name: "Scroll" },
  { key: "polaroid", name: "Photo print" },
  { key: "receipt", name: "Receipt" },
  { key: "fortune", name: "Fortune slip" },
] as const;
export type CardStyle = (typeof CARD_STYLES)[number]["key"];

/** The little marker in front of list items (e.g. the gift ideas). */
export const BULLET_STYLES = [
  { key: "dot", name: "Dot" },
  { key: "button", name: "Sewing button" },
  { key: "star", name: "Star" },
  { key: "snowflake", name: "Snowflake" },
  { key: "bauble", name: "Bauble" },
  { key: "peppermint", name: "Peppermint" },
  { key: "heart", name: "Heart" },
  { key: "gem", name: "Gem" },
  { key: "bell", name: "Bell" },
  { key: "tree", name: "Christmas tree" },
  { key: "holly", name: "Holly" },
  { key: "crescent", name: "Crescent moon" },
  { key: "diya", name: "Diya lamp" },
  { key: "coin", name: "Lucky coin" },
  { key: "pumpkin", name: "Pumpkin" },
  { key: "balloon", name: "Balloon" },
  { key: "firework", name: "Firework" },
] as const;
export type BulletStyle = (typeof BULLET_STYLES)[number]["key"];

/** The mix of wrapping-paper patterns on the table. */
export const PATTERN_SETS = [
  { key: "mixed", name: "Mixed" },
  { key: "craft", name: "Craft (dots, stripes, plaid)" },
  { key: "plaid", name: "Tartan" },
  { key: "snow", name: "Snowy dots" },
  { key: "candy", name: "Candy stripes" },
  { key: "icing", name: "Icing checks" },
  { key: "aurora", name: "Soft bands" },
  { key: "elegant", name: "Stripes and checks" },
  { key: "argyle", name: "Sweater knit" },
  { key: "burlap", name: "Burlap" },
  { key: "wood", name: "Wood grain" },
  { key: "stars", name: "Starry" },
  { key: "geometric", name: "Geometric tiles" },
  { key: "hearts", name: "Hearts" },
  { key: "confetti", name: "Confetti" },
] as const;
export type PatternSet = (typeof PATTERN_SETS)[number]["key"];

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colors must look like #AABBCC");

export const lookColorsSchema = z.object({
  /** The page background. */
  page: hex,
  /** Cards and paper. */
  card: hex,
  /** Main accent: primary buttons, the name on the tag. */
  primary: hex,
  /** Second accent: secondary buttons, badges. */
  secondary: hex,
  /** Highlight: tape labels and small touches. */
  highlight: hex,
  /** Text. */
  text: hex,
});
export type LookColors = z.infer<typeof lookColorsSchema>;

/** Decorative touches a look can switch on or off, one by one. */
export const LOOK_TOUCHES = [
  {
    key: "tilt",
    name: "Tilted cards and labels",
    hint: "Cards and tape labels sit at slight angles.",
  },
  {
    key: "giftTilt",
    name: "Gifts at casual angles",
    hint: "Gifts on the table sit a little askew.",
  },
  { key: "tape", name: "Washi tape", hint: "Strips of tape hold the cards down." },
  {
    key: "seam",
    name: "Stitched seam",
    hint: "A dashed stitch runs just inside each card's edge.",
  },
  {
    key: "dashed",
    name: "Dashed borders",
    hint: "Boxes and dividers are dashed instead of solid.",
  },
  { key: "snow", name: "Falling snow", hint: "Snowflakes drift down behind the page." },
] as const;
export type LookTouch = (typeof LOOK_TOUCHES)[number]["key"];

export const lookTouchesSchema = z.object({
  tilt: z.boolean(),
  giftTilt: z.boolean(),
  tape: z.boolean(),
  seam: z.boolean(),
  dashed: z.boolean(),
  // Added later, so older saved themes may not have it: treated as off.
  snow: z.boolean().default(false),
});
export type LookTouches = z.infer<typeof lookTouchesSchema>;
export const ALL_TOUCHES: LookTouches = {
  tilt: true,
  giftTilt: true,
  tape: true,
  seam: true,
  dashed: true,
  snow: true,
};
export const NO_TOUCHES: LookTouches = {
  tilt: false,
  giftTilt: false,
  tape: false,
  seam: false,
  dashed: false,
  snow: false,
};

/** Gift ideas shown under the reveal when a look doesn't set its own. */
export const DEFAULT_GIFT_IDEAS = {
  ideasTitle: "Gift ideas",
  ideasIntro: "A few ideas to get you started:",
  ideas: [
    "Favorite snacks bundle",
    "Cozy pair of socks",
    "Scented candle",
    "Little desk plant",
    "Fancy hot chocolate",
    "Notebook and a nice pen",
  ],
};

/** Creating or editing a look. */
export const lookInputSchema = z.object({
  name: z.string().trim().min(1, "Give the theme a name").max(40),
  blurb: z.string().trim().max(120).default(""),
  colors: lookColorsSchema,
  headingFont: z.enum(LOOK_FONTS.map((f) => f.key) as [LookFont, ...LookFont[]]),
  bodyFont: z.enum(LOOK_FONTS.map((f) => f.key) as [LookFont, ...LookFont[]]),
  object: z.enum(GIFT_OBJECTS.map((o) => o.key) as [GiftObject, ...GiftObject[]]),
  patterns: z.enum(PATTERN_SETS.map((p) => p.key) as [PatternSet, ...PatternSet[]]),
  card: z.enum(CARD_STYLES.map((c) => c.key) as [CardStyle, ...CardStyle[]]).default("tag"),
  bullet: z
    .enum(BULLET_STYLES.map((b) => b.key) as [BulletStyle, ...BulletStyle[]])
    .default("button"),
  /** Decorative touches, each switched on or off (see LOOK_TOUCHES). */
  touches: lookTouchesSchema.default(ALL_TOUCHES),
  /** The gift ideas under the reveal: a heading, a line under it, and the ideas (3 are shown). */
  ideasTitle: z
    .string()
    .trim()
    .min(1, "Give the ideas a heading")
    .max(40)
    .default(DEFAULT_GIFT_IDEAS.ideasTitle),
  ideasIntro: z.string().trim().max(100).default(DEFAULT_GIFT_IDEAS.ideasIntro),
  ideas: z
    .array(z.string().trim().min(1).max(60))
    .min(3, "Add at least 3 gift ideas")
    .max(30)
    .default(DEFAULT_GIFT_IDEAS.ideas),
});
export type LookInput = z.input<typeof lookInputSchema>;

/** Creating a theme: the Super Admin also picks its group, or null for a shared theme. */
export const newLookSchema = lookInputSchema.extend({
  groupId: z.string().trim().min(1).max(60).nullable().optional(),
});

/** A look as stored and served. */
export interface Look extends z.infer<typeof lookInputSchema> {
  id: string;
  /** The group a custom theme belongs to; null (or missing) for the shared starters. */
  groupId?: string | null;
  /** Who made it: "Santa" (the Super Admin) or the admin's name. */
  author?: string;
}

/** The Default look as first seeded: a stand-in when no look could be loaded. */
export const FALLBACK_LOOK: Look = {
  id: DEFAULT_LOOK_ID,
  name: "Default",
  blurb: "Clean and neutral: warm white, festive red and green.",
  colors: {
    page: "#f4f1ec",
    card: "#ffffff",
    primary: "#d0393f",
    secondary: "#1f6f50",
    highlight: "#f2b33d",
    text: "#24211e",
  },
  headingFont: "nunito",
  bodyFont: "nunito",
  object: "parcel",
  patterns: "mixed",
  card: "card",
  bullet: "dot",
  touches: NO_TOUCHES,
  ...DEFAULT_GIFT_IDEAS,
};
