"use client";

import { useState } from "react";
import {
  roundName,
  type MeResponse,
  type RsvpStatus,
  dayInSentence,
  isPastDay,
  isToday,
  onDay,
} from "@santa/shared";
import { errorMessage } from "@/lib/api";
import { useWording } from "@/lib/wording";
import { PaperCard, TapeLabel } from "../Craft";
import { GiftIcon, MoonIcon, SparklesIcon } from "../Icons";
import { ParcelArt } from "../ParcelArt";
import { RoundDetails } from "./AfterCard";
import { useParticipantClient } from "./client";

/**
 * Shown while the round is a draft: the theme up front, the key dates, and "I'm joining" /
 * "I'm skipping for now". Only people who join are in the draw.
 */
export function ComingSoon({ me, token }: { me: MeResponse; token: string }) {
  const round = me.round!;
  const client = useParticipantClient();
  const words = useWording();
  const [rsvp, setRsvp] = useState<RsvpStatus | null>(me.rsvp);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // The draw day, unless it has already passed without a draw (then it's just "soon").
  const drawDate = round.drawDate && !isPastDay(round.drawDate) ? round.drawDate : null;

  async function answer(joining: boolean) {
    setSaving(true);
    setError("");
    try {
      const res = await client.rsvp(token, joining);
      setRsvp(res.rsvp);
    } catch (err) {
      setError(errorMessage(err));
    }
    setSaving(false);
  }

  return (
    <>
      <header className="text-center">
        <TapeLabel>{roundName(round.label)}</TapeLabel>
        <h1 className="font-hand mt-4 text-6xl leading-none font-bold sm:text-7xl">
          Hi {me.person.name}!
        </h1>
        <p className="mt-3 text-lg font-bold tracking-widest text-ink-soft uppercase">
          Coming soon
        </p>
      </header>

      <PaperCard
        className="mt-8 px-6 pt-10 pb-8 text-center sm:px-9"
        tape="var(--color-mustard)"
        tilt={-0.6}
      >
        <div className="mx-auto w-24">
          <ParcelArt variant={2} />
        </div>
        <p className="label mt-4">This month's theme</p>
        <p className="font-hand text-5xl leading-tight font-bold text-berry sm:text-6xl">
          {round.theme}
        </p>
        <p className="mt-3 text-lg">
          {drawDate ? (
            <>
              Names get drawn <strong>{onDay(drawDate)}</strong>.
            </>
          ) : (
            "Names get drawn soon."
          )}
        </p>

        <hr className="my-6 border-t-2 [border-style:var(--stitch)] border-ink/15" />
        <RoundDetails round={round} showDrawDate showTheme={false} />
      </PaperCard>

      <PaperCard
        className="mt-8 px-6 pt-9 pb-8 text-center sm:px-9"
        tape="var(--color-pine)"
        tilt={0.5}
      >
        {!me.canRsvp ? (
          <>
            <h2 className="font-hand text-4xl font-bold">Not on the list this time</h2>
            <p className="mt-2 text-lg">
              You're not part of this round. If you'd like to join, ask the organizer.
            </p>
          </>
        ) : rsvp === null ? (
          <>
            <h2 className="font-hand text-4xl font-bold">Are you in?</h2>
            <p className="mt-2 text-lg">
              Only people who join are in the draw
              {drawDate ? (
                isToday(drawDate) ? (
                  <>, and names get drawn today, so let us know soon</>
                ) : (
                  <>, so let us know before {dayInSentence(drawDate)}</>
                )
              ) : null}
              .
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                className="btn-primary px-7 text-lg"
                disabled={saving}
                onClick={() => answer(true)}
              >
                <GiftIcon className="h-5 w-5" />
                I'm joining
              </button>
              <button
                type="button"
                className="btn-ghost px-7 text-lg"
                disabled={saving}
                onClick={() => answer(false)}
              >
                <MoonIcon className="h-5 w-5" />
                I'm skipping for now
              </button>
            </div>
          </>
        ) : rsvp === "joining" ? (
          <>
            <h2 className="font-hand flex items-center justify-center gap-2 text-4xl font-bold text-pine">
              You're in!
              <SparklesIcon className="h-7 w-7" />
            </h2>
            <p className="mt-2 text-lg">
              Come back to this same link {drawDate ? onDay(drawDate) : "after the draw"} to pick
              your {words.noun}.
            </p>
            <button
              type="button"
              className="btn-ghost mt-5 min-h-9 px-4 py-1 text-sm"
              disabled={saving}
              onClick={() => answer(false)}
            >
              <MoonIcon />
              Actually, I'll skip this one
            </button>
          </>
        ) : (
          <>
            <h2 className="font-hand text-4xl font-bold">No worries!</h2>
            <p className="mt-2 text-lg">
              You're sitting this one out. Changed your mind? You can still join until names are
              drawn.
            </p>
            <button
              type="button"
              className="btn-primary mt-5"
              disabled={saving}
              onClick={() => answer(true)}
            >
              <GiftIcon />
              I'm joining after all
            </button>
          </>
        )}
        <p role="status" className="mt-4 min-h-6 font-bold text-berry">
          {error}
        </p>
      </PaperCard>
    </>
  );
}
