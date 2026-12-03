"use client";

import { motion, useReducedMotion } from "motion/react";
import { DIY_GIFT_IDEAS, type PublicRound, type Receiver } from "@santa/shared";
import { Bullet } from "../Bullet";
import { Heart, PaperCard } from "../Craft";

export function formatExchangeDate(isoDate: string) {
  const date = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long" });
}

/** Three gift ideas that stay the same for this giftee across reloads. */
function ideasFor(name: string) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const ideas = [...DIY_GIFT_IDEAS];
  const out: string[] = [];
  while (out.length < 3 && ideas.length) out.push(ideas.splice(hash % ideas.length, 1)[0]!);
  return out;
}

/** The round's key details in big hand lettering; optionally includes the drawing day. */
export function RoundDetails({
  round,
  showDrawDate = false,
  showTheme = true,
}: {
  round: PublicRound;
  showDrawDate?: boolean;
  showTheme?: boolean;
}) {
  const items: [string, string][] = [
    ...(showTheme ? [["Theme", round.theme] as [string, string]] : []),
    ["Budget", round.budget || "Whatever feels right"],
    ...(showDrawDate && round.drawDate
      ? [["Drawing day", formatExchangeDate(round.drawDate)] as [string, string]]
      : []),
    ["Exchange day", formatExchangeDate(round.exchangeDate)],
  ];
  return (
    <dl
      // Literal class names, so Tailwind can see them: 2 → 2 columns, 3 → 3, 4 → a 2×2 grid.
      className={`grid grid-cols-1 gap-4 text-center ${items.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}
    >
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className="label">{label}</dt>
          <dd className="font-hand text-3xl leading-tight font-bold text-balance text-pine">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

interface Props {
  round: PublicRound;
  receiver: Receiver;
  /** Delay before sliding in, so it follows the reveal. */
  delay?: number;
  /** Show it in place with no entrance (the reveal already slid it in; see RisingCard). */
  instant?: boolean;
}

/** Slides up after the reveal: the round details and a few DIY gift ideas. */
export function AfterCard({ round, receiver, delay = 0, instant = false }: Props) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      initial={instant ? false : reduce ? { opacity: 0 } : { y: 80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={
        reduce ? { duration: 0.4, delay } : { type: "spring", stiffness: 120, damping: 18, delay }
      }
      className="mt-10 space-y-8"
    >
      <PaperCard className="px-6 pt-9 pb-7 sm:px-9" tape="var(--color-berry)" tilt={-0.6}>
        <RoundDetails round={round} />

        <hr className="my-6 border-t-2 [border-style:var(--stitch)] border-ink/15" />

        <h2 className="font-hand text-center text-3xl font-bold">Make it by hand</h2>
        <p className="mt-1 text-center text-sm text-ink-soft">
          A few DIY ideas to get you started:
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          {ideasFor(receiver.name).map((idea, i) => (
            <li
              key={idea}
              className="flex items-center gap-3 rounded-xl border-2 [border-style:var(--stitch)] border-ink/20 bg-well/50 px-4 py-3 font-semibold"
            >
              <Bullet
                color={["var(--color-berry)", "var(--color-pine)", "var(--color-mustard)"][i % 3]!}
              />
              {idea}
            </li>
          ))}
        </ul>
      </PaperCard>

      <p className="text-center font-semibold text-ink/80">
        <Heart className="mr-1 inline h-5 w-5 align-[-3px]" />
        Not sure what they'd love? Chat with people who know them. Just keep it secret!
      </p>
    </motion.div>
  );
}
