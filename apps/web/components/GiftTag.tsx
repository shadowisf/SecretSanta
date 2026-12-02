"use client";

import { motion, useReducedMotion } from "motion/react";

interface Props {
  name: string;
  color: string | null;
  /** Swing the tag out on its twine (first reveal) instead of showing it at rest. */
  swing?: boolean;
}

/** A luggage-style gift tag hanging from twine, with the name hand-lettered on it. */
export function GiftTag({ name, color, swing = false }: Props) {
  const reduce = useReducedMotion();
  const animateSwing = swing && !reduce;

  return (
    <motion.div
      className="relative mx-auto flex w-64 flex-col items-center"
      style={{ transformOrigin: "50% 0%" }}
      initial={
        animateSwing ? { rotate: -75, opacity: 0 } : reduce ? { opacity: 0 } : { rotate: -4 }
      }
      animate={{ rotate: [null, 0], opacity: 1 }}
      transition={
        animateSwing
          ? { type: "spring", stiffness: 55, damping: 6, mass: 1.1 }
          : { duration: reduce ? 0.4 : 1.2, ease: "easeOut" }
      }
    >
      {/* twine */}
      <svg width="40" height="70" viewBox="0 0 40 70" aria-hidden="true">
        <path d="M20 0 C 14 22, 26 40, 20 70" fill="none" stroke="#9c7a4e" strokeWidth="3" />
        <path
          d="M20 0 C 14 22, 26 40, 20 70"
          fill="none"
          stroke="#e8d3ae"
          strokeWidth="1.2"
          strokeDasharray="3 4"
        />
      </svg>

      <div
        className="relative -mt-2 w-full bg-cream px-6 pt-12 pb-7 text-center shadow-[0_10px_24px_-8px_rgb(59_47_42/0.55)]"
        style={{
          clipPath: "polygon(22% 0, 78% 0, 100% 16%, 100% 100%, 0 100%, 0 16%)",
          backgroundImage:
            "linear-gradient(transparent 0 calc(100% - 10px), rgb(200 65 75 / .15) 0)",
        }}
      >
        {/* reinforced hole */}
        <span
          className="absolute top-3 left-1/2 h-6 w-6 -translate-x-1/2 rounded-full border-4 bg-kraft"
          style={{ borderColor: color ?? "#E2A73B" }}
          aria-hidden="true"
        />
        <p className="text-xs font-bold tracking-[0.2em] text-ink-soft uppercase">You're gifting</p>
        <p className="font-hand mt-1 text-6xl leading-none font-bold break-words text-berry">
          {name}
        </p>
        <svg className="mx-auto mt-3" width="90" height="14" viewBox="0 0 90 14" aria-hidden="true">
          <path
            d="M2 8 C 14 2, 22 12, 34 6 S 56 2, 66 8 S 82 10, 88 5"
            fill="none"
            stroke={color ?? "#2F5D50"}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </motion.div>
  );
}
