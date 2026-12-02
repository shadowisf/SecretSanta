"use client";

import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Heart } from "../Craft";
import { ParcelArt } from "../ParcelArt";

export type PickPhase = "table" | "lifting" | "unwrapping";

interface Props {
  count: number;
  phase: PickPhase;
  chosen: number | null;
  onPick: (index: number) => void;
}

const TILTS = [-4, 3, -2, 5, -5, 2, 4, -3, 1];

/** The crafting table of parcels. The chosen one lifts to the centre, grows, then unwraps. */
export function ParcelTable({ count, phase, chosen, onPick }: Props) {
  const reduce = useReducedMotion();
  const [hovered, setHovered] = useState<number | null>(null);
  const picking = phase !== "table";

  return (
    <LayoutGroup>
      <div className="relative min-h-[23rem] sm:min-h-[26rem]">
        <ul
          className="grid grid-cols-3 gap-x-3 gap-y-5 px-1 sm:gap-x-6"
          aria-label="Parcels on the table"
        >
          {Array.from({ length: count }, (_, i) => {
            const tilt = TILTS[i % TILTS.length]!;
            return (
              <li key={i} className="relative aspect-square">
                <AnimatePresence>
                  {!picking && (
                    <motion.button
                      type="button"
                      layoutId={`parcel-${i}`}
                      onClick={() => onPick(i)}
                      onHoverStart={() => setHovered(i)}
                      onHoverEnd={() => setHovered((h) => (h === i ? null : h))}
                      onFocus={() => setHovered(i)}
                      onBlur={() => setHovered((h) => (h === i ? null : h))}
                      aria-label={`Pick parcel ${i + 1} of ${count}`}
                      className="absolute inset-0 cursor-pointer rounded-2xl"
                      initial={reduce ? { opacity: 0 } : { y: -140, opacity: 0, rotate: tilt * 3 }}
                      animate={{ y: 0, opacity: 1, rotate: tilt }}
                      exit={
                        i === chosen
                          ? undefined
                          : reduce
                            ? { opacity: 0 }
                            : {
                                opacity: 0,
                                scale: 0.6,
                                x: (i % 3) - 1 === 0 ? 0 : ((i % 3) - 1) * 80,
                                y: 90,
                                transition: { duration: 0.45, ease: "easeIn" },
                              }
                      }
                      transition={
                        reduce
                          ? { duration: 0.3 }
                          : { type: "spring", stiffness: 260, damping: 14, delay: 0.15 + i * 0.08 }
                      }
                      whileHover={
                        reduce
                          ? undefined
                          : {
                              rotate: [tilt, tilt - 7, tilt + 7, tilt - 3, tilt],
                              transition: { duration: 0.5 },
                            }
                      }
                      whileTap={{ scale: 0.94 }}
                    >
                      <motion.div
                        className="h-full w-full"
                        animate={reduce ? undefined : { y: [0, -5, 0] }}
                        transition={{
                          duration: 2.4 + (i % 3) * 0.35,
                          repeat: Infinity,
                          ease: "easeInOut",
                          delay: 1 + i * 0.2,
                        }}
                      >
                        <ParcelArt variant={i} />
                      </motion.div>
                    </motion.button>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {!picking && hovered === i && !reduce && (
                    <motion.span
                      className="pointer-events-none absolute -top-2 left-1/2 z-10 -ml-3 h-6 w-6"
                      initial={{ y: 4, opacity: 0, scale: 0.4 }}
                      animate={{ y: -18, opacity: 1, scale: 1 }}
                      exit={{ y: -32, opacity: 0, scale: 0.6 }}
                      transition={{ type: "spring", stiffness: 400, damping: 15 }}
                    >
                      <Heart className="h-6 w-6" />
                    </motion.span>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>

        {/* Centre stage: the chosen parcel lifts here, grows, and unwraps. */}
        {picking && chosen !== null && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
            <motion.div
              layoutId={`parcel-${chosen}`}
              className="w-56 sm:w-64"
              initial={false}
              animate={{ rotate: 0, scale: phase === "lifting" ? [1, 1.06, 1] : 1 }}
              transition={{ type: "spring", stiffness: 120, damping: 16 }}
            >
              <ParcelArt variant={chosen} opening={phase === "unwrapping"} />
            </motion.div>
          </div>
        )}
      </div>
    </LayoutGroup>
  );
}
