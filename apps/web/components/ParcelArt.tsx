"use client";

import { motion } from "motion/react";
import type { GiftObject, PatternSet } from "@santa/shared";
import { useCurrentLook } from "@/lib/look";

const heart = (fill: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 22 22'><path d='M11 18s-7-4.4-7-9.2A3.8 3.8 0 0 1 11 6.6a3.8 3.8 0 0 1 7 2.2C18 13.6 11 18 11 18z' fill='${fill}' opacity='.85'/></svg>`,
  )}") 0 0/22px 22px`;
const dots = (c: string) => `radial-gradient(${c} 20%, transparent 22%) 0 0/14px 14px`;
const stripes = (c: string) => `repeating-linear-gradient(45deg, ${c} 0 5px, transparent 5px 13px)`;
const plaid = (c: string) =>
  `repeating-linear-gradient(0deg, ${c} 0 5px, transparent 5px 16px), repeating-linear-gradient(90deg, ${c} 0 5px, transparent 5px 16px)`;

interface Paper {
  paper: string;
  pattern: string;
  ribbon: string;
}

/** DIY with Love's original hand-wrapped papers, each with its ribbon color. */
const DIY_PAPERS: readonly Paper[] = [
  { paper: "#C8414B", pattern: dots("#FDF6EC"), ribbon: "#E2A73B" },
  { paper: "#2F5D50", pattern: stripes("rgb(253 246 236 / .35)"), ribbon: "#C8414B" },
  { paper: "#E2A73B", pattern: heart("#C8414B"), ribbon: "#2F5D50" },
  { paper: "#FDF6EC", pattern: stripes("rgb(200 65 75 / .35)"), ribbon: "#2F5D50" },
  { paper: "#B48A5A", pattern: dots("rgb(253 246 236 / .7)"), ribbon: "#C8414B" },
  { paper: "#E9D8BD", pattern: plaid("rgb(47 93 80 / .35)"), ribbon: "#C8414B" },
  { paper: "#7A5C99", pattern: heart("#FDF6EC"), ribbon: "#E2A73B" },
  { paper: "#C8414B", pattern: plaid("rgb(253 246 236 / .3)"), ribbon: "#FDF6EC" },
  { paper: "#2F5D50", pattern: dots("#E2A73B"), ribbon: "#FDF6EC" },
];

const snow = (c: string) =>
  `radial-gradient(${c} 15%, transparent 17%) 0 0/16px 16px, radial-gradient(${c} 9%, transparent 11%) 8px 8px/16px 16px`;
const wide = (c: string) => `repeating-linear-gradient(-45deg, ${c} 0 9px, transparent 9px 20px)`;
const checks = (c: string) =>
  `conic-gradient(${c} 25%, transparent 0 50%, ${c} 0 75%, transparent 0) 0 0/16px 16px`;
const bands = (c: string) => `repeating-linear-gradient(0deg, ${c} 0 4px, transparent 4px 12px)`;
/** Diamond knit, like a holiday sweater. */
const argyle = (c: string) =>
  `repeating-linear-gradient(45deg, ${c} 0 2px, transparent 2px 13px), repeating-linear-gradient(-45deg, ${c} 0 2px, transparent 2px 13px)`;
/** Fine woven sacking. */
const burlap = (c: string) =>
  `repeating-linear-gradient(0deg, ${c} 0 1px, transparent 1px 4px), repeating-linear-gradient(90deg, ${c} 0 1px, transparent 1px 5px)`;
/** Long planks with a faint grain. */
const planks = (c: string) =>
  `repeating-linear-gradient(0deg, ${c} 0 2px, transparent 2px 24px), repeating-linear-gradient(0deg, transparent 0 9px, rgb(0 0 0 / .07) 9px 10px, transparent 10px 16px, rgb(255 255 255 / .08) 16px 17px, transparent 17px 24px)`;
/** Scattered stars of two sizes. */
const stars = (c: string) =>
  `radial-gradient(${c} 12%, transparent 14%) 0 0/22px 22px, radial-gradient(${c} 7%, transparent 9%) 11px 7px/22px 22px, radial-gradient(${c} 5%, transparent 7%) 5px 15px/22px 22px`;
/** Tiled diamonds, like patterned tiles. */
const tiles = (c: string) =>
  `repeating-conic-gradient(from 45deg, ${c} 0 25%, transparent 0 50%) 0 0/16px 16px`;
