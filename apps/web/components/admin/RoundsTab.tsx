"use client";

import { useCallback, useEffect, useState } from "react";
import {
  MIN_PARTICIPANTS,
  roundName,
  type AdminAssignment,
  type AdminRound,
  type AdminRsvps,
  type DrawResponse,
  dayInSentence,
  formatDate,
  AUTO_HOUR,
  onDay,
  type Look,
} from "@santa/shared";
import { api, errorMessage } from "@/lib/api";
import { ConfirmButton } from "./ConfirmButton";
import { CopyLinkIcon } from "./CopyLinkIcon";
import { Picker } from "./Picker";
import { ThemePreview } from "./ThemePreview";
import { GroupBadge, GroupFilter, GroupSelect, useAdminSession } from "./session";
import {
  ArchiveIcon,
  ArrowLeftIcon,
  CameraIcon,
  CheckCircleIcon,
  CheckIcon,
  ClockIcon,
  GiftIcon,
  HourglassIcon,
  MoonIcon,
  PencilIcon,
  PlusIcon,
  RefreshIcon,
  ShuffleIcon,
  TrashIcon,
  UndoIcon,
  XIcon,
} from "../Icons";
import { ListCount } from "./ListCount";
import { Modal } from "./Modal";
import { useToast } from "./Toast";
import { WhoGotWho } from "./WhoGotWho";
import { Sep } from "../Sep";
import { beforeDraw, isLive, ROUND_STATUS } from "./status";

/** What the Rounds tab is showing: the list, the new-round form, or one round's details. */
type View = { kind: "list" } | { kind: "round"; id: string };

/** What an action can hand back: a message to show and/or a view to move to. */
type ActionResult = { message?: string; view?: View } | void;

/** Draft or drawn: only one round can be open at a time. */
const isOpen = (r: AdminRound) => r.status !== "closed";

/** The message shown after a draw or re-draw. */
const drawMessage = (res: DrawResponse): ActionResult => ({
  message:
    res.repeats > 0
      ? `Names drawn! ${res.repeats} pair${res.repeats === 1 ? "" : "s"} from last month couldn't be avoided.`
      : "Names drawn! Nobody has the same person as last month.",
});

