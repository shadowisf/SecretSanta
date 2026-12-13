"use client";

import { useCallback, useEffect, useState } from "react";
import {
  roundName,
  type AdminPerson,
  type AdminPersonDetail,
  type PersonRef,
  dayInSentence,
  formatDate,
  formatTimestamp,
  onDay,
} from "@santa/shared";
import { api, errorMessage } from "@/lib/api";
import {
  ArrowLeftIcon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  GiftIcon,
  MoonIcon,
  PencilIcon,
  RefreshIcon,
  TrashIcon,
} from "../Icons";
import { ConfirmButton } from "./ConfirmButton";
import { Modal } from "./Modal";
import { PersonForm, type PersonChanges } from "./PersonForm";
import { Sep } from "../Sep";
import { useAdminSession } from "./session";
import { beforeDraw, ROUND_STATUS } from "./status";

const STATUS = ROUND_STATUS;

/** One person's page: their details, stats, the current round and their history. */
export function PersonDetail({
  person,
  onBack,
  onSave,
  onRotate,
  onDelete,
  onError,
}: {
  person: AdminPerson;
  onBack: () => void;
  onSave: (changes: PersonChanges) => Promise<boolean>;
  onRotate: () => Promise<void>;
  onDelete: () => Promise<void>;
  onError: (err: unknown) => void;
}) {
  const session = useAdminSession();
  const [detail, setDetail] = useState<AdminPersonDetail | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  // Matches stay blurred until asked for, so the page is safe on a shared screen.
  const [shown, setShown] = useState(false);

  const load = useCallback(async () => {
    try {
      setDetail(await api<AdminPersonDetail>(`/admin/people/${person.id}`));
    } catch (err) {
      onError(err);
      setError(errorMessage(err));
    }
  }, [person.id, onError]);

  // Reload whenever the person changes (e.g. after an edit or a new link).
  useEffect(() => {
    void load();
  }, [load, person]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/s/${person.token}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Couldn't copy automatically. Use Copy link from the People list instead.");
    }
  }

  return (
    <div>
      <button
        type="button"
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-bold text-ink-soft hover:text-ink"
        onClick={onBack}
      >
        <ArrowLeftIcon />
        All people
      </button>

      <div className="flex flex-wrap items-center gap-3">
        <span
          className="h-5 w-5 shrink-0 rounded-full ring-2 ring-cream"
          style={{ backgroundColor: person.color ?? "var(--color-ink-soft)" }}
          aria-hidden="true"
        />
        <h2 className="font-hand text-5xl leading-none font-bold">{person.name}</h2>
        {!person.active && (
          <span className="rounded-lg bg-ink/10 px-2.5 py-1 text-xs font-bold tracking-widest text-ink/75 uppercase">
            Inactive
          </span>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {session.can("managePeople") && (
          <button
            type="button"
            className="btn-ghost min-h-9 px-4 py-1 text-sm"
            onClick={() => setEditing(true)}
          >
            <PencilIcon />
            Edit details
          </button>
        )}
        <button type="button" className="btn-pine min-h-9 px-4 py-1 text-sm" onClick={copyLink}>
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? "Copied" : "Copy link"}
        </button>
        {session.can("managePeople") && (
          <ConfirmButton
            className="btn-ghost min-h-9 px-4 py-1 text-sm"
            question={`New link for ${person.name}?`}
            detail="Their current link stops working straight away, so you'll need to send them the new one."
            confirmLabel="Make new link"
            confirmIcon={<RefreshIcon />}
            onConfirm={onRotate}
          >
            <RefreshIcon />
            New link
          </ConfirmButton>
        )}
        {session.can("deletePeople") && (
          <ConfirmButton
            className="btn-ghost min-h-9 px-4 py-1 text-sm text-berry"
            question={`Delete ${person.name}?`}
            detail="This removes them for good. People who were part of a draw can't be deleted; deactivate them instead."
            confirmLabel="Delete"
            confirmIcon={<TrashIcon />}
            onConfirm={onDelete}
          >
            <TrashIcon />
            Delete
          </ConfirmButton>
        )}
      </div>

      <Modal open={editing} title={`Edit ${person.name}`} onClose={() => setEditing(false)}>
        <PersonForm
          person={person}
          onCancel={() => setEditing(false)}
          onSave={async (changes) => {
            if (await onSave(changes)) setEditing(false);
          }}
        />
      </Modal>

      {error && (
        <p role="alert" className="mt-5 rounded-xl bg-berry/10 px-4 py-2 font-bold text-berry">
          {error}
        </p>
      )}

      {!detail ? (
        !error && <p className="mt-6 text-ink-soft">Loading…</p>
      ) : (
        <>
          <dl className="mt-6 grid gap-3 sm:grid-cols-3">
            <Stat label="Added" value={formatTimestamp(person.createdAt)} />
            <Stat
              label="Rounds joined"
              value={`${detail.roundsJoined} ${detail.roundsJoined === 1 ? "round" : "rounds"}`}
            />
            <Stat
              label="Opened their parcel"
              value={
                detail.roundsJoined
                  ? `${detail.timesPicked} of ${detail.roundsJoined}`
                  : "No rounds yet"
              }
            />
          </dl>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-hand text-3xl font-bold">This round</h3>
            {(detail.history.length > 0 || detail.current?.giftee) && (
              <button
                type="button"
                className="btn-ghost min-h-9 px-4 py-1 text-sm"
                onClick={() => setShown((v) => !v)}
              >
                {shown ? <EyeOffIcon /> : <EyeIcon />}
                {shown ? "Hide matches" : "Show matches"}
              </button>
            )}
          </div>
          <CurrentRound detail={detail} person={person} shown={shown} />

          <h3 className="font-hand mt-8 text-3xl font-bold">History</h3>
          {detail.history.length === 0 ? (
            <p className="mt-2 text-ink-soft">They haven't been in a draw yet.</p>
          ) : (
            <div className="mt-3 overflow-x-auto rounded-2xl bg-well/50">
              <table className="w-full text-left">
                <thead className="text-xs tracking-widest text-ink-soft uppercase">
                  <tr>
                    <th className="px-4 py-3">Round</th>
                    <th className="px-4 py-3">Gave to</th>
                    <th className="px-4 py-3">Got a gift from</th>
                    <th className="px-4 py-3">Opened parcel</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 *:[border-style:var(--stitch)] divide-ink/10">
                  {detail.history.map((h) => (
                    <tr key={h.round.id}>
                      <td className="px-4 py-3">
                        <span className="block font-bold">{roundName(h.round.label)}</span>
                        <span className="mt-1 flex items-center gap-2 text-sm text-ink-soft">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-widest uppercase ${STATUS[h.round.status].className}`}
                          >
                            {STATUS[h.round.status].text}
                          </span>
                          {formatDate(h.round.exchangeDate)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Match person={h.giftee} shown={shown} />
                      </td>
                      <td className="px-4 py-3">
                        {h.santa ? <Match person={h.santa} shown={shown} /> : "Nobody"}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {h.pickedAt ? formatTimestamp(h.pickedAt) : "Not yet"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

const withIcon = (icon: React.ReactNode, text: string) => (
  <span className="inline-flex items-center gap-2">
    {icon}
    {text}
  </span>
);

function CurrentRound({
  detail,
  person,
  shown,
}: {
  detail: AdminPersonDetail;
  person: AdminPerson;
  shown: boolean;
}) {
  const current = detail.current;
  if (!current) {
    return <p className="mt-2 text-ink-soft">There's no round open right now.</p>;
  }

  const { round } = current;
  let status: React.ReactNode;
  if (beforeDraw(round.status)) {
    status = !person.active
      ? "Inactive, so they can't join this round."
      : current.rsvp === "joining"
        ? withIcon(<GiftIcon className="h-5 w-5 text-pine" />, "Joining")
        : current.rsvp === "skipping"
          ? withIcon(<MoonIcon className="h-5 w-5 text-ink-soft" />, "Skipping for now")
          : withIcon(<ClockIcon className="h-5 w-5 text-ink-soft" />, "Hasn't answered yet");
  } else if (!current.inDraw) {
    status = "Not in this draw.";
  } else {
    status = (
      <span className="flex flex-wrap items-center gap-2">
        Gifting <Match person={current.giftee!} shown={shown} />
        <span className="text-ink-soft">
          <Sep className="mr-2" />
          {current.pickedAt
            ? `opened their parcel ${onDay(current.pickedAt)}`
            : "hasn't opened their parcel yet"}
        </span>
      </span>
    );
  }

  return (
    <div className="mt-3 rounded-2xl bg-well/50 px-4 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-bold tracking-widest uppercase ${STATUS[round.status].className}`}
        >
          {STATUS[round.status].text}
        </span>
        <span className="font-bold">{roundName(round.label)}</span>
        {beforeDraw(round.status) && round.drawDate && (
          <span className="text-sm text-ink-soft">
            <Sep className="mr-2" />
            drawing day {dayInSentence(round.drawDate)}
          </span>
        )}
      </div>
      <div className="mt-2 text-lg">{status}</div>
    </div>
  );
}

/** A person's name with their color dot, blurred until matches are shown. */
function Match({ person, shown }: { person: PersonRef; shown: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2 font-semibold transition ${shown ? "" : "blur-sm select-none"}`}
      aria-hidden={!shown}
    >
      <span
        className="h-3 w-3 shrink-0 rounded-full"
        style={{ backgroundColor: person.color ?? "var(--color-ink-soft)" }}
      />
      {person.name}
    </span>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-well/50 px-4 py-3">
      <dt className="text-xs font-bold tracking-widest text-ink-soft uppercase">{label}</dt>
      <dd className="mt-0.5 text-lg font-bold">{value}</dd>
    </div>
  );
}
