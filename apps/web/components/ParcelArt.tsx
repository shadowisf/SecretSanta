"use client";

import { motion } from "motion/react";

const heart = (fill: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 22 22'><path d='M11 18s-7-4.4-7-9.2A3.8 3.8 0 0 1 11 6.6a3.8 3.8 0 0 1 7 2.2C18 13.6 11 18 11 18z' fill='${fill}' opacity='.85'/></svg>`,
  )}") 0 0/22px 22px`;
const dots = (c: string) => `radial-gradient(${c} 20%, transparent 22%) 0 0/14px 14px`;
const stripes = (c: string) => `repeating-linear-gradient(45deg, ${c} 0 5px, transparent 5px 13px)`;
const plaid = (c: string) =>
  `repeating-linear-gradient(0deg, ${c} 0 5px, transparent 5px 16px), repeating-linear-gradient(90deg, ${c} 0 5px, transparent 5px 16px)`;

/** Hand-wrapped papers, each with its ribbon colour. */
export const PAPERS = [
  { paper: "#C8414B", pattern: dots("#FDF6EC"), ribbon: "#E2A73B" },
  { paper: "#2F5D50", pattern: stripes("rgb(253 246 236 / .35)"), ribbon: "#C8414B" },
  { paper: "#E2A73B", pattern: heart("#C8414B"), ribbon: "#2F5D50" },
  { paper: "#FDF6EC", pattern: stripes("rgb(200 65 75 / .35)"), ribbon: "#2F5D50" },
  { paper: "#B48A5A", pattern: dots("rgb(253 246 236 / .7)"), ribbon: "#C8414B" },
  { paper: "#E9D8BD", pattern: plaid("rgb(47 93 80 / .35)"), ribbon: "#C8414B" },
  { paper: "#7A5C99", pattern: heart("#FDF6EC"), ribbon: "#E2A73B" },
  { paper: "#C8414B", pattern: plaid("rgb(253 246 236 / .3)"), ribbon: "#FDF6EC" },
  { paper: "#2F5D50", pattern: dots("#E2A73B"), ribbon: "#FDF6EC" },
] as const;

export function paperBackground(variant: number, shade = 0) {
  const p = PAPERS[variant % PAPERS.length]!;
  const tint = shade ? `linear-gradient(rgb(0 0 0 / ${shade}), rgb(0 0 0 / ${shade})), ` : "";
  return `${tint}${p.pattern}, ${p.paper}`;
}

interface Props {
  variant: number;
  /** Plays the unwrap: ribbon unties, lid lifts off, paper flaps fold open. */
  opening?: boolean;
  /** Shows the parcel already unwrapped, without animating. */
  opened?: boolean;
}

/**
 * A wrapped parcel drawn with CSS and SVG. It fills its (square) container, so size it from
 * the outside.
 */
export function ParcelArt({ variant, opening = false, opened = false }: Props) {
  const ribbon = PAPERS[variant % PAPERS.length]!.ribbon;
  const open = opening || opened;
  const t = (delay: number, duration: number) =>
    opened ? { duration: 0 } : { delay, duration, ease: [0.45, 0, 0.2, 1] as const };

  return (
    <div className="relative aspect-square w-full select-none" aria-hidden="true">
      {/* soft shadow on the table */}
      <div className="absolute inset-x-[10%] bottom-[1%] h-[8%] rounded-[50%] bg-ink/25 blur-[3px]" />

      {/* box body: dark inside, with two paper flaps that fold open like doors */}
      <div
        className="absolute inset-x-[9%] top-[36%] bottom-[5%] rounded-md bg-[#7d5b3a] shadow-[inset_0_10px_18px_rgb(0_0_0/0.45)]"
        style={{ perspective: 600 }}
      >
        {(["left", "right"] as const).map((side) => (
          <motion.div
            key={side}
            className={`absolute top-0 bottom-0 w-1/2 ${side === "left" ? "left-0 rounded-l-md" : "right-0 rounded-r-md"}`}
            style={{
              background: paperBackground(variant),
              transformOrigin: side,
              boxShadow: "inset 0 -6px 10px rgb(0 0 0 / .12)",
            }}
            initial={false}
            animate={open ? { rotateY: side === "left" ? -118 : 118 } : { rotateY: 0 }}
            transition={t(0.75, 0.6)}
          />
        ))}
      </div>

      {/* lid */}
      <motion.div
        className="absolute inset-x-[4%] top-[25%] h-[14%] rounded-md shadow-[0_3px_4px_rgb(0_0_0/0.18)]"
        style={{ background: paperBackground(variant, 0.08) }}
        initial={false}
        animate={
          open
            ? { y: "-260%", x: "-18%", rotate: -24, opacity: 0 }
            : { y: 0, x: 0, rotate: 0, opacity: 1 }
        }
        transition={t(0.45, 0.55)}
      />

      {/* ribbon and bow, drawn as strokes so they can "untie" */}
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full overflow-visible">
        {[
          "M50 25 L50 95",
          "M9 64 L91 64",
          "M50 25 C 28 4, 16 26, 50 25",
          "M50 25 C 72 4, 84 26, 50 25",
          "M50 25 C 45 31, 40 35, 36 41",
          "M50 25 C 55 31, 60 35, 64 41",
        ].map((d, i) => (
          <g key={d}>
            <motion.path
              d={d}
              fill="none"
              stroke={ribbon}
              strokeWidth={i < 2 ? 7 : 5}
              strokeLinecap="round"
              initial={false}
              animate={open ? { pathLength: 0, opacity: 0 } : { pathLength: 1, opacity: 1 }}
              transition={t(i * 0.04, 0.5)}
            />
            {/* twine texture */}
            <motion.path
              d={d}
              fill="none"
              stroke="rgb(255 255 255 / .35)"
              strokeWidth={1.2}
              strokeDasharray="2 3"
              initial={false}
              animate={open ? { opacity: 0 } : { opacity: 1 }}
              transition={t(0, 0.2)}
            />
          </g>
        ))}
        <motion.circle
          cx={50}
          cy={25}
          r={4.5}
          fill={ribbon}
          initial={false}
          animate={open ? { scale: 0, opacity: 0 } : { scale: 1, opacity: 1 }}
          transition={t(0.3, 0.25)}
        />
      </svg>
    </div>
  );
}
