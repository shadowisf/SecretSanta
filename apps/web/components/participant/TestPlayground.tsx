"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FALLBACK_LOOK,
  PERSON_COLORS,
  type AdminRound,
  type Look,
  type MeResponse,
  type RsvpStatus,
} from "@santa/shared";
import { api } from "@/lib/api";
import { useLookPolling } from "@/lib/look";
import { CheckIcon, EyeIcon, RefreshIcon, XIcon } from "../Icons";
import { Modal } from "../admin/Modal";
import { RememberedLook } from "../RememberedLook";
import { ParticipantClientProvider, type ParticipantClient } from "./client";
import { Notice, ParticipantView } from "./ParticipantApp";
import { Sep } from "../Sep";

type Scenario =
  "pick" | "picked" | "coming-soon" | "not-in-draw" | "no-round" | "broken-link" | "late-join";

const SCENARIOS: { id: Scenario; label: string; hint: string }[] = [
  { id: "pick", label: "Pick a parcel", hint: "Names drawn, hasn't picked yet" },
  { id: "picked", label: "Already picked", hint: "Shows the reveal straight away" },
  { id: "coming-soon", label: "Coming soon", hint: "Draft round: join or skip" },
  { id: "not-in-draw", label: "Not in this draw", hint: "Drawn, but they didn't join" },
  { id: "late-join", label: "Join after the draw", hint: "Never answered; names are drawn" },
  { id: "no-round", label: "No round open", hint: "Between rounds" },
  { id: "broken-link", label: "Broken link", hint: "Unknown or old link" },
];

interface Settings {
  scenario: Scenario;
  name: string;
  giftee: string;
  theme: string;
  budget: string;
  parcels: number;
  rsvp: RsvpStatus | null;
  canRsvp: boolean;
  /** A look id (see the Theme tab). */
  look: string;
}

const DEFAULTS: Settings = {
  scenario: "pick",
  name: "Les",
  giftee: "Les",
  theme: "DIY with Love",
  budget: "Minimum of AED 15",
  parcels: 6,
  rsvp: null,
  canRsvp: true,
  look: "default",
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Builds what the API would return for the chosen scenario. */
function fakeMe(s: Settings, looks: Look[]): MeResponse {
  const giftee = { name: s.giftee, color: PERSON_COLORS[3] };
  const base: MeResponse = {
    person: { name: s.name, color: PERSON_COLORS[0] },
    round: null,
    participating: false,
    participantCount: 0,
    hasPicked: false,
    receiver: null,
    rsvp: null,
    canRsvp: false,
    canJoinLate: false,
    hasPhoto: false,
    can: { sharePhotos: true, seeGallery: true, seeIdeas: true },
  };
  if (s.scenario === "no-round") return base;
  const round = {
    id: "test-round",
    label: "December 2026",
    theme: s.theme,
    budget: s.budget,
    drawDate: "2026-12-10",
    exchangeDate: "2026-12-20",
    look: looks.find((l) => l.id === s.look) ?? FALLBACK_LOOK,
  };
  if (s.scenario === "coming-soon") {
    return { ...base, round: { ...round, status: "draft" }, rsvp: s.rsvp, canRsvp: s.canRsvp };
  }
  const drawn = { ...base, round: { ...round, status: "drawn" as const } };
  if (s.scenario === "not-in-draw") return drawn;
  if (s.scenario === "late-join") return { ...drawn, canJoinLate: true };
  return {
    ...drawn,
    participating: true,
    participantCount: s.parcels,
    hasPicked: s.scenario === "picked",
    receiver: s.scenario === "picked" ? giftee : null,
  };
}

/**
 * The participant page with fake data. Picking plays the full animation; nothing is saved, so a
 * refresh (or "Start over") goes straight back to the parcel table.
 */
export function TestPlayground() {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);

  // The looks from the Theme tab, and the one the open round uses, kept live. This page only
  // exists on the local dev server, where the admin API answers without a password; if it doesn't,
  // it stays on the Default look. It only switches look when the round's look changes, so a look
  // picked in Preview states isn't overridden.
  const [looks, setLooks] = useState<Look[]>([]);
  const lastSeenLook = useRef<string | null>(null);
  // Nothing is shown until the first check has answered: rendering straight away would paint the
  // Default look for a moment and then switch (a flicker on every refresh). Until then the page
  // keeps the look the browser remembered (see lib/lookBoot.ts).
  const [lookReady, setLookReady] = useState(false);
  const checkLook = useCallback(() => {
    const looksLoaded = api<{ looks: Look[] }>("/admin/looks").then(({ looks }) =>
      setLooks((old) => (JSON.stringify(old) === JSON.stringify(looks) ? old : looks)),
    );
    const roundLoaded = api<{ rounds: AdminRound[] }>("/admin/rounds").then(({ rounds }) => {
      const look = rounds.find((r) => r.status !== "closed")?.look;
      if (!look || look === lastSeenLook.current) return;
      lastSeenLook.current = look;
      setSettings((s) => ({ ...s, look }));
    });
    void Promise.allSettled([looksLoaded, roundLoaded]).then(() => setLookReady(true));
  }, []);
  useEffect(() => checkLook(), [checkLook]);
  useLookPolling(checkLook);
  const [open, setOpen] = useState(false);
  // Bumping this remounts the view, resetting any pick or answer.
  const [run, setRun] = useState(0);

  const client = useMemo<ParticipantClient>(
    () => ({
      pick: async () => {
        await wait(300);
        return { receiver: { name: settings.giftee, color: PERSON_COLORS[3] } };
      },
      rsvp: async (_token, joining) => {
        await wait(300);
        return { rsvp: joining ? "joining" : "skipping" };
      },
      // Photos stay in this browser tab (nothing is saved).
      uploadPhoto: async (_token, photo) => {
        await wait(300);
        return URL.createObjectURL(photo);
      },
      removePhoto: async () => {
        await wait(200);
      },
      photoUrl: () => "",
      gallery: async () => ({ round: null, items: [] }),
      // Joining late: now in the draw, straight to the table.
      join: async () => {
        await wait(300);
        return fakeMe({ ...settings, scenario: "pick" }, looks);
      },
    }),
    [settings, looks],
  );

  const me = useMemo(() => fakeMe(settings, looks), [settings, looks]);

  return (
    <>
      <main className="mx-auto w-full max-w-[52rem] px-4 pt-8 pb-32 sm:pt-12">
        <ParticipantClientProvider value={client}>
          {!lookReady ? null : settings.scenario === "broken-link" ? (
            <RememberedLook look={me.round?.look ?? null}>
              <Notice
                title="Hmm, that link doesn't look right"
                body="We couldn't find that Secret Santa link. Double-check the link you were sent, or ask the organizer for a new one."
              />
            </RememberedLook>
          ) : (
            <ParticipantView key={run} me={me} token="test" />
          )}
        </ParticipantClientProvider>
      </main>

      <div className="fixed right-4 bottom-4 z-40 flex flex-wrap items-center justify-end gap-2">
        <span className="rounded-lg bg-ink/80 px-3 py-1.5 text-xs font-bold text-cream">
          Local test page
          <Sep />
          nothing is saved
        </span>
        <button type="button" className="btn-ghost bg-cream" onClick={() => setRun((n) => n + 1)}>
          <RefreshIcon />
          Start over
        </button>
        <button type="button" className="btn-primary" onClick={() => setOpen(true)}>
          <EyeIcon />
          Preview states
        </button>
      </div>

      <Modal open={open} title="Preview states" onClose={() => setOpen(false)}>
        <StatesForm
          initial={settings}
          looks={looks.length ? looks : [FALLBACK_LOOK]}
          onCancel={() => setOpen(false)}
          onApply={(next) => {
            setSettings(next);
            setRun((n) => n + 1);
            setOpen(false);
          }}
        />
      </Modal>
    </>
  );
}