/** Little hearts (a fixed soft white, so they show on any paper). */
const hearts = () => heart("#ffffff");
/** Party confetti in the look's own colors. */
const confetti = () =>
  "radial-gradient(var(--color-berry) 16%, transparent 18%) 0 0/20px 20px, radial-gradient(var(--color-pine) 16%, transparent 18%) 10px 6px/20px 20px, radial-gradient(var(--color-mustard) 16%, transparent 18%) 4px 13px/20px 20px, radial-gradient(var(--color-cream) 14%, transparent 16%) 15px 15px/20px 20px";
type Pattern = (color: string) => string;

const token = (name: string) => `var(--color-${name})`;
const tint = (name: string, percent: number) =>
  `color-mix(in srgb, var(--color-${name}) ${percent}%, transparent)`;

/**
 * The other looks' papers: paper, pattern ink and ribbon come from the look's own colors (so they
 * change with it), and each look has its own mix of patterns.
 */
const ROLES: readonly [paper: string, ink: [string, number], ribbon: string][] = [
  ["berry", ["cream", 90], "mustard"],
  ["pine", ["cream", 40], "berry"],
  ["mustard", ["berry", 70], "pine"],
  ["paper-light", ["berry", 40], "pine"],
  ["paper-mid", ["cream", 70], "berry"],
  ["paper-light", ["pine", 40], "berry"],
  ["berry", ["mustard", 60], "cream"],
  ["pine", ["mustard", 80], "cream"],
  ["mustard", ["pine", 45], "berry"],
];
const PATTERNS: Record<Exclude<PatternSet, "craft">, readonly Pattern[]> = {
  mixed: [stripes, dots, wide, dots, stripes, checks, dots, stripes, dots],
  plaid: [plaid, stripes, plaid, dots, plaid, plaid, stripes, plaid, dots],
  snow: [snow, stripes, snow, dots, snow, bands, snow, dots, snow],
  icing: [checks, dots, checks, wide, dots, checks, dots, checks, wide],
  candy: [wide, stripes, wide, stripes, dots, wide, stripes, wide, dots],
  aurora: [bands, dots, bands, snow, bands, stripes, bands, snow, bands],
  elegant: [stripes, checks, dots, stripes, checks, plaid, stripes, dots, checks],
  argyle: [argyle, stripes, argyle, dots, argyle, plaid, argyle, wide, argyle],
  burlap: [burlap, burlap, stripes, burlap, burlap, plaid, burlap, dots, burlap],
  wood: [planks, planks, plaid, planks, planks, checks, planks, planks, plaid],
  stars: [stars, wide, stars, dots, stars, stripes, stars, snow, stars],
  geometric: [tiles, stripes, tiles, dots, tiles, checks, tiles, wide, tiles],
  hearts: [hearts, dots, hearts, stripes, hearts, wide, hearts, dots, hearts],
  confetti: [confetti, stripes, confetti, dots, confetti, wide, confetti, plaid, confetti],
};

function papersFor(patterns: PatternSet): readonly Paper[] {
  // The "craft" set is DIY with Love's hand-picked papers (fixed colors).
  if (patterns === "craft") return DIY_PAPERS;
  return ROLES.map(([paper, [ink, percent], ribbon], i) => ({
    paper: token(paper),
    pattern: (PATTERNS[patterns] ?? PATTERNS.mixed)[i]!(tint(ink, percent)),
    ribbon: token(ribbon),
  }));
}

function paperBackground(paper: Paper, shade = 0) {
  const tintLayer = shade ? `linear-gradient(rgb(0 0 0 / ${shade}), rgb(0 0 0 / ${shade})), ` : "";
  return `${tintLayer}${paper.pattern}, ${paper.paper}`;
}

/**
 * The unwrap, in seconds from when it starts: the ribbon unties, a pause, the lid comes off,
 * another pause, then whatever's inside rises out.
 */
const PAUSE = 0.3;
const RIBBON_DONE = 0.6;
const LID_START = RIBBON_DONE + PAUSE;
const LID_DURATION = 0.7;
/** When the box is open and empty, so the name card can start rising out of it (seconds). */
export const RISE_START = LID_START + LID_DURATION + PAUSE;

