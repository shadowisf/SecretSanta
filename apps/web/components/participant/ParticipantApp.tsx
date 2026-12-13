"use client";

import { motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { roundName, type Look, type MeResponse, type Receiver } from "@santa/shared";
import { api, ApiError, errorMessage } from "@/lib/api";
import { prepareCelebration } from "@/lib/confetti";
import { LookContext, useLook, useLookPolling, useRememberedLook } from "@/lib/look";
import { useWording } from "@/lib/wording";
import { PaperCard, TapeLabel } from "../Craft";
import { GiftTag } from "../GiftTag";
import { GiftIcon, MoonIcon, RefreshIcon } from "../Icons";
import { RememberedLook } from "../RememberedLook";
import { ParcelArt } from "../ParcelArt";
import { AfterCard } from "./AfterCard";
import { ComingSoon } from "./ComingSoon";
import { Gallery, GiftPhoto } from "./GiftPhotos";
import { RisingCard } from "./RisingCard";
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

  // Keep the round's look live: if the organizer changes it, an open page restyles in place
  // (only the look is updated, so a pick or reveal in progress isn't disturbed).
  const [liveLook, setLiveLook] = useState<Look | null>(null);
  const checkLook = useCallback(() => {
    api<MeResponse>(`/me/${encodeURIComponent(token)}`)
      .then((fresh) => {
        const look = fresh.round?.look ?? null;
        // Only when it actually changed, so the page doesn't re-render every poll.
        setLiveLook((old) => (JSON.stringify(old) === JSON.stringify(look) ? old : look));
      })
      .catch(() => {});
  }, [token]);
  useLookPolling(checkLook);

  return (
    <main className="mx-auto w-full max-w-[52rem] px-4 pt-8 pb-16 sm:pt-12">
      {state.status === "loading" && (
        <RememberedLook>
          <Loading />
        </RememberedLook>
      )}
      {state.status === "error" && (
        <RememberedLook>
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
        </RememberedLook>
      )}
      {state.status === "ready" && (
        <ParticipantView
          me={
            liveLook && state.me.round
              ? { ...state.me, round: { ...state.me.round, look: liveLook } }
              : state.me
          }
          token={token}
        />
      )}
    </main>
  );
}

/** Everything after loading: coming soon, not in this draw, the parcel table, or the reveal. */
export function ParticipantView({ me: loaded, token }: { me: MeResponse; token: string }) {
  // After joining late, the page switches to the fresh data (now in the draw) without a reload.
  const [joined, setJoined] = useState<MeResponse | null>(null);
  const me = joined ? { ...joined, round: loaded.round } : loaded;
  // The page takes on the round's look, parcels included. Between rounds it keeps the last look
  // this browser saw, so it doesn't drop back to the default parcel.
  const remembered = useRememberedLook();
  const look = me.round?.look ?? remembered;
  useLook(look);
  return (
    <LookContext.Provider value={look}>
      <ParticipantScreen me={me} token={token} onJoined={setJoined} />
    </LookContext.Provider>
  );
}