function StatesForm({
  initial,
  looks,
  onApply,
  onCancel,
}: {
  initial: Settings;
  looks: Look[];
  onApply: (s: Settings) => void;
  onCancel: () => void;
}) {
  const [s, setS] = useState(initial);
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setS((prev) => ({ ...prev, [key]: value }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onApply(s);
      }}
    >
      <fieldset>
        <legend className="label">What the link shows</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {SCENARIOS.map((sc) => (
            <label
              key={sc.id}
              className={`flex cursor-pointer flex-col rounded-xl border-2 px-3 py-2 ${s.scenario === sc.id ? "border-pine bg-pine/10" : "border-ink/15 hover:border-ink/30"}`}
            >
              <input
                type="radio"
                name="scenario"
                className="sr-only"
                checked={s.scenario === sc.id}
                onChange={() => set("scenario", sc.id)}
              />
              <span className="font-bold">{sc.label}</span>
              <span className="text-xs text-ink-soft">{sc.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {s.scenario === "coming-soon" && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="t-rsvp" className="label">
              Their answer so far
            </label>
            <select
              id="t-rsvp"
              className="field"
              value={s.rsvp ?? ""}
              onChange={(e) => set("rsvp", (e.target.value || null) as RsvpStatus | null)}
            >
              <option value="">Hasn't answered</option>
              <option value="joining">Joining</option>
              <option value="skipping">Skipping for now</option>
            </select>
          </div>
          <label className="flex cursor-pointer items-center gap-3 self-end pb-3">
            <input
              type="checkbox"
              className="h-5 w-5 accent-pine"
              checked={!s.canRsvp}
              onChange={(e) => set("canRsvp", !e.target.checked)}
            />
            <span className="font-bold">Deactivated (can't join)</span>
          </label>
        </div>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field id="t-name" label="Their name" value={s.name} onChange={(v) => set("name", v)} />
        <Field id="t-giftee" label="Giftee" value={s.giftee} onChange={(v) => set("giftee", v)} />
        <Field id="t-theme" label="Theme" value={s.theme} onChange={(v) => set("theme", v)} />
        <Field id="t-budget" label="Budget" value={s.budget} onChange={(v) => set("budget", v)} />
        <div>
          <label htmlFor="t-look" className="label">
            Look
          </label>
          <select
            id="t-look"
            className="field"
            value={s.look}
            onChange={(e) => set("look", e.target.value)}
          >
            {looks.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="t-parcels" className="label">
            Parcels on the table: {s.parcels}
          </label>
          <input
            id="t-parcels"
            type="range"
            min={3}
            max={9}
            className="w-full accent-pine"
            value={s.parcels}
            onChange={(e) => set("parcels", Number(e.target.value))}
          />
        </div>
      </div>

      <div className="mt-7 flex justify-end gap-3">
        <button type="button" className="btn-ghost" onClick={onCancel}>
          <XIcon />
          Cancel
        </button>
        <button type="submit" className="btn-primary">
          <CheckIcon />
          Apply
        </button>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