/** A ribbon tied in a bow at (x, y), with two short tails. */
const bow = (x: number, y: number) => [
  `M${x} ${y} C ${x - 22} ${y - 21}, ${x - 34} ${y + 1}, ${x} ${y}`,
  `M${x} ${y} C ${x + 22} ${y - 21}, ${x + 34} ${y + 1}, ${x} ${y}`,
  `M${x} ${y} C ${x - 5} ${y + 6}, ${x - 10} ${y + 10}, ${x - 14} ${y + 16}`,
  `M${x} ${y} C ${x + 5} ${y + 6}, ${x + 10} ${y + 10}, ${x + 14} ${y + 16}`,
];

interface ObjectShape {
  /** The body (always spanning 36%–95% from the top, so the rim is in the same place). */
  body: { style?: React.CSSProperties; className?: string };
  /** The part that lifts off (always covering the rim at 36–40%). */
  lid: { className: string; style?: React.CSSProperties };
  /** Strokes that "untie" first (in the 100×100 viewBox), the thicker ones first. */
  ribbons: string[];
  /** Where the knot sits (none for gifts without a ribbon). */
  knot?: [number, number];
  /** How many of `ribbons` are the thick bands (the rest are the bow). */
  bands: number;
  /**
   * Where the name card comes out (its sides set the card's width as it rises). Defaults to most
   * of the rim; narrower for gifts with a narrow top.
   */
  mouth?: string;
}

