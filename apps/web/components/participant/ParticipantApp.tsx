"use client";

import { motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { roundName, type MeResponse, type Receiver } from "@santa/shared";
import { api, ApiError, errorMessage } from "@/lib/api";
import { celebrate } from "@/lib/confetti";
import { PaperCard, TapeLabel } from "../Craft";
import { GiftTag } from "../GiftTag";
import { RefreshIcon } from "../Icons";
import { ParcelArt } from "../ParcelArt";
import { AfterCard } from "./AfterCard";
import { ComingSoon } from "./ComingSoon";
import { useParticipantClient } from "./client";
import { ParcelTable, type PickPhase } from "./ParcelTable";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string; notFound: boolean }
  | { status: "ready"; me: MeResponse };

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function ParticipantApp({ token }: { token: string }) {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  const load = useCallback(async () => {
    try {
      const me = await api<MeResponse>(`/me/${encodeURIComponent(token)}`);
      setState({ status: "ready", me });
    } catch (err) {
      setState({
        status: "error",
        message: errorMessage(err),
        notFound: err instanceof ApiError && err.status === 404,
      });
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pt-8 pb-16 sm:pt-12">
      {state.status === "loading" && <Loading />}
      {state.status === "error" && (
        <Notice
          title={state.notFound ? "Hmm, that link doesn't look right" : "Something went wrong"}
          body={state.message}
          action={
            state.notFound ? undefined : (
              <button type="button" className="btn-primary" onClick={() => void load()}>
                <RefreshIcon />
                Try again
              </button>
            )
          }
        />
      )}
      {state.status === "ready" && <ParticipantView me={state.me} token={token} />}
    </main>
  );
}

/** Everything after loading: coming soon, not in this draw, the parcel table, or the reveal. */
export function ParticipantView({ me, token }: { me: MeResponse; token: string }) {
  if (!me.round) {
    return (
      <Notice
        title={`Hi ${me.person.name}!`}
        body="The next Secret Santa round is coming soon. When the organizer draws names, your parcel will be waiting right here — same link."
        sleeping
      />
    );
  }
  if (me.round.status === "draft") return <ComingSoon me={me} token={token} />;
  if (!me.participating) {
    return (
      <Notice
        title={`Hi ${me.person.name}!`}
        body={`You're not part of the ${roundName(me.round.label)} draw. If you'd like to join in, ask the organizer to add you next month.`}
      />
    );
  }
  return <Round me={me} token={token} />;
}

function Round({ me, token }: { me: MeResponse; token: string }) {
  const round = me.round!;
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<PickPhase | "revealed">(me.hasPicked ? "revealed" : "table");
  const [chosen, setChosen] = useState<number | null>(null);
  const [receiver, setReceiver] = useState<Receiver | null>(me.receiver);
  const [justRevealed, setJustRevealed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const parcelCount = Math.min(Math.max(me.participantCount, 3), 9);
  const client = useParticipantClient();

  async function pick(index: number) {
    if (phase !== "table") return;
    setError(null);
    setChosen(index);
    const picked = client.pick(token);
    try {
      if (reduce) {
        setReceiver((await picked).receiver);
      } else {
        setPhase("lifting");
        const [res] = await Promise.all([picked, wait(900)]);
        setReceiver(res.receiver);
        setPhase("unwrapping");
        await wait(1500);
        void celebrate();
      }
      setJustRevealed(true);
      setPhase("revealed");
    } catch (err) {
      setError(errorMessage(err));
      setChosen(null);
      setPhase("table");
    }
  }

  return (
    <>
      <header className="text-center">
        <TapeLabel>{roundName(round.label)}</TapeLabel>
        <h1 className="font-hand mt-4 text-6xl leading-none font-bold sm:text-7xl">
          Hi {me.person.name}!
        </h1>
        <p className="mt-3 text-lg">
          This month's theme: <strong className="text-berry">{round.theme}</strong>
        </p>
      </header>

      {/* Announces the reveal to screen readers. */}
      <p aria-live="polite" className="sr-only">
        {phase === "revealed" && receiver ? `You're gifting ${receiver.name}!` : ""}
      </p>

      {phase === "revealed" ? (
        receiver && (
          <section className="mt-8">
            <div className="relative">
              <GiftTag name={receiver.name} color={receiver.color} swing={justRevealed} />
              <div className="mx-auto -mt-6 w-36 opacity-90">
                <ParcelArt variant={chosen ?? 0} opened />
              </div>
            </div>
            <AfterCard
              round={round}
              receiver={receiver}
              delay={justRevealed && !reduce ? 0.9 : 0}
            />
          </section>
        )
      ) : (
        <section className="mt-8" aria-labelledby="pick-heading">
          <div className="mb-6 text-center">
            <h2 id="pick-heading" className="font-hand text-4xl font-bold">
              {phase === "table" ? "Pick a parcel" : "Unwrapping…"}
            </h2>
            <p className="text-ink-soft">
              {phase === "table"
                ? "One of them has your giftee's name inside. Trust your heart."
                : "Careful with the ribbon!"}
            </p>
          </div>
          <div className="rounded-3xl bg-[#c9a676]/60 px-3 py-6 shadow-[inset_0_2px_12px_rgb(59_47_42/0.25)] sm:px-6">
            <ParcelTable count={parcelCount} phase={phase} chosen={chosen} onPick={pick} />
          </div>
          {error && (
            <p role="alert" className="mt-4 text-center font-bold text-berry">
              {error}
            </p>
          )}
        </section>
      )}
    </>
  );
}

function Loading() {
  const reduce = useReducedMotion();
  return (
    <div className="flex flex-col items-center pt-20" role="status">
      <motion.div
        className="w-32"
        animate={reduce ? undefined : { y: [0, -10, 0], rotate: [-3, 3, -3] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
      >
        <ParcelArt variant={0} />
      </motion.div>
      <p className="font-hand mt-4 text-3xl">Finding your parcel…</p>
    </div>
  );
}

export function Notice({
  title,
  body,
  action,
  sleeping = false,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
  sleeping?: boolean;
}) {
  return (
    <div className="pt-10">
      <PaperCard className="mx-auto max-w-md px-7 pt-10 pb-8 text-center" tilt={-1}>
        <div className="mx-auto w-28">
          <ParcelArt variant={sleeping ? 3 : 1} />
        </div>
        {sleeping && (
          <p className="font-hand -mt-2 text-2xl text-ink-soft" aria-hidden="true">
            z z z
          </p>
        )}
        <h1 className="font-hand mt-3 text-5xl leading-none font-bold">{title}</h1>
        <p className="mt-4 text-lg">{body}</p>
        {action && <div className="mt-6">{action}</div>}
      </PaperCard>
    </div>
  );
}