function ParticipantScreen({
  me,
  token,
  onJoined,
}: {
  me: MeResponse;
  token: string;
  onJoined: (me: MeResponse) => void;
}) {
  if (!me.round) {
    return (
      <Notice
        title={`Hi ${me.person.name}!`}
        body="The next Secret Santa round is coming soon. When the organizer draws names, your gift will be waiting right here, on this same link."
        sleeping
        footer={<Gallery token={token} />}
      />
    );
  }
  if (me.round.status === "draft") {
    return (
      <>
        <ComingSoon me={me} token={token} />
        {/* last round's gifts, while the next one is coming up */}
        <Gallery token={token} />
      </>
    );
  }
  if (!me.participating && me.canJoinLate) {
    return <LateJoin me={me} token={token} onJoined={onJoined} />;
  }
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
  const words = useWording();
  // For the reveal (see RisingCard): the open box's rim, the card's final spot, and the table.
  const mouthRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);

  async function pick(index: number) {
    if (phase !== "table") return;
    setError(null);
    setChosen(index);
    const picked = client.pick(token);
    void prepareCelebration(); // load it now so the burst doesn't stall the zoom later
    // With a long table they may have scrolled down: glide back to the top, where the chosen
    // parcel is heading (the stage sits just under the heading).
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    try {
      if (reduce) {
        setReceiver((await picked).receiver);
        setPhase("revealed");
        return;
      }
      setPhase("lifting");
      const [res] = await Promise.all([picked, wait(900)]);
      setReceiver(res.receiver);
      // Ribbon, lid, then the card rises and zooms: all driven by RisingCard, which calls
      // finishReveal once the card has landed.
      setPhase("unwrapping");
    } catch (err) {
      setError(errorMessage(err));
      setChosen(null);
      setPhase("table");
    }
  }

  // From the pick until the final layout, the person can't scroll (wheel, touch or keys). Blocking
  // input rather than hiding overflow keeps the scrollbar, so nothing shifts sideways, and still
  // lets the page glide itself back to the top.
  const animating = phase === "lifting" || phase === "unwrapping";
  useEffect(() => {
    if (!animating) return;
    const block = (e: Event) => e.preventDefault();
    const scrollKeys = new Set([" ", "PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown"]);
    const blockKeys = (e: KeyboardEvent) => {
      if (scrollKeys.has(e.key)) e.preventDefault();
    };
    window.addEventListener("wheel", block, { passive: false });
    window.addEventListener("touchmove", block, { passive: false });
    window.addEventListener("keydown", blockKeys);
    return () => {
      window.removeEventListener("wheel", block);
      window.removeEventListener("touchmove", block);
      window.removeEventListener("keydown", blockKeys);
    };
  }, [animating]);

  // The card has landed exactly where the static reveal shows it, so swapping now moves nothing.
  const finishReveal = useCallback(() => {
    setJustRevealed(true);
    setPhase("revealed");
  }, []);

  const unwrapping = phase === "unwrapping" && receiver !== null && !reduce;

  return (
    <>
      <header className="text-center">
        <TapeLabel>{roundName(round.label)}</TapeLabel>
        <h1 className="font-hand mt-4 text-6xl leading-none font-bold sm:text-7xl">
          Hi {me.person.name}!
        </h1>
      </header>

      {/* Announces the reveal to screen readers. */}
      <p aria-live="polite" className="sr-only">
        {phase === "revealed" && receiver ? `You're gifting ${receiver.name}!` : ""}
      </p>

      <div className="relative mt-8">
        {/*
          Keys keep these two sections as separate elements: otherwise React reuses one <section>
          and the revealed card would inherit the table's "hidden" style from the zoom.
        */}
        {phase === "revealed" && receiver ? (
          <section key="revealed">
            <div className="mx-auto w-72 sm:w-80">
              <GiftTag name={receiver.name} color={receiver.color} />
            </div>
            {/* After the zoom it's already in place (slid in during the reveal), so no entrance. */}
            <AfterCard
              round={round}
              receiver={receiver}
              instant={justRevealed}
              showIdeas={me.can.seeIdeas}
            />
            {me.can.sharePhotos && (
              <div className="mt-8">
                <GiftPhoto token={token} gifteeName={receiver.name} hasPhoto={me.hasPhoto} />
              </div>
            )}
            {me.can.seeGallery && <Gallery token={token} />}
          </section>
        ) : (
          <section key="table" ref={tableRef} aria-labelledby="pick-heading">
            <div className="mb-6 text-center">
              <h2 id="pick-heading" className="font-hand text-4xl font-bold">
                {phase === "table" ? words.question : words.opening}
              </h2>
              <p className="text-ink-soft">{phase === "table" ? words.hint : words.openingHint}</p>
            </div>
            <ParcelTable
              count={parcelCount}
              phase={phase === "revealed" ? "unwrapping" : phase}
              chosen={chosen}
              onPick={pick}
              mouthRef={mouthRef}
            />
            {error && (
              <p role="alert" className="mt-4 text-center font-bold text-berry">
                {error}
              </p>
            )}
          </section>
        )}

        {unwrapping && (
          <>
            {/*
              An invisible copy of the card exactly where the static reveal will show it (the top
              of this block, centred), so the rising card knows its final spot.
            */}
            <div className="pointer-events-none absolute inset-x-0 top-0" aria-hidden="true">
              <div ref={targetRef} className="invisible mx-auto w-72 sm:w-80">
                <GiftTag name={receiver.name} color={receiver.color} />
              </div>
              {/* The details card in its final place, hidden until it slides in with the zoom. */}
              <div ref={detailsRef} style={{ opacity: 0 }}>
                <AfterCard round={round} receiver={receiver} instant showIdeas={me.can.seeIdeas} />
              </div>
            </div>
            <RisingCard
              receiver={receiver}
              mouthRef={mouthRef}
              targetRef={targetRef}
              tableRef={tableRef}
              detailsRef={detailsRef}
              onDone={finishReveal}
            />
          </>
        )}
      </div>
    </>
  );
}

