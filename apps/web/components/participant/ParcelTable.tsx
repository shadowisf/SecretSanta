"use client";

import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { useCurrentLook } from "@/lib/look";
import { useWording } from "@/lib/wording";
import { ParcelArt } from "../ParcelArt";

export type PickPhase = "table" | "lifting" | "unwrapping";

interface Props {
  count: number;
  phase: PickPhase;
  chosen: number | null;
  onPick: (index: number) => void;
  /** Marker on the chosen parcel's rim, where the name card rises out (see ParcelArt). */
  mouthRef?: React.Ref<HTMLDivElement>;
}

const TILTS = [-4, 3, -2, 5, -5, 2, 4, -3, 1];

/** Parcels drop in one after another with a springy landing (see the button's transition). */
const DROP_DELAY = 0.15;
const DROP_STAGGER = 0.08;
/** Roughly how long one parcel's springy landing takes to settle. */
const DROP_SETTLE = 0.9;

/** The crafting table of parcels. The chosen one lifts to the center, grows, then unwraps. */
export function ParcelTable({ count, phase, chosen, onPick, mouthRef }: Props) {
  const giftTilt = useCurrentLook()?.touches.giftTilt ?? false;
  const words = useWording();
  const reduce = useReducedMotion();
  // Parcels can't be picked (or wiggle) until the last one has landed.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const seconds = reduce ? 0.3 : DROP_DELAY + (count - 1) * DROP_STAGGER + DROP_SETTLE;
    const timer = setTimeout(() => setSettled(true), seconds * 1000);
    return () => clearTimeout(timer);
  }, [count, reduce]);
  const picking = phase !== "table";

  return (
    <LayoutGroup>
      <div className="relative min-h-[23rem] sm:min-h-[26rem]">
        <ul
          className="grid grid-cols-3 gap-x-3 gap-y-5 px-1 sm:gap-x-6"
          aria-label={`${words.plural[0]!.toUpperCase()}${words.plural.slice(1)} on the table`}
        >
          {Array.from({ length: count }, (_, i) => {
            // Gifts sit at casual angles if the look has that touch on, straight otherwise.
            const tilt = giftTilt ? TILTS[i % TILTS.length]! : 0;
            return (
              <li key={i} className="relative aspect-square">
                <AnimatePresence>
                  {!picking && (
                    <motion.button
                      type="button"
                      layoutId={`parcel-${i}`}
                      onClick={() => onPick(i)}
                      disabled={!settled}
                      aria-label={`Pick ${words.noun} ${i + 1} of ${count}`}
                      className="absolute inset-0 rounded-2xl"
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
                          : {
                              type: "spring",
                              stiffness: 260,
                              damping: 14,
                              delay: DROP_DELAY + i * DROP_STAGGER,
                            }
                      }
                      whileHover={
                        reduce || !settled
                          ? undefined
                          : {
                              rotate: [tilt, tilt - 7, tilt + 7, tilt - 3, tilt],
                              transition: { duration: 0.5 },
                            }
                      }
                      whileTap={settled ? { scale: 0.94 } : undefined}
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
              </li>
            );
          })}
        </ul>

        {/*
          The stage: the chosen parcel lifts to the centre of the table's original area (the first
          23/26rem, the table's minimum height), so it lands in the same spot however many parcels
          there are. With a long table the page scrolls back up to it.
        */}
        {picking && chosen !== null && (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-[23rem] items-center justify-center sm:h-[26rem]">
            <motion.div
              layoutId={`parcel-${chosen}`}
              className="w-56 sm:w-64"
              initial={false}
              animate={{ rotate: 0, scale: phase === "lifting" ? [1, 1.06, 1] : 1 }}
              // Springs only take two keyframes, so the little pulse uses a timed ease instead.
              transition={{
                default: { type: "spring", stiffness: 120, damping: 16 },
                scale: { duration: 0.9, times: [0, 0.5, 1], ease: "easeInOut" },
              }}
            >
              <ParcelArt variant={chosen} opening={phase === "unwrapping"} mouthRef={mouthRef} />
            </motion.div>
          </div>
        )}
      </div>
    </LayoutGroup>
  );
}
