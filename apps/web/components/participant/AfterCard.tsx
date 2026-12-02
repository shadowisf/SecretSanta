"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import {
  DIY_GIFT_IDEAS,
  HINT_MAX_LENGTH,
  type HintResponse,
  type PublicRound,
  type Receiver,
} from "@santa/shared";
import { api, errorMessage } from "@/lib/api";
import { Button, Heart, PaperCard } from "../Craft";

export function formatExchangeDate(isoDate: string) {
  const date = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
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

interface Props {
  token: string;
  round: PublicRound;
  receiver: Receiver;
  myHint: string | null;
  /** Delay before sliding in, so it follows the reveal. */
  delay?: number;
}

/** Slides up after the reveal: the round details, the giftee's hint, ideas, and your own hint. */
export function AfterCard({ token, round, receiver, myHint, delay = 0 }: Props) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { y: 80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={
        reduce ? { duration: 0.4, delay } : { type: "spring", stiffness: 120, damping: 18, delay }
      }
      className="mt-10 space-y-8"
    >
      <PaperCard className="px-6 pt-9 pb-7 sm:px-9" tape="#C8414B" tilt={-0.6}>
        <dl className="grid grid-cols-1 gap-4 text-center sm:grid-cols-3">
          <div>
            <dt className="label">Theme</dt>
            <dd className="font-hand text-3xl leading-tight font-bold text-pine">{round.theme}</dd>
          </div>
          <div>
            <dt className="label">Budget</dt>
            <dd className="font-hand text-3xl leading-tight font-bold text-pine">
              {round.budget || "Whatever feels right"}
            </dd>
          </div>
          <div>
            <dt className="label">Exchange day</dt>
            <dd className="font-hand text-3xl leading-tight font-bold text-pine">
              {formatExchangeDate(round.exchangeDate)}
            </dd>
          </div>
        </dl>

        <hr className="my-6 border-t-2 border-dashed border-ink/15" />

        <h2 className="font-hand text-center text-3xl font-bold">A hint from {receiver.name}</h2>
        {receiver.hint ? (
          <blockquote className="mx-auto mt-3 max-w-md -rotate-1 rounded-lg bg-mustard/25 px-5 py-4 text-center text-lg font-semibold">
            “{receiver.hint}”
          </blockquote>
        ) : (
          <p className="mt-2 text-center text-ink-soft">
            {receiver.name} hasn't left a hint yet. Check back closer to the day!
          </p>
        )}

        <hr className="my-6 border-t-2 border-dashed border-ink/15" />

        <h2 className="font-hand text-center text-3xl font-bold">Make it by hand</h2>
        <p className="mt-1 text-center text-sm text-ink-soft">
          A few DIY ideas to get you started:
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          {ideasFor(receiver.name).map((idea, i) => (
            <li
              key={idea}
              className="flex items-center gap-3 rounded-xl border-2 border-dashed border-ink/20 bg-white/50 px-4 py-3 font-semibold"
            >
              <Button className="h-6 w-6 shrink-0" color={["#C8414B", "#2F5D50", "#E2A73B"][i]} />
              {idea}
            </li>
          ))}
        </ul>
      </PaperCard>

      <HintEditor token={token} initial={myHint} />

      <p className="text-center font-semibold text-ink/80">
        <Heart className="mr-1 inline h-5 w-5 align-[-3px]" />
        Keep it secret — see you on exchange day!
      </p>
    </motion.div>
  );
}

function HintEditor({ token, initial }: { token: string; initial: string | null }) {
  const [text, setText] = useState(initial ?? "");
  const [saved, setSaved] = useState(initial ?? "");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setStatus("saving");
    try {
      const res = await api<HintResponse>(`/me/${encodeURIComponent(token)}/hint`, {
        method: "PUT",
        body: { text },
      });
      setText(res.hint);
      setSaved(res.hint);
      setStatus("saved");
    } catch (err) {
      setError(errorMessage(err));
      setStatus("error");
    }
  }

  const remaining = HINT_MAX_LENGTH - text.length;
  const dirty = text.trim() !== saved;

  return (
    <PaperCard className="px-6 pt-9 pb-7 sm:px-9" tape="#2F5D50" tilt={0.5}>
      <form onSubmit={save}>
        <label htmlFor="hint" className="font-hand block text-center text-3xl font-bold">
          Leave a hint for your Secret Santa
        </label>
        <p className="mt-1 mb-4 text-center text-sm text-ink-soft">
          Whoever drew you will see this. Things you love, colours, hobbies…
        </p>
        <textarea
          id="hint"
          className="field min-h-24 resize-none text-lg"
          maxLength={HINT_MAX_LENGTH}
          placeholder="I love plants 🌱 and anything mustard yellow"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setStatus("idle");
          }}
          aria-describedby="hint-count"
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <span
            id="hint-count"
            className={`text-sm ${remaining < 15 ? "text-berry" : "text-ink-soft"}`}
          >
            {remaining} characters left
          </span>
          <div className="flex items-center gap-3">
            <span role="status" className="text-sm font-bold">
              {status === "saved" && <span className="text-pine">Saved ✓</span>}
              {status === "error" && <span className="text-berry">{error}</span>}
            </span>
            <button type="submit" className="btn-pine" disabled={status === "saving" || !dirty}>
              {status === "saving" ? "Saving…" : "Save hint"}
            </button>
          </div>
        </div>
      </form>
    </PaperCard>
  );
}
