"use client";

import { useCallback, useEffect, useState } from "react";
import {
  DEFAULT_THEME,
  MIN_PARTICIPANTS,
  type AdminAssignment,
  type AdminPerson,
  type AdminRound,
  type DrawResponse,
} from "@santa/shared";
import { api, errorMessage } from "@/lib/api";
import { formatExchangeDate } from "../participant/AfterCard";
import { ConfirmButton } from "./ConfirmButton";
import { WhoGotWho } from "./WhoGotWho";

/** What the Rounds tab is showing: the list, the new-round form, or one round's details. */
type View = { kind: "list" } | { kind: "new" } | { kind: "round"; id: string };

/** What an action can hand back: a message to show and/or a view to move to. */
type ActionResult = { message?: string; view?: View } | void;

const isOngoing = (r: AdminRound) => r.status !== "closed";

export function RoundsTab({ onError }: { onError: (err: unknown) => void }) {
  const [rounds, setRounds] = useState<AdminRound[] | undefined>(undefined);
  const [activeCount, setActiveCount] = useState(0);
  const [view, setView] = useState<View>({ kind: "list" });
  const [assignments, setAssignments] = useState<AdminAssignment[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const report = useCallback(
    (err: unknown) => {
      onError(err);
      setError(errorMessage(err));
    },
    [onError],
  );

  /** Reloads rounds and people, plus the pairings of the round `target` points at (if drawn). */
  const load = useCallback(
    async (target: View): Promise<View> => {
      try {
        const [{ rounds }, { people }] = await Promise.all([
          api<{ rounds: AdminRound[] }>("/admin/rounds"),
          api<{ people: AdminPerson[] }>("/admin/people"),
        ]);
        const round = target.kind === "round" ? rounds.find((r) => r.id === target.id) : undefined;
        setActiveCount(people.filter((p) => p.active).length);
        setAssignments(
          round && round.status !== "draft"
            ? (
                await api<{ assignments: AdminAssignment[] }>(
                  `/admin/rounds/${round.id}/assignments`,
                )
              ).assignments
            : [],
        );
        setRounds(rounds);
        // A round that no longer exists (e.g. just deleted) drops back to the list.
        return target.kind === "round" && !round ? { kind: "list" } : target;
      } catch (err) {
        report(err);
        return target;
      }
    },
    [report],
  );

  useEffect(() => {
    void load({ kind: "list" });
  }, [load]);

  /**
   * Runs an action, reloads everything, then shows its message or error. Buttons stay locked
   * until the reload lands, so the screen never says "drawn" next to a live Draw button.
   */
  async function act(fn: () => Promise<ActionResult>) {
    setError("");
    setNotice("");
    setBusy(true);
    let result: ActionResult = undefined;
    try {
      result = await fn();
    } catch (err) {
      report(err);
    }
    setView(await load(result?.view ?? view));
    if (result?.message) setNotice(result.message);
    setBusy(false);
  }

  /** Moves to another view, fetching a round's pairings first so they never flash stale. */
  function go(next: View) {
    void act(async () => ({ view: next }));
  }

  if (rounds === undefined) {
    return <>{error ? <ErrorBox error={error} /> : <p className="text-ink-soft">Loading…</p>}</>;
  }

  const ongoing = rounds.find(isOngoing);
  const selected = view.kind === "round" ? rounds.find((r) => r.id === view.id) : undefined;

  return (
    // A disabled fieldset disables every button and input inside it while an action runs.
    <fieldset disabled={busy} aria-busy={busy} className="contents">
      {view.kind !== "list" && (
        <button
          type="button"
          className="mb-5 text-sm font-bold text-ink-soft hover:text-ink"
          onClick={() => go({ kind: "list" })}
        >
          ← All rounds
        </button>
      )}
      {error && <ErrorBox error={error} />}
      {notice && (
        <p role="status" className="mb-5 rounded-xl bg-pine/10 px-4 py-2 font-bold text-pine">
          {notice}
        </p>
      )}

      {view.kind === "list" && (
        <RoundList
          rounds={rounds}
          ongoing={ongoing}
          onOpen={(id) => go({ kind: "round", id })}
          onNew={() => {
            setNotice("");
            setError("");
            setView({ kind: "new" });
          }}
        />
      )}

      {view.kind === "new" && (
        <CreateRound
          onCreate={(body) =>
            act(async () => {
              const { round } = await api<{ round: AdminRound }>("/admin/rounds", {
                method: "POST",
                body,
              });
              return {
                view: { kind: "round", id: round.id },
                message: "Round created. Draw names once everyone's added in People.",
              };
            })
          }
        />
      )}

      {selected && (
        <RoundDetail
          round={selected}
          activeCount={activeCount}
          assignments={assignments}
          act={act}
        />
      )}
    </fieldset>
  );
}

function RoundList({
  rounds,
  ongoing,
  onOpen,
  onNew,
}: {
  rounds: AdminRound[];
  ongoing: AdminRound | undefined;
  onOpen: (id: string) => void;
  onNew: () => void;
}) {
  // Ongoing first, then newest first (the API already sorts by newest).
  const sorted = [...rounds].sort((a, b) => Number(isOngoing(b)) - Number(isOngoing(a)));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-hand text-4xl font-bold">Rounds</h2>
        <button type="button" className="btn-primary" disabled={!!ongoing} onClick={onNew}>
          + New round
        </button>
      </div>
      {ongoing && (
        <p className="mt-1 text-sm text-ink-soft">
          Close the ongoing round before starting a new one.
        </p>
      )}

      {sorted.length === 0 ? (
        <p className="font-hand mt-10 text-center text-3xl text-ink-soft">
          No rounds yet. Start your first one!
        </p>
      ) : (
        <ul className="mt-5 space-y-3">
          {sorted.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => onOpen(r.id)}
                className="flex w-full items-center justify-between gap-4 rounded-2xl border-2 border-dashed border-ink/20 bg-white/40 p-4 text-left transition hover:border-ink/35 hover:bg-white/70"
              >
                <span className="min-w-0">
                  <span className="font-hand block text-3xl leading-none font-bold">{r.label}</span>
                  <span className="mt-1 block text-sm text-ink-soft">
                    {r.theme} · {formatExchangeDate(r.exchangeDate)} ·{" "}
                    {r.status === "draft"
                      ? "names not drawn yet"
                      : `${r.pickedCount} of ${r.participantCount} picked`}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  <StatusTag round={r} />
                  <span aria-hidden="true" className="text-2xl text-ink-soft">
                    ›
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function StatusTag({ round }: { round: AdminRound }) {
  return isOngoing(round) ? (
    <span className="rounded-full bg-pine px-3 py-1 text-xs font-bold tracking-widest text-cream uppercase">
      Ongoing
    </span>
  ) : (
    <span className="rounded-full bg-ink/10 px-3 py-1 text-xs font-bold tracking-widest text-ink-soft uppercase">
      Past
    </span>
  );
}

function RoundDetail({
  round,
  activeCount,
  assignments,
  act,
}: {
  round: AdminRound;
  activeCount: number;
  assignments: AdminAssignment[];
  act: (fn: () => Promise<ActionResult>) => Promise<void>;
}) {
  const drawMessage = (res: DrawResponse) => ({
    message:
      res.repeats > 0
        ? `Names drawn! ${res.repeats} pair${res.repeats === 1 ? "" : "s"} from last month couldn't be avoided.`
        : "Names drawn! Nobody has the same person as last month.",
  });

  const deleteRound = () =>
    act(async () => {
      await api(`/admin/rounds/${round.id}`, { method: "DELETE" });
      return { view: { kind: "list" }, message: `"${round.label}" was deleted.` };
    });

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <StatusTag round={round} />
            <p className="text-sm font-bold tracking-widest text-ink-soft uppercase">
              {round.status === "draft"
                ? "Getting ready"
                : round.status === "drawn"
                  ? "Names drawn"
                  : "Closed"}
            </p>
          </div>
          <h2 className="font-hand mt-2 text-5xl leading-none font-bold">{round.label}</h2>
        </div>
        {round.status === "drawn" ? (
          <ConfirmButton
            className="btn-ghost min-h-9 px-4 py-1 text-sm"
            question="Close the round?"
            confirmLabel="Close round"
            onConfirm={() =>
              act(async () => {
                await api(`/admin/rounds/${round.id}/close`, { method: "POST" });
                return { message: "Round closed. It's now listed as Past." };
              })
            }
          >
            Close round
          </ConfirmButton>
        ) : (
          <ConfirmButton
            className="btn-ghost min-h-9 px-4 py-1 text-sm"
            question={
              round.status === "draft" ? "Delete this round?" : "Delete this round for good?"
            }
            confirmLabel="Delete"
            onConfirm={deleteRound}
          >
            Delete round
          </ConfirmButton>
        )}
      </div>

      <dl className="mt-5 grid gap-3 sm:grid-cols-3">
        <Detail label="Theme" value={round.theme} />
        <Detail label="Budget" value={round.budget || "—"} />
        <Detail label="Exchange day" value={formatExchangeDate(round.exchangeDate)} />
      </dl>

      {round.status === "draft" && (
        <div className="mt-8 rounded-2xl border-2 border-dashed border-ink/20 p-5 text-center">
          <p className="text-lg">
            <strong>{activeCount}</strong> active {activeCount === 1 ? "person" : "people"} will be
            in this draw.
          </p>
          {activeCount < MIN_PARTICIPANTS && (
            <p className="mt-1 font-bold text-berry">
              You need at least {MIN_PARTICIPANTS}. Add people in the People tab.
            </p>
          )}
          <button
            type="button"
            className="btn-primary mt-4 px-8 text-lg"
            disabled={activeCount < MIN_PARTICIPANTS}
            onClick={() =>
              act(async () =>
                drawMessage(
                  await api<DrawResponse>(`/admin/rounds/${round.id}/draw`, { method: "POST" }),
                ),
              )
            }
          >
            Draw names
          </button>
          <p className="mt-3 text-sm text-ink-soft">
            Matches are decided the moment you press Draw. People can then open their links and pick
            a parcel.
          </p>
        </div>
      )}

      {round.status !== "draft" && (
        <section className="mt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-hand text-3xl font-bold">Who has picked</h3>
            <p className="font-bold">
              {round.pickedCount} of {round.participantCount} picked
            </p>
          </div>
          <div
            className="mt-2 h-3 overflow-hidden rounded-full bg-ink/10"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={round.participantCount}
            aria-valuenow={round.pickedCount}
            aria-label="People who have picked"
          >
            <div
              className="h-full rounded-full bg-pine transition-all"
              style={{
                width: `${(round.pickedCount / Math.max(round.participantCount, 1)) * 100}%`,
              }}
            />
          </div>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {assignments.map((a) => (
              <li
                key={a.giver.id}
                className="flex items-center gap-3 rounded-xl bg-white/50 px-4 py-2 font-semibold"
              >
                <span aria-hidden="true">{a.pickedAt ? "✅" : "⏳"}</span>
                {a.giver.name}
                <span className="sr-only">{a.pickedAt ? "has picked" : "hasn't picked yet"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {round.status !== "draft" && (
        <section className="mt-8">
          <h3 className="font-hand mb-3 text-3xl font-bold">Who got who</h3>
          <WhoGotWho assignments={assignments} />
        </section>
      )}

      {round.status === "drawn" && (
        <section className="mt-8 flex flex-wrap items-center gap-3">
          {round.pickedCount === 0 ? (
            <ConfirmButton
              question="Draw everyone again?"
              confirmLabel="Re-draw"
              onConfirm={() =>
                act(async () =>
                  drawMessage(
                    await api<DrawResponse>(`/admin/rounds/${round.id}/redraw`, {
                      method: "POST",
                    }),
                  ),
                )
              }
            >
              Re-draw names
            </ConfirmButton>
          ) : (
            <ConfirmButton
              question={`${round.pickedCount} already picked. Reset everyone?`}
              confirmLabel="Reset everyone & re-draw"
              onConfirm={() =>
                act(async () =>
                  drawMessage(
                    await api<DrawResponse>(`/admin/rounds/${round.id}/redraw`, {
                      method: "POST",
                      body: { force: true },
                    }),
                  ),
                )
              }
            >
              Reset everyone & re-draw
            </ConfirmButton>
          )}
          <p className="text-sm text-ink-soft">
            People added or reactivated after the draw only join if you re-draw.
          </p>
        </section>
      )}
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/50 px-4 py-3">
      <dt className="text-xs font-bold tracking-widest text-ink-soft uppercase">{label}</dt>
      <dd className="mt-0.5 text-lg font-bold">{value}</dd>
    </div>
  );
}

function ErrorBox({ error }: { error: string }) {
  return (
    <p role="alert" className="mb-5 rounded-xl bg-berry/10 px-4 py-2 font-bold text-berry">
      {error}
    </p>
  );
}

function CreateRound({
  onCreate,
}: {
  onCreate: (body: {
    label: string;
    theme: string;
    budget: string;
    exchangeDate: string;
  }) => Promise<void>;
}) {
  const [label, setLabel] = useState(() =>
    new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" }),
  );
  const [theme, setTheme] = useState(DEFAULT_THEME);
  const [budget, setBudget] = useState("");
  const [exchangeDate, setExchangeDate] = useState("");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void onCreate({ label, theme, budget, exchangeDate });
      }}
    >
      <h2 className="font-hand text-4xl font-bold">Start a new round</h2>
      <p className="mt-1 text-ink-soft">
        Set the details first. Nobody sees anything until you draw names.
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="round-label" className="label">
            Month
          </label>
          <input
            id="round-label"
            className="field"
            required
            maxLength={60}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="round-theme" className="label">
            Theme
          </label>
          <input
            id="round-theme"
            className="field"
            required
            maxLength={80}
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="round-budget" className="label">
            Budget
          </label>
          <input
            id="round-budget"
            className="field"
            maxLength={80}
            placeholder="Up to AED 50"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="round-date" className="label">
            Exchange day
          </label>
          <input
            id="round-date"
            type="date"
            className="field"
            required
            value={exchangeDate}
            onChange={(e) => setExchangeDate(e.target.value)}
          />
        </div>
      </div>
      <button type="submit" className="btn-primary mt-6">
        Create round
      </button>
    </form>
  );
}