/**
 * Names are drawn but this person never answered: they can still join, and joining takes them
 * straight to the gifts on the table.
 */
function LateJoin({
  me,
  token,
  onJoined,
}: {
  me: MeResponse;
  token: string;
  onJoined: (me: MeResponse) => void;
}) {
  const client = useParticipantClient();
  const words = useWording();
  const [busy, setBusy] = useState<"join" | "skip" | null>(null);
  const [skipped, setSkipped] = useState(false);
  const [error, setError] = useState("");
  const round = me.round!;

  if (skipped) {
    return (
      <Notice
        title="No worries!"
        body={`You're skipping ${roundName(round.label)}. See you next round.`}
        sleeping
      />
    );
  }
  return (
    <div className="pt-10">
      <PaperCard className="mx-auto max-w-md px-7 pt-10 pb-8 text-center" tilt={-1}>
        <TapeLabel>{roundName(round.label)}</TapeLabel>
        <div className="mx-auto mt-5 w-28">
          <ParcelArt variant={2} />
        </div>
        <h1 className="font-hand mt-3 text-5xl leading-none font-bold">Hi {me.person.name}!</h1>
        <p className="mt-4 text-lg">
          Names are already drawn, but there's still room for you. Join now and pick your{" "}
          {words.noun} straight away.
        </p>
        {error && (
          <p role="alert" className="mt-4 font-bold text-berry">
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            className="btn-primary"
            disabled={busy !== null}
            onClick={async () => {
              setBusy("join");
              setError("");
              try {
                onJoined(await client.join(token));
              } catch (err) {
                setError(errorMessage(err));
                setBusy(null);
              }
            }}
          >
            <GiftIcon />
            {busy === "join" ? "Joining…" : "I'm joining"}
          </button>
          <button
            type="button"
            className="btn-ghost"
            disabled={busy !== null}
            onClick={async () => {
              setBusy("skip");
              setError("");
              try {
                await client.rsvp(token, false);
                setSkipped(true);
              } catch (err) {
                setError(errorMessage(err));
                setBusy(null);
              }
            }}
          >
            <MoonIcon />
            I'm skipping
          </button>
        </div>
      </PaperCard>
    </div>
  );
}

function Loading() {
  const reduce = useReducedMotion();
  // The remembered theme's gift and its name ("Finding your stocking…").
  const words = useWording();
  return (
    <div className="flex flex-col items-center pt-20" role="status">
      <motion.div
        className="w-32"
        animate={reduce ? undefined : { y: [0, -10, 0], rotate: [-3, 3, -3] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
      >
        <ParcelArt variant={0} />
      </motion.div>
      <p className="font-hand mt-4 text-3xl">Finding your {words.noun}…</p>
    </div>
  );
}

export function Notice({
  title,
  body,
  action,
  sleeping = false,
  footer,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
  sleeping?: boolean;
  /** Shown below the card (e.g. last round's gift photos). */
  footer?: React.ReactNode;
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
      {footer}
    </div>
  );
}