export function RoundsTab({ onError }: { onError: (err: unknown) => void }) {
  const [rounds, setRounds] = useState<AdminRound[] | undefined>(undefined);
  const [rsvps, setRsvps] = useState<AdminRsvps | null>(null);
  const [view, setView] = useState<View>({ kind: "list" });
  const [assignments, setAssignments] = useState<AdminAssignment[]>([]);
  const [error, setError] = useState("");
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  // A round being edited from the list's pencil button.
  const [editingFromList, setEditingFromList] = useState<AdminRound | null>(null);
  const [creating, setCreating] = useState(false);

  const report = useCallback(
    (err: unknown) => {
      onError(err);
      setError(errorMessage(err));
    },
    [onError],
  );

  /**
   * Reloads the rounds, plus details for the round `target` points at: who's joining while it's a
   * draft, or the pairings once drawn.
   */
  const load = useCallback(
    async (target: View): Promise<View> => {
      try {
        const { rounds } = await api<{ rounds: AdminRound[] }>("/admin/rounds");
        const round = target.kind === "round" ? rounds.find((r) => r.id === target.id) : undefined;
        setRsvps(
          round && beforeDraw(round.status)
            ? await api<AdminRsvps>(`/admin/rounds/${round.id}/rsvps`)
            : null,
        );
        setAssignments(
          round && !beforeDraw(round.status)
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
    setBusy(true);
    let result: ActionResult = undefined;
    try {
      result = await fn();
    } catch (err) {
      report(err);
    }
    setView(await load(result?.view ?? view));
    if (result?.message) toast(result.message);
    setBusy(false);
  }

  /** Moves to another view, fetching a round's pairings first so they never flash stale. */
  function go(next: View) {
    void act(async () => ({ view: next }));
  }

  if (rounds === undefined) {
    // The heading and button straight away, then the list once it's loaded (like People and
    // Theme). "New" waits until we know whether a round is already open.
    return (
      <>
        <RoundListHeader canCreate={false} onNew={() => {}} />
        {error ? (
          <div className="mt-5">
            <ErrorBox error={error} />
          </div>
        ) : (
          <p className="mt-6 text-ink-soft">Loading…</p>
        )}
      </>
    );
  }

  const open = rounds.find(isOpen);
  const selected = view.kind === "round" ? rounds.find((r) => r.id === view.id) : undefined;

  return (
    // A disabled fieldset disables every button and input inside it while an action runs.
    <fieldset disabled={busy} aria-busy={busy} className="contents">
      {view.kind !== "list" && (
        <button
          type="button"
          className="mb-5 inline-flex items-center gap-1.5 text-sm font-bold text-ink-soft hover:text-ink"
          onClick={() => go({ kind: "list" })}
        >
          <ArrowLeftIcon />
          All rounds
        </button>
      )}
      {error && <ErrorBox error={error} />}

      {view.kind === "list" && (
        <RoundList
          rounds={rounds}
          open={open}
          onOpen={(id) => go({ kind: "round", id })}
          onEdit={setEditingFromList}
          onDelete={(r) =>
            act(async () => {
              await api(`/admin/rounds/${r.id}`, { method: "DELETE" });
              return { view: { kind: "list" }, message: `"${roundName(r.label)}" was deleted.` };
            })
          }
          onNew={() => {
            setError("");
            setCreating(true);
          }}
        />
      )}

      {/* Starting a round happens in a modal, over the list. */}
      <Modal open={creating} wide title="Start a new round" onClose={() => setCreating(false)}>
        {creating && (
          <>
            <p className="mb-5 text-ink-soft">
              Participants see a &ldquo;coming soon&rdquo; page with these details until you draw
              names.
            </p>
            <RoundForm
              submitLabel="Create round"
              onCancel={() => setCreating(false)}
              onSubmit={(body) =>
                act(async () => {
                  const { round } = await api<{ round: AdminRound }>("/admin/rounds", {
                    method: "POST",
                    body,
                  });
                  setCreating(false);
                  return {
                    view: { kind: "round", id: round.id },
                    message: "Round created. People can now say if they're joining on their links.",
                  };
                })
              }
            />
          </>
        )}
      </Modal>

      <Modal
        open={editingFromList !== null}
        wide
        title="Edit round details"
        onClose={() => setEditingFromList(null)}
      >
        {editingFromList && (
          <EditRound
            round={editingFromList}
            onCancel={() => setEditingFromList(null)}
            onSaved={() => {
              setEditingFromList(null);
              void act(async () => ({ message: "Round details saved." }));
            }}
          />
        )}
      </Modal>

      {selected && (
        <RoundDetail round={selected} rsvps={rsvps} assignments={assignments} act={act} />
      )}
    </fieldset>
  );
}

function RoundListHeader({ canCreate, onNew }: { canCreate: boolean; onNew: () => void }) {
  const session = useAdminSession();
  return (
    <>
      <h2 className="font-hand text-4xl font-bold">Round</h2>
      <p className="mt-1 text-ink-soft">
        Each round has a drawing day, an exchange day and its own theme. People say if they're
        joining, then names are drawn and everyone picks a gift.
      </p>
      {session.can("manageRounds") && (
        <div className="mt-4">
          <button type="button" className="btn-primary" disabled={!canCreate} onClick={onNew}>
            <PlusIcon />
            New
          </button>
        </div>
      )}
    </>
  );
}

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: "", label: "All statuses" },
  { value: "draft", label: "Draft" },
  { value: "scheduled", label: "Scheduled" },
  { value: "drawn", label: "Active" },
  { value: "exchange", label: "Exchange" },
  { value: "closed", label: "Past" },
];

function RoundList({
  rounds,
  open,
  onOpen,
  onNew,
  onDelete,
  onEdit,
}: {
  rounds: AdminRound[];
  open: AdminRound | undefined;
  onOpen: (id: string) => void;
  onEdit: (round: AdminRound) => void;
  onDelete: (round: AdminRound) => Promise<void>;
  onNew: () => void;
}) {
  const session = useAdminSession();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const query = search.trim().toLowerCase();
  // The open round first, then newest first (the API already sorts by newest).
  const sorted = [...rounds]
    .sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)))
    .filter(
      (r) =>
        (!status || r.status === status) &&
        (!groupFilter || r.groupId === groupFilter) &&
        (!query ||
          roundName(r.label).toLowerCase().includes(query) ||
          r.theme.toLowerCase().includes(query)),
    );

  return (
    <>
      {/* The Super Admin can always start one (for any group without an open round). */}
      <RoundListHeader canCreate={session.role === "super" || !open} onNew={onNew} />
      {open && session.role !== "super" && (
        <p className="mt-1 text-sm text-ink-soft">
          Finish the current round (or delete its draft) before starting a new one.
        </p>
      )}

      {rounds.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          <input
            type="search"
            className="field max-w-xs flex-1"
            placeholder="Search rounds…"
            aria-label="Search rounds"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            aria-label="Filter by status"
            className="field w-auto"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            {STATUS_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
          <GroupFilter value={groupFilter} onChange={setGroupFilter} />
        </div>
      )}
      {rounds.length > 0 && <ListCount shown={sorted.length} total={rounds.length} />}

      {rounds.length === 0 ? (
        <p className="font-hand mt-10 text-center text-3xl text-ink-soft">
          No rounds yet. Start your first one!
        </p>
      ) : sorted.length === 0 ? (
        <p className="mt-6 text-ink-soft">No rounds match.</p>
      ) : (
        <ul className="mt-5 space-y-3">
          {sorted.map((r) => (
            <li
              key={r.id}
              className="flex items-center gap-2 rounded-2xl border-2 [border-style:var(--stitch)] border-ink/20 bg-well/40 pr-3 transition hover:border-ink/35 hover:bg-well/70"
            >
              <button
                type="button"
                onClick={() => onOpen(r.id)}
                className="flex min-w-0 flex-1 items-center justify-between gap-4 rounded-2xl p-4 text-left"
              >
                <span className="min-w-0">
                  {/* The group sits above the title (shown to the Super Admin only). */}
                  <span className="mb-1.5 block empty:hidden">
                    <GroupBadge groupId={r.groupId} />
                  </span>
                  <span className="font-hand block text-3xl leading-none font-bold">
                    {roundName(r.label)}
                  </span>
                  <span className="mt-1 block text-sm text-ink-soft">
                    {r.theme}
                    <Sep />
                    {formatDate(r.exchangeDate)}
                    <Sep />
                    {beforeDraw(r.status) ? (
                      <>
                        {r.joiningCount} joining
                        {r.drawDate && (
                          <>
                            <Sep />
                            draws {dayInSentence(r.drawDate)}
                          </>
                        )}
                      </>
                    ) : (
                      `${r.pickedCount} of ${r.participantCount} picked`
                    )}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  <StatusTag round={r} />
                </span>
              </button>
              {r.status === "closed" || !session.can("manageRounds") ? (
                // Keeps the badge and trash lined up with rows that have a pencil.
                <span aria-hidden="true" className="min-w-9" />
              ) : (
                <button
                  type="button"
                  onClick={() => onEdit(r)}
                  aria-label={`Edit ${roundName(r.label)}`}
                  title={`Edit ${roundName(r.label)}`}
                  className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-ink-soft hover:bg-ink/5 hover:text-ink"
                >
                  <PencilIcon className="h-5 w-5" />
                </button>
              )}
              {session.can("deleteRounds") && (
                <DeleteRoundButton round={r} onConfirm={() => onDelete(r)} />
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const STATUS_TAGS = ROUND_STATUS;

/** Trash-icon button that deletes a round (any status) after a confirmation explaining the impact. */
function DeleteRoundButton({
  round,
  onConfirm,
  withText = false,
}: {
  round: AdminRound;
  onConfirm: () => Promise<void>;
  /** A labelled button (round header) rather than just the icon (list rows). */
  withText?: boolean;
}) {
  const detail = beforeDraw(round.status)
    ? "Everyone's joining/skipping answers for it are deleted too."
    : isLive(round.status)
      ? `Names are already drawn${round.pickedCount > 0 ? ` and ${round.pickedCount} ${round.pickedCount === 1 ? "person has" : "people have"} picked` : ""}. The pairings and answers are deleted, and links go back to showing no round. This can't be undone.`
      : "Its pairings are deleted too, so next month's draw can't avoid repeating them. This can't be undone.";
  return (
    <ConfirmButton
      className={
        withText
          ? "btn-ghost min-h-9 px-4 py-1 text-sm text-berry"
          : "flex min-h-9 min-w-9 items-center justify-center rounded-lg text-berry hover:bg-berry/10"
      }
      ariaLabel={withText ? undefined : `Delete ${roundName(round.label)}`}
      question="Delete this round?"
      detail={detail}
      confirmLabel="Delete round"
      confirmIcon={<TrashIcon />}
      onConfirm={onConfirm}
    >
      <TrashIcon className={withText ? "h-4 w-4" : "h-5 w-5"} />
      {withText && "Delete round"}
    </ConfirmButton>
  );
}

function StatusTag({ round }: { round: AdminRound }) {
  const tag = STATUS_TAGS[round.status];
  return (
    <span
      // Fixed width so badges line up whatever their text.
      className={`inline-block w-28 rounded-full px-3 py-1 text-center text-xs font-bold tracking-widest uppercase ${tag.className}`}
    >
      {tag.text}
    </span>
  );
}

function RoundDetail({
  round,
  rsvps,
  assignments,
  act,
}: {
  round: AdminRound;
  rsvps: AdminRsvps | null;
  assignments: AdminAssignment[];
  act: (fn: () => Promise<ActionResult>) => Promise<void>;
}) {
  const session = useAdminSession();
  const [editing, setEditing] = useState(false);
  // The gift photo being looked at (organizers see them as they come in).
  const [photoOf, setPhotoOf] = useState<AdminAssignment | null>(null);

  const deleteRound = () =>
    act(async () => {
      await api(`/admin/rounds/${round.id}`, { method: "DELETE" });
      return { view: { kind: "list" }, message: `"${roundName(round.label)}" was deleted.` };
    });

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <StatusTag round={round} />
          <h2 className="font-hand mt-2 text-5xl leading-none font-bold">
            {roundName(round.label)}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {round.status !== "closed" && session.can("manageRounds") && (
            <button
              type="button"
              className="btn-ghost min-h-9 px-4 py-1 text-sm"
              onClick={() => setEditing(true)}
            >
              <PencilIcon /> Edit details
            </button>
          )}
          {round.status === "drawn" && session.can("drawRounds") && (
            <ConfirmButton
              className="btn-ghost min-h-9 px-4 py-1 text-sm"
              question="Turn it back into a draft?"
              detail={
                <>
                  The pairings are deleted and everyone's link shows the coming-soon page again,
                  with joining and skipping open. Their answers so far are kept, so you can draw
                  again later.
                  {round.pickedCount > 0 && (
                    <>
                      {" "}
                      <strong>
                        {round.pickedCount} {round.pickedCount === 1 ? "person has" : "people have"}{" "}
                        already seen their giftee
                      </strong>
                      , and will get a new one at the next draw.
                    </>
                  )}
                </>
              }
              confirmLabel="Mark as draft"
              confirmIcon={<UndoIcon />}
              onConfirm={() =>
                act(async () => {
                  await api(`/admin/rounds/${round.id}/undraw`, { method: "POST" });
                  return { message: "The round is a draft again. Links show coming soon." };
                })
              }
            >
              <UndoIcon />
              Mark as draft
            </ConfirmButton>
          )}
          {isLive(round.status) && session.can("drawRounds") && (
            <ConfirmButton
              // Styled like "Delete round": it ends the round for everyone.
              className="btn-ghost min-h-9 px-4 py-1 text-sm text-berry"
              question="Close the round?"
              detail="It moves to Past. Links stop showing this round, and the pairings are kept so next month's draw can avoid repeats."
              confirmLabel="Close round"
              confirmIcon={<ArchiveIcon />}
              onConfirm={() =>
                act(async () => {
                  await api(`/admin/rounds/${round.id}/close`, { method: "POST" });
                  return { message: "Round closed. It's now listed as Past." };
                })
              }
            >
              <ArchiveIcon />
              Close round
            </ConfirmButton>
          )}
          {session.can("deleteRounds") && (
            <DeleteRoundButton round={round} onConfirm={deleteRound} withText />
          )}
        </div>
      </div>

      <Modal
        open={photoOf !== null}
        title={photoOf ? `${photoOf.giver.name}'s gift` : "Gift photo"}
        onClose={() => setPhotoOf(null)}
      >
        {photoOf && (
          <>
            <p className="text-ink-soft">
              {photoOf.receiver ? `For ${photoOf.receiver.name}. ` : ""}Everyone sees the photos
              from the exchange day on.
            </p>
            <img
              src={`/api/santa/admin/rounds/${round.id}/photos/${photoOf.giver.id}`}
              alt={`${photoOf.giver.name}'s gift`}
              className="mt-4 max-h-[60vh] w-full rounded-xl object-contain"
            />
          </>
        )}
      </Modal>

      <Modal open={editing} wide title="Edit round details" onClose={() => setEditing(false)}>
        <EditRound
          round={round}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            void act(async () => ({ message: "Round details saved." }));
          }}
        />
      </Modal>

      <dl className="mt-5 grid gap-3 sm:grid-cols-2 md:grid-cols-4">
        <Detail label="Theme" value={round.theme} />
        <Detail label="Budget" value={round.budget || "Not set"} />
        <Detail
          label="Drawing day"
          value={round.drawDate ? formatDate(round.drawDate) : "Not set"}
        />
        <Detail label="Exchange day" value={formatDate(round.exchangeDate)} />
      </dl>

      {beforeDraw(round.status) && rsvps && <DraftPanel round={round} rsvps={rsvps} act={act} />}

      {!beforeDraw(round.status) && (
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
                className="flex items-center gap-3 rounded-xl bg-well/50 px-4 py-2 font-semibold"
              >
                {a.redrawMarked ? (
                  <RefreshIcon className="h-5 w-5 text-mustard" />
                ) : a.pickedAt ? (
                  <CheckCircleIcon className="h-5 w-5 text-pine" />
                ) : (
                  <HourglassIcon className="h-5 w-5 text-ink-soft" />
                )}
                <span className="flex min-w-0 flex-1 items-center gap-1">
                  <span className="truncate">{a.giver.name}</span>
                  <CopyLinkIcon name={a.giver.name} token={a.giver.token} />
                  {a.hasPhoto && (
                    <button
                      type="button"
                      aria-label={`See ${a.giver.name}'s gift photo`}
                      title={`See ${a.giver.name}'s gift photo`}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-pine hover:bg-pine/10"
                      onClick={() => setPhotoOf(a)}
                    >
                      <CameraIcon className="h-4 w-4" />
                    </button>
                  )}
                </span>
                <span className="sr-only">
                  {a.redrawMarked
                    ? "marked for a redraw"
                    : a.pickedAt
                      ? "has picked"
                      : "hasn't picked yet"}
                </span>
                {/* Only people who've picked can be marked: their link then shows the parcels again. */}
                {isLive(round.status) &&
                  session.can("drawRounds") &&
                  (a.pickedAt || a.redrawMarked) && (
                    <button
                      type="button"
                      aria-pressed={a.redrawMarked}
                      title={
                        a.redrawMarked
                          ? `${a.giver.name}'s link shows the parcels again. Click to cancel.`
                          : `Let ${a.giver.name} pick again (swapping with someone who hasn't picked)`
                      }
                      onClick={() =>
                        act(async () => {
                          await api(`/admin/rounds/${round.id}/assignments/${a.giver.id}`, {
                            method: "PATCH",
                            body: { marked: !a.redrawMarked },
                          });
                          return {
                            message: a.redrawMarked
                              ? `Redraw cancelled for ${a.giver.name}.`
                              : `${a.giver.name} is marked for a redraw: their link shows the parcels again.`,
                          };
                        })
                      }
                      className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                        a.redrawMarked
                          ? "bg-mustard text-on-highlight hover:bg-mustard/80"
                          : "border-2 border-ink/20 text-ink-soft hover:border-ink/40 hover:text-ink"
                      }`}
                    >
                      <RefreshIcon className="h-3.5 w-3.5" />
                      {a.redrawMarked ? "Marked for redraw" : "Mark for redraw"}
                    </button>
                  )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Only for those allowed to see matches (the API leaves giftees out otherwise). */}
      {!beforeDraw(round.status) && assignments.every((a) => a.receiver) && (
        <section className="mt-8">
          <h3 className="font-hand mb-3 text-3xl font-bold">Who got who</h3>
          <WhoGotWho assignments={assignments} />
        </section>
      )}

      {isLive(round.status) && session.can("drawRounds") && (
        <section className="mt-8 flex flex-wrap items-center gap-3">
          {round.pickedCount === 0 ? (
            <ConfirmButton
              question="Draw everyone again?"
              detail="Everyone who joined gets a new match. Nobody has picked yet, so nothing is lost."
              confirmLabel="Re-draw"
              confirmIcon={<RefreshIcon />}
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
              <RefreshIcon />
              Re-draw names
            </ConfirmButton>
          ) : (
            <ConfirmButton
              question="Reset everyone and re-draw?"
              detail={`${round.pickedCount} ${round.pickedCount === 1 ? "person has" : "people have"} already picked. They'll get a new match and have to pick again.`}
              confirmLabel="Reset & re-draw"
              confirmIcon={<RefreshIcon />}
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
              <RefreshIcon />
              Reset everyone & re-draw
            </ConfirmButton>
          )}
          <p className="text-sm text-ink-soft">
            Re-drawing reshuffles the same people who said they were joining.
          </p>
        </section>
      )}
    </>
  );
}

function EditRound({
  round,
  onSaved,
  onCancel,
}: {
  round: AdminRound;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState("");
  return (
    <>
      {error && <ErrorBox error={error} />}
      {isLive(round.status) && (
        <p className="mb-4 rounded-xl bg-mustard/20 px-4 py-2 text-sm">
          Names are already drawn, so changes only update the details people see. Matches stay the
          same.
        </p>
      )}
      <RoundForm
        initial={round}
        submitLabel="Save changes"
        onCancel={onCancel}
        onSubmit={async (values) => {
          setError("");
          try {
            // An empty drawing day (allowed once drawn) is left unchanged rather than cleared.
            const { drawDate, ...rest } = values;
            await api(`/admin/rounds/${round.id}`, {
              method: "PATCH",
              body: drawDate ? values : rest,
            });
            onSaved();
          } catch (err) {
            setError(errorMessage(err));
          }
        }}
      />
    </>
  );
}

function DraftPanel({
  round,
  rsvps,
  act,
}: {
  round: AdminRound;
  rsvps: AdminRsvps;
  act: (fn: () => Promise<ActionResult>) => Promise<void>;
}) {
  const session = useAdminSession();
  const joining = rsvps.joining.length;
  const scheduled = round.status === "scheduled";
  const groups: [string, React.ReactNode, AdminRsvps["joining"]][] = [
    ["Joining", <GiftIcon key="g" className="h-5 w-5 text-pine" />, rsvps.joining],
    ["Skipping for now", <MoonIcon key="m" className="h-5 w-5 text-ink-soft" />, rsvps.skipping],
    ["No answer yet", <ClockIcon key="c" className="h-5 w-5 text-ink-soft" />, rsvps.noAnswer],
  ];

  return (
    <>
      <p className="mt-6 rounded-xl bg-mustard/20 px-4 py-3">
        Participants opening their link now see a <strong>coming soon</strong> page with the theme
        and dates, and can tap <strong>I'm joining</strong> or <strong>I'm skipping for now</strong>
        . Only people who join are in the draw.
      </p>

      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        {groups.map(([title, icon, list]) => (
          <div key={title} className="rounded-2xl bg-well/50 p-4">
            <h3 className="flex items-center gap-2 font-bold">
              {icon}
              {title}
              <span className="text-ink-soft">({list.length})</span>
            </h3>
            {list.length === 0 ? (
              <p className="mt-2 text-sm text-ink-soft">Nobody yet.</p>
            ) : (
              <ul className="mt-2 space-y-1">
                {list.map((p) => (
                  <li key={p.id} className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ background: p.color ?? "var(--color-ink-soft)" }}
                    />
                    {p.name}
                    <CopyLinkIcon name={p.name} token={p.token} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </section>

      <div className="mt-6 rounded-2xl border-2 [border-style:var(--stitch)] border-ink/20 p-5 text-center">
        <p className="text-lg">
          <strong>{joining}</strong> {joining === 1 ? "person is" : "people are"} joining
          {round.drawDate ? (
            <>
              <Sep />
              drawing day is {dayInSentence(round.drawDate)}
            </>
          ) : null}
          .
        </p>
        {joining < MIN_PARTICIPANTS && (
          <p className="mt-1 font-bold text-berry">
            You need at least {MIN_PARTICIPANTS} people joining to draw names.
          </p>
        )}
        {scheduled && round.drawDate && (
          <p className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-pine/10 px-4 py-2 font-bold text-pine">
            <ClockIcon className="h-5 w-5" />
            Names get drawn automatically at {AUTO_HOUR}am (UAE time) {onDay(round.drawDate)}, if at
            least {MIN_PARTICIPANTS} people are joining.
          </p>
        )}
        <div
          className={`mt-4 flex-wrap justify-center gap-3 ${session.can("drawRounds") ? "flex" : "hidden"}`}
        >
          {scheduled ? (
            <button
              type="button"
              className="btn-ghost px-6 text-lg"
              onClick={() =>
                act(async () => {
                  await api(`/admin/rounds/${round.id}/unschedule`, { method: "POST" });
                  return { message: "Schedule cancelled. The round is a draft again." };
                })
              }
            >
              <XIcon className="h-5 w-5" />
              Cancel schedule
            </button>
          ) : (
            <button
              type="button"
              className="btn-ghost px-6 text-lg"
              disabled={!round.drawDate}
              title={round.drawDate ? undefined : "Set a drawing day first (Edit details)"}
              onClick={() =>
                act(async () => {
                  await api(`/admin/rounds/${round.id}/schedule`, { method: "POST" });
                  return {
                    message: `Scheduled: names get drawn automatically ${onDay(round.drawDate!)} at ${AUTO_HOUR}am.`,
                  };
                })
              }
            >
              <ClockIcon className="h-5 w-5" />
              Schedule draw
            </button>
          )}
          <button
            type="button"
            className="btn-primary px-8 text-lg"
            disabled={joining < MIN_PARTICIPANTS}
            onClick={() =>
              act(async () =>
                drawMessage(
                  await api<DrawResponse>(`/admin/rounds/${round.id}/draw`, { method: "POST" }),
                ),
              )
            }
          >
            <ShuffleIcon className="h-5 w-5" />
            Draw names now
          </button>
        </div>
        <p className="mt-3 text-sm text-ink-soft">
          {scheduled
            ? "Until then, links keep showing coming soon and people can still answer. You can also draw now."
            : `Schedule it to draw by itself at ${AUTO_HOUR}am on the drawing day, or draw now. Once drawn, answers are locked and people can pick a gift (anyone who never answered can still join).`}
        </p>
      </div>
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-well/50 px-4 py-3">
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

/** "2026-12-20" → "December 2026". Parsed as UTC so the month never shifts with time zones. */
function monthLabel(isoDate: string): string {
  const [y, m] = isoDate.split("-").map(Number);
  if (!y || !m) return "";
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

interface RoundFormValues {
  label: string;
  /** The theme's name, shown to participants ("This month's theme: …"). */
  theme: string;
  /** The theme itself (its look). */
  look: string;
  budget: string;
  drawDate: string;
  exchangeDate: string;
  /** Only when creating, and only the Super Admin picks it. */
  groupId?: string;
}

/** Shared by "Start a new round" and the "Edit details" modal. */
function RoundForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: AdminRound;
  submitLabel: string;
  onSubmit: (values: RoundFormValues) => Promise<void>;
  onCancel?: () => void;
}) {
  const [drawDate, setDrawDate] = useState(initial?.drawDate ?? "");
  const [exchangeDate, setExchangeDate] = useState(initial?.exchangeDate ?? "");
  const session = useAdminSession();
  const [groupId, setGroupId] = useState("");
  // Every round has its own theme; any theme can be used by any group.
  const [look, setLook] = useState(initial?.look ?? "");
  const [looks, setLooks] = useState<Look[]>([]);
  const [hoverLook, setHoverLook] = useState<string | null>(null);
  useEffect(() => {
    api<{ looks: Look[] }>("/admin/looks")
      .then(({ looks }) => setLooks(looks))
      .catch(() => setLooks([]));
  }, []);
  const chosenLook = looks.find((l) => l.id === look);
  const [budget, setBudget] = useState(initial?.budget ?? "Minimum of AED 15");
  const [saving, setSaving] = useState(false);
  // The round is named after the month of its exchange day.
  const label = monthLabel(exchangeDate);
  // Once names are drawn the drawing day is history, so it's optional when editing.
  const alreadyDrawn = initial !== undefined && !beforeDraw(initial.status);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        await onSubmit({
          label,
          theme: chosenLook?.name ?? initial?.theme ?? "",
          look,
          budget,
          drawDate,
          exchangeDate,
          groupId: groupId || undefined,
        });
        setSaving(false);
      }}
    >
      <div className="grid gap-6 md:grid-cols-[1fr_15rem]">
        <div className="grid content-start gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="round-draw-date" className="label">
              Drawing day
            </label>
            <input
              id="round-draw-date"
              type="date"
              className="field"
              required={!alreadyDrawn}
              max={exchangeDate || undefined}
              value={drawDate}
              onChange={(e) => setDrawDate(e.target.value)}
              aria-describedby="round-draw-date-help"
            />
            {!alreadyDrawn && (
              <p id="round-draw-date-help" className="mt-1 text-xs text-ink-soft">
                Until then, links show &ldquo;coming soon&rdquo; and people say if they're joining.
              </p>
            )}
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
              min={drawDate || undefined}
              value={exchangeDate}
              onChange={(e) => setExchangeDate(e.target.value)}
            />
          </div>
          {!initial && session.role === "super" && (
            <div className="sm:col-span-2">
              <GroupSelect id="round-group" value={groupId} onChange={setGroupId} />
            </div>
          )}
          <div>
            <Picker
              id="round-theme"
              label="Theme"
              value={look}
              options={looks.map((l) => ({ key: l.id, name: l.name }))}
              onChange={setLook}
              onPreview={setHoverLook}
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
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
            />
          </div>
        </div>
        {/* The chosen theme (or the one being hovered in the dropdown), as people will see it. */}
        <ThemePreview look={looks.find((l) => l.id === (hoverLook ?? look)) ?? null} />
      </div>
      <p className="mt-4 text-ink-soft" aria-live="polite">
        {label ? (
          <>
            {initial ? "It'll be called" : "This round will be called"}{" "}
            <strong className="text-ink">{roundName(label)}</strong>.
          </>
        ) : (
          "Pick the exchange day and the round is named after its month."
        )}
      </p>
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        {onCancel && (
          <button type="button" className="btn-ghost" onClick={onCancel}>
            <XIcon />
            Cancel
          </button>
        )}
        <button type="submit" className="btn-primary" disabled={saving || !look}>
          {initial ? <CheckIcon /> : <PlusIcon />}
          {saving ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