/** The snowy tin is the cookie tin with a snow cap. */
type Shape = Exclude<GiftObject, "snowy-tin">;
const SHAPES: Record<Shape, ObjectShape> = {
  parcel: {
    body: { className: "rounded-md" },
    lid: { className: "inset-x-[4%] top-[25%] h-[16%] rounded-md" },
    ribbons: ["M50 25 L50 95", "M9 64 L91 64", ...bow(50, 25)],
    knot: [50, 25],
    bands: 2,
  },
  bag: {
    // A gift bag: narrower at the top, with a gathered neck under the cord. Its opening is
    // narrower than the other gifts', so the name card comes out smaller (see `mouth`).
    body: {
      style: {
        clipPath: "polygon(10% 0, 90% 0, 100% 90%, 96% 100%, 4% 100%, 0 90%)",
        borderRadius: 0,
      },
    },
    lid: {
      // the ruffled top, scalloped along its bottom edge
      className: "inset-x-[12%] top-[24%] h-[17%] rounded-t-lg",
      style: {
        WebkitMask:
          "radial-gradient(circle at 50% 100%, transparent 5px, #000 5.5px) 0 100%/12px 9px repeat-x, linear-gradient(#000, #000) 0 0/100% calc(100% - 8px) no-repeat",
        mask: "radial-gradient(circle at 50% 100%, transparent 5px, #000 5.5px) 0 100%/12px 9px repeat-x, linear-gradient(#000, #000) 0 0/100% calc(100% - 8px) no-repeat",
      },
    },
    ribbons: ["M18 41 L82 41", ...bow(50, 41)],
    knot: [50, 41],
    bands: 1,
    // inside the bag's top edge (17%–83%), with a little room each side
    mouth: "inset-x-[21%]",
  },
  tin: {
    // A round cookie tin: rounded bottom, a domed lid.
    body: { style: { borderRadius: "6px 6px 38% 38% / 6px 6px 16% 16%" } },
    lid: {
      className: "inset-x-[5%] top-[24%] h-[17%]",
      style: { borderRadius: "50% 50% 10px 10px / 70% 70% 10px 10px" },
    },
    ribbons: ["M50 26 L50 94", "M9 66 L91 66", ...bow(50, 26)],
    knot: [50, 26],
    bands: 2,
  },
  house: {
    // A gingerbread house: the roof is what lifts off.
    body: { className: "rounded-sm" },
    lid: {
      className: "inset-x-[2%] top-[10%] h-[31%]",
      style: { clipPath: "polygon(50% 0, 100% 100%, 0 100%)" },
    },
    ribbons: ["M12 72 L88 72", ...bow(50, 17)],
    knot: [50, 17],
    bands: 1,
  },
  jar: {
    // A candy jar: shoulders up to a neck, a screw cap on top.
    body: {
      style: {
        clipPath: "polygon(20% 0, 80% 0, 100% 14%, 100% 100%, 0 100%, 0 14%)",
        borderRadius: "0 0 14% 14% / 0 0 10% 10%",
      },
    },
    lid: { className: "inset-x-[16%] top-[27%] h-[14%] rounded-md" },
    ribbons: ["M22 45 L78 45", ...bow(50, 45)],
    knot: [50, 45],
    bands: 1,
  },
  lantern: {
    // A paper lantern: cut corners and a pointed top.
    body: {
      style: {
        clipPath: "polygon(8% 0, 92% 0, 100% 14%, 100% 86%, 92% 100%, 8% 100%, 0 86%, 0 14%)",
      },
    },
    lid: {
      className: "inset-x-[6%] top-[14%] h-[27%]",
      style: { clipPath: "polygon(50% 0, 100% 100%, 0 100%)" },
    },
    ribbons: ["M9 68 L91 68", ...bow(50, 20)],
    knot: [50, 20],
    bands: 1,
  },
  chest: {
    // A jewelry chest: a domed lid with gold trim.
    body: { className: "rounded-b-xl rounded-t-sm" },
    lid: {
      className: "inset-x-[6%] top-[19%] h-[22%]",
      style: { borderRadius: "50% 50% 8px 8px / 90% 90% 8px 8px" },
    },
    ribbons: ["M50 30 L50 94", "M9 64 L91 64", ...bow(50, 30)],
    knot: [50, 30],
    bands: 2,
  },
  sack: {
    // Santa's sack: plump and round at the bottom, gathered at the neck under a drawstring.
    body: { style: { borderRadius: "16% 16% 46% 46% / 10% 10% 40% 40%" } },
    lid: {
      // the gathered top, flaring out above the cord
      className: "inset-x-[14%] top-[22%] h-[19%]",
      style: {
        clipPath: "polygon(0 0, 100% 0, 84% 100%, 16% 100%)",
        borderRadius: "40% 40% 0 0 / 30% 30% 0 0",
      },
    },
    ribbons: ["M22 41 L78 41", ...bow(50, 41)],
    knot: [50, 41],
    bands: 1,
  },
  crate: {
    // A wooden crate: planked sides and a planked lid, roped like a parcel.
    body: { className: "rounded-[3px]" },
    lid: { className: "inset-x-[6%] top-[27%] h-[14%] rounded-[3px]" },
    ribbons: ["M50 27 L50 95", "M9 66 L91 66", ...bow(50, 27)],
    knot: [50, 27],
    bands: 2,
  },
  stocking: {
    // A Christmas stocking hanging by its loop; the fluffy cuff is what comes off.
    body: {
      style: {
        clipPath: "polygon(14% 0, 70% 0, 70% 56%, 100% 70%, 100% 90%, 88% 100%, 34% 100%, 14% 84%)",
        borderRadius: 0,
      },
    },
    lid: {
      className: "left-[17%] right-[30%] top-[27%] h-[14%] rounded-[45%]",
      style: { background: "var(--color-cream)" },
    },
    ribbons: ["M25 28 C 18 16, 32 12, 31 26", ...bow(46, 34)],
    knot: [46, 34],
    bands: 0,
    // Inside the stocking's open top (20.5%–66.4% across), with clear room on both sides so the
    // card always reads as coming out of the stocking, never in front of its edge.
    mouth: "left-[26%] right-[39%]",
  },
  pumpkin: {
    // A round pumpkin; its top is cut out like a lid, stem and all.
    body: { style: { borderRadius: "34% 34% 44% 44% / 22% 22% 50% 50%" } },
    lid: {
      className: "inset-x-[18%] top-[27%] h-[14%]",
      style: { borderRadius: "50% 50% 18% 18% / 90% 90% 18% 18%" },
    },
    ribbons: ["M57 27 C 64 18, 74 22, 68 29"],
    bands: 0,
    mouth: "inset-x-[22%]",
  },
  bundle: {
    // A furoshiki: a square of cloth folded softly around the gift and tied in a knot on top,
    // its two ears sticking up. The knot is what comes undone.
    body: { style: { borderRadius: "22% 22% 30% 30% / 16% 16% 26% 26%" } },
    lid: {
      // gathered cloth across the whole top, rising into the two ears of the knot
      className: "inset-x-[8%] top-[13%] h-[28%] rounded-b-[10px]",
      style: {
        clipPath:
          "polygon(0 76%, 18% 66%, 30% 22%, 42% 0, 46% 55%, 50% 50%, 54% 55%, 58% 0, 70% 22%, 82% 66%, 100% 76%, 100% 100%, 0 100%)",
      },
    },
    ribbons: [],
    bands: 0,
  },
  envelope: {
    // An envelope: the flap folds down over the front and lifts off; a seal holds it shut.
    body: { className: "rounded-md" },
    lid: {
      className: "inset-x-[9%] top-[36%] h-[24%]",
      style: { clipPath: "polygon(0 0, 100% 0, 100% 22%, 50% 100%, 0 22%)" },
    },
    ribbons: [],
    bands: 0,
  },
};

