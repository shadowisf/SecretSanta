"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminAssignment, AdminRound } from "@santa/shared";
import { api, errorMessage } from "@/lib/api";
import { formatExchangeDate } from "../participant/AfterCard";
import { ConfirmButton } from "./ConfirmButton";
import { WhoGotWho } from "./WhoGotWho";

export function HistoryTab({ onError }: { onError: (err: unknown) => void }) {
  const [rounds, setRounds] = useState<AdminRound[] | null>(null);
  const [error, setError] = useState("");

  const report = useCallback(
    (err: unknown) => {
      onError(err);
      setError(errorMessage(err));
    },
    [onError],
  );

  const load = useCallback(async () => {
    try {
      const res = await api<{ rounds: AdminRound[] }>("/admin/rounds");
      setRounds(res.rounds.filter((r) => r.status === "closed"));
    } catch (err) {
      report(err);
    }
  }, [report]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <h2 className="font-hand text-4xl font-bold">Past rounds</h2>
      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-berry/10 px-4 py-2 font-bold text-berry">
          {error}
        </p>
      )}
      {rounds === null ? (
        !error && <p className="mt-4 text-ink-soft">Loading…</p>
      ) : rounds.length === 0 ? (
        <p className="font-hand mt-8 text-center text-3xl text-ink-soft">
          No closed rounds yet. They'll show up here.
        </p>
      ) : (
        <ul className="mt-5 space-y-4">
          {rounds.map((r) => (
            <PastRound
              key={r.id}
              round={r}
              onError={report}
              onDeleted={() => setRounds((list) => list?.filter((x) => x.id !== r.id) ?? null)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function PastRound({
  round,
  onError,
  onDeleted,
}: {
  round: AdminRound;
  onError: (err: unknown) => void;
  onDeleted: () => void;
}) {
  const [assignments, setAssignments] = useState<AdminAssignment[] | null>(null);
  const [open, setOpen] = useState(false);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && !assignments) {
      try {
        setAssignments(
          (await api<{ assignments: AdminAssignment[] }>(`/admin/rounds/${round.id}/assignments`))
            .assignments,
        );
      } catch (err) {
        onError(err);
      }
    }
  }

  return (
    <li className="rounded-2xl border-2 border-dashed border-ink/20 bg-white/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          className="text-left"
          onClick={toggle}
          aria-expanded={open}
          aria-controls={`round-${round.id}`}
        >
          <span className="font-hand block text-3xl leading-none font-bold">
            {open ? "▾" : "▸"} {round.label}
          </span>
          <span className="text-sm text-ink-soft">
            {round.theme} · {formatExchangeDate(round.exchangeDate)} · {round.participantCount}{" "}
            people · {round.pickedCount} picked
          </span>
        </button>
        <ConfirmButton
          className="min-h-9 px-2 text-sm font-bold text-berry underline"
          question="Delete this round for good?"
          confirmLabel="Delete"
          onConfirm={async () => {
            try {
              await api(`/admin/rounds/${round.id}`, { method: "DELETE" });
              onDeleted();
            } catch (err) {
              onError(err);
            }
          }}
        >
          Delete
        </ConfirmButton>
      </div>
      {open && (
        <div id={`round-${round.id}`} className="mt-4">
          {assignments ? (
            <WhoGotWho assignments={assignments} />
          ) : (
            <p className="text-ink-soft">Loading…</p>
          )}
        </div>
      )}
    </li>
  );
}