/** Small extra touches drawn on top of an object's body (windows, glass, trim…). */
function BodyDetails({ object, snowy }: { object: Shape; snowy: boolean }) {
  if (object === "crate") {
    // corner battens and nails
    return (
      <>
        <span className="absolute inset-y-0 left-0 w-[9%] bg-black/15" />
        <span className="absolute inset-y-0 right-0 w-[9%] bg-black/15" />
        {[
          "top-[14%] left-[3%]",
          "top-[14%] right-[3%]",
          "bottom-[8%] left-[3%]",
          "bottom-[8%] right-[3%]",
        ].map((pos) => (
          <span key={pos} className={`absolute ${pos} h-[5%] w-[3%] rounded-full bg-black/35`} />
        ))}
      </>
    );
  }
  if (object === "stocking") {
    // a contrasting heel and toe
    return (
      <>
        <span className="absolute right-0 bottom-0 h-[30%] w-[30%] rounded-tl-[60%] bg-[var(--color-cream)]/85" />
        <span className="absolute bottom-0 left-[14%] h-[18%] w-[22%] rounded-tr-[70%] bg-[var(--color-cream)]/85" />
      </>
    );
  }
  if (object === "bundle") {
    // soft folds of the cloth running down from the knot
    return (
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <path
          d="M38 0 C 30 40, 18 70, 6 96 M62 0 C 70 40, 82 70, 94 96 M50 4 C 49 40, 51 70, 50 98"
          fill="none"
          stroke="rgb(0 0 0 / .14)"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  }
  if (object === "pumpkin") {
    // the ribs
    return (
      <>
        {["left-[18%]", "left-[38%]", "right-[38%]", "right-[18%]"].map((pos) => (
          <span
            key={pos}
            className={`absolute inset-y-[6%] ${pos} w-[3px] rounded-full bg-black/15`}
          />
        ))}
      </>
    );
  }
  if (object === "envelope") {
    // the folds across the front
    return (
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <path
          d="M0 100 L50 52 L100 100"
          fill="none"
          stroke="rgb(0 0 0 / .18)"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  }
  if (object === "sack") {
    // a sewn-on patch
    return (
      <span className="absolute right-[18%] bottom-[22%] h-[18%] w-[20%] rotate-6 rounded-sm border-2 border-dashed border-white/50 bg-black/15" />
    );
  }
  if (object === "house") {
    return (
      <>
        {/* icing windows and a door */}
        {["left-[12%]", "right-[12%]"].map((side) => (
          <span
            key={side}
            className={`absolute top-[22%] ${side} h-[24%] w-[22%] rounded-sm border-[3px] border-[var(--color-cream)] bg-[var(--color-mustard)]/80`}
          />
        ))}
        <span className="absolute bottom-0 left-1/2 h-[38%] w-[24%] -translate-x-1/2 rounded-t-full border-[3px] border-b-0 border-[var(--color-cream)] bg-[color-mix(in_srgb,var(--color-ink)_55%,transparent)]" />
      </>
    );
  }
  if (object === "jar") {
    // glass shine over the sweets
    return (
      <span className="absolute inset-y-[12%] left-[12%] w-[9%] rounded-full bg-white/35 blur-[1px]" />
    );
  }
  if (object === "lantern") {
    // the warm glow and the lantern's frame
    return (
      <>
        <span className="absolute inset-[18%] rounded-full bg-[radial-gradient(var(--color-mustard),transparent_70%)] opacity-80" />
        <span className="absolute inset-y-0 left-1/3 w-[3px] bg-[color-mix(in_srgb,var(--color-ink)_35%,transparent)]" />
        <span className="absolute inset-y-0 right-1/3 w-[3px] bg-[color-mix(in_srgb,var(--color-ink)_35%,transparent)]" />
      </>
    );
  }
  if (object === "chest") {
    // gold trim and a clasp
    return (
      <>
        <span className="absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_4px_var(--color-mustard)]" />
        <span className="absolute top-[14%] left-1/2 h-[18%] w-[14%] -translate-x-1/2 rounded-md bg-[var(--color-mustard)] shadow-[inset_0_-2px_0_rgb(0_0_0/0.2)]" />
      </>
    );
  }
  if (object === "tin") {
    // embossed bands around the tin
    return (
      <>
        <span className="absolute inset-x-0 top-[30%] h-[4px] bg-black/10" />
        <span className="absolute inset-x-0 bottom-[22%] h-[4px] bg-black/10" />
        {snowy && (
          <span className="absolute inset-x-[6%] top-[42%] text-center text-[10px] tracking-[0.6em] text-white/70">
            ❄❄❄
          </span>
        )}
      </>
    );
  }
  return null;
}

/** Touches on the lid: snow on the winter tin, icing on the roof, a ring on the lantern. */
function LidDetails({ object, snowy }: { object: Shape; snowy: boolean }) {
  if (object === "crate") {
    return <span className="absolute inset-x-0 top-1/2 h-[2px] bg-black/20" />;
  }
  if (object === "bundle") {
    // the knot itself, where the ears meet
    return (
      <span className="absolute top-[42%] left-1/2 h-[30%] w-[12%] -translate-x-1/2 rounded-[40%] bg-black/20" />
    );
  }
  if (object === "pumpkin") {
    // the stem
    return (
      <span className="absolute -top-[55%] left-[46%] h-[75%] w-[11%] -rotate-12 rounded-sm bg-[color-mix(in_srgb,var(--color-pine)_70%,#3b2a1b)]" />
    );
  }
  if (object === "envelope") {
    // the seal at the flap's point
    return (
      <span className="absolute bottom-[-6%] left-1/2 h-[34%] w-[11%] -translate-x-1/2 rounded-full bg-berry shadow-[0_1px_0_rgb(0_0_0/0.25)]" />
    );
  }
  if (object === "stocking") {
    // fluffy, bumpy edge on the cuff
    return (
      <span className="absolute inset-0 rounded-[inherit] shadow-[inset_0_-3px_0_rgb(0_0_0/0.08)] [background:radial-gradient(circle,rgb(255_255_255/0.9)_30%,transparent_32%)_0_0/9px_9px]" />
    );
  }
  if (object === "tin" && snowy) {
    // a snow cap with drips
    return (
      <span className="absolute inset-x-[-2%] top-[-18%] h-[62%] rounded-[50%_50%_40%_40%] bg-white shadow-[0_2px_0_rgb(0_0_0/0.06)] [mask:radial-gradient(circle_at_50%_100%,transparent_5px,#000_5.5px)_0_100%/16px_8px_repeat-x,linear-gradient(#000,#000)_0_0/100%_calc(100%-6px)_no-repeat]" />
    );
  }
  if (object === "house") {
    // icing along the roof's eaves
    return (
      <span className="absolute inset-x-0 bottom-0 h-[16%] bg-[var(--color-cream)] [mask:radial-gradient(circle_at_50%_0,#000_5px,transparent_5.5px)_0_0/12px_100%_repeat-x]" />
    );
  }
  if (object === "chest") {
    return (
      <span className="absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_4px_var(--color-mustard)]" />
    );
  }
  return null;
}

interface Props {
  variant: number; /** Plays the unwrap: the ribbon unties, then the lid lifts off, leaving the box open. */
  opening?: boolean;
  /** Shows the parcel already unwrapped (lid off), without animating. */
  opened?: boolean;
  /**
   * An invisible marker along the box rim, as wide as the name card that rises out of it. The
   * reveal measures it to know exactly where the card starts.
   */
  mouthRef?: React.Ref<HTMLDivElement>;
}

/**
 * A wrapped parcel drawn with CSS and SVG. It fills its (square) container, so size it from
 * the outside.
 */
export function ParcelArt({ variant, opening = false, opened = false, mouthRef }: Props) {
  // Each look picks its wrapping papers and its gift object (see papersFor and SHAPES).
  const look = useCurrentLook();
  const papers = papersFor(look?.patterns ?? "mixed");
  const paper = papers[variant % papers.length]!;
  const ribbon = paper.ribbon;
  const snowy = look?.object === "snowy-tin";
  // Unknown gifts (e.g. a newer theme reaching an older page) fall back to the plain parcel.
  const wanted: Shape = !look || snowy ? (snowy ? "tin" : "parcel") : (look.object as Shape);
  const object: Shape = wanted in SHAPES ? wanted : "parcel";
  const shape = SHAPES[object];
  const open = opening || opened;
  const t = (delay: number, duration: number) =>
    opened ? { duration: 0 } : { delay, duration, ease: [0.45, 0, 0.2, 1] as const };

  // The jar shows its sweets through the glass; everything else is wrapped in the paper.
  const bodyBackground =
    object === "jar"
      ? `radial-gradient(circle, ${paper.paper} 0 32%, transparent 34%) 0 0/24px 24px, radial-gradient(circle, ${ribbon} 0 26%, transparent 28%) 12px 12px/24px 24px, color-mix(in srgb, var(--color-well) 75%, transparent)`
      : paperBackground(paper);

  return (
    <div className="relative aspect-square w-full select-none" aria-hidden="true">
      {/* soft shadow on the table */}
      <div className="absolute inset-x-[10%] bottom-[1%] h-[8%] rounded-[50%] bg-[var(--ground-shadow)] blur-[3px]" />

      {/* marker along the rim, where the name card rises out (see `mouthRef`) */}
      <div
        ref={mouthRef}
        // At the front lip: the bottom of the dark opening, not the top edge of the body. The card
        // shows against the dark inside as it rises and only the front wall hides it, so it comes
        // out of the box rather than from behind it. (Body: 36%–95%, opening: its top 8%; every lid
        // reaches down to 41%, so the opening is hidden until the lid comes off.)
        className={`pointer-events-none absolute top-[40.72%] h-0 ${shape.mouth ?? "inset-x-[14%]"}`}
      />

      {/* the body: stays whole when opened */}
      <div
        className={`absolute inset-x-[9%] top-[36%] bottom-[5%] overflow-hidden shadow-[inset_0_-8px_12px_rgb(0_0_0/0.12)] ${shape.body.className ?? ""}`}
        style={{ background: bodyBackground, ...shape.body.style }}
      >
        <BodyDetails object={object} snowy={snowy} />
        {/* the opening: the paper in shadow (so it suits any theme). Always there, hidden under the lid until it lifts off. */}
        <div className="absolute inset-x-0 top-0 h-[8%] bg-gradient-to-b from-black/60 to-black/30" />
      </div>

      {/* the lid (or roof, cap, ruffle…): lifts straight up and fades away, in one smooth ease */}
      <motion.div
        className={`absolute shadow-[0_3px_4px_rgb(0_0_0/0.18)] will-change-transform ${shape.lid.className}`}
        style={{ background: paperBackground(paper, 0.08), ...shape.lid.style }}
        initial={false}
        animate={
          open
            ? { y: "-160%", rotate: -4, opacity: 0, transitionEnd: { display: "none" } }
            : { y: "0%", rotate: 0, opacity: 1, display: "block" }
        }
        transition={
          opened
            ? { duration: 0 }
            : { delay: LID_START, duration: LID_DURATION, ease: [0.33, 1, 0.68, 1] }
        }
      >
        <LidDetails object={object} snowy={snowy} />
      </motion.div>

      {/* ribbons and bow, drawn as strokes so they can "untie" */}
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full overflow-visible">
        {shape.ribbons.map((d, i) => (
          <g key={d}>
            <motion.path
              d={d}
              fill="none"
              // As a style, not an attribute: SVG attributes can't use the look's CSS colors.
              style={{ stroke: ribbon }}
              strokeWidth={i < shape.bands ? 4.5 : 3.5}
              strokeLinecap="round"
              initial={false}
              animate={open ? { pathLength: 0, opacity: 0 } : { pathLength: 1, opacity: 1 }}
              transition={t(i * 0.04, 0.5)}
            />
          </g>
        ))}
        {shape.knot && (
          <motion.circle
            cx={shape.knot[0]}
            cy={shape.knot[1]}
            r={3.5}
            style={{ fill: ribbon }}
            initial={false}
            animate={open ? { scale: 0, opacity: 0 } : { scale: 1, opacity: 1 }}
            transition={t(0.3, 0.25)}
          />
        )}
      </svg>
    </div>
  );
}
