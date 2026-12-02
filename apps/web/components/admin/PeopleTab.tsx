"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminPerson } from "@santa/shared";
import { api, errorMessage } from "@/lib/api";
import { ConfirmButton } from "./ConfirmButton";

export function PeopleTab({ onError }: { onError: (err: unknown) => void }) {
  const [people, setPeople] = useState<AdminPerson[] | null>(null);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);

  const report = useCallback(
    (err: unknown) => {
      onError(err);
      setError(errorMessage(err));
    },
    [onError],
  );

  const load = useCallback(async () => {
    try {
      setPeople((await api<{ people: AdminPerson[] }>("/admin/people")).people);
    } catch (err) {
      report(err);
    }
  }, [report]);

  useEffect(() => {
    void load();
  }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    setError("");
    try {
      const { person } = await api<{ person: AdminPerson }>("/admin/people", {
        method: "POST",
        body: { name },
      });
      setPeople((list) => [...(list ?? []), person]);
      setName("");
    } catch (err) {
      report(err);
    } finally {
      setAdding(false);
    }
  }

  const replace = (person: AdminPerson) =>
    setPeople((list) => list?.map((p) => (p.id === person.id ? person : p)) ?? null);

  async function update(id: string, body: Partial<Pick<AdminPerson, "name" | "active">>) {
    setError("");
    try {
      replace(
        (await api<{ person: AdminPerson }>(`/admin/people/${id}`, { method: "PATCH", body }))
          .person,
      );
    } catch (err) {
      report(err);
    }
  }

  async function rotate(id: string) {
    setError("");
    try {
      replace(
        (await api<{ person: AdminPerson }>(`/admin/people/${id}/rotate-token`, { method: "POST" }))
          .person,
      );
    } catch (err) {
      report(err);
    }
  }

  async function remove(id: string) {
    setError("");
    try {
      await api(`/admin/people/${id}`, { method: "DELETE" });
      setPeople((list) => list?.filter((p) => p.id !== id) ?? null);
    } catch (err) {
      report(err);
    }
  }

  const activeCount = people?.filter((p) => p.active).length ?? 0;

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-hand text-4xl font-bold">People</h2>
        {people && (
          <p className="text-ink-soft">
            {activeCount} active · {people.length} total
          </p>
        )}
      </div>
      <p className="mt-1 text-ink-soft">
        Each person has one permanent link. Send it to them privately; it works every month.
      </p>

      <form onSubmit={add} className="mt-5 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="new-person" className="sr-only">
          Name
        </label>
        <input
          id="new-person"
          className="field sm:flex-1"
          placeholder="Add someone, e.g. Priya"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="btn-primary" disabled={adding || !name.trim()}>
          {adding ? "Adding…" : "Add person"}
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-berry/10 px-4 py-2 font-bold text-berry">
          {error}
        </p>
      )}

      {people === null ? (
        <p className="mt-6 text-ink-soft">Loading…</p>
      ) : people.length === 0 ? (
        <p className="font-hand mt-8 text-center text-3xl text-ink-soft">
          No one here yet — add your first person above.
        </p>
      ) : (
        <ul className="mt-6 divide-y-2 divide-dashed divide-ink/10">
          {people.map((p) => (
            <PersonRow
              key={p.id}
              person={p}
              onRename={(n) => update(p.id, { name: n })}
              onToggle={() => update(p.id, { active: !p.active })}
              onRotate={() => rotate(p.id)}
              onDelete={() => remove(p.id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function PersonRow({
  person,
  onRename,
  onToggle,
  onRotate,
  onDelete,
}: {
  person: AdminPerson;
  onRename: (name: string) => Promise<void>;
  onToggle: () => Promise<void>;
  onRotate: () => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(person.name);
  const [copied, setCopied] = useState(false);
  const [manualLink, setManualLink] = useState<string | null>(null);

  async function copyLink() {
    const link = `${window.location.origin}/s/${person.token}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked (e.g. insecure context): show the link to copy by hand.
      setManualLink(link);
    }
  }

  return (
    <li
      className={`flex flex-col gap-3 py-4 sm:flex-row sm:flex-wrap sm:items-center ${person.active ? "" : "opacity-60"}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span
          className="h-4 w-4 shrink-0 rounded-full ring-2 ring-cream"
          style={{ backgroundColor: person.color ?? "#6b5a50" }}
          aria-hidden="true"
        />
        {editing ? (
          <form
            className="flex flex-1 gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              await onRename(draft);
              setEditing(false);
            }}
          >
            <label htmlFor={`rename-${person.id}`} className="sr-only">
              New name for {person.name}
            </label>
            <input
              id={`rename-${person.id}`}
              className="field py-1.5"
              value={draft}
              maxLength={60}
              autoFocus
              onChange={(e) => setDraft(e.target.value)}
            />
            <button
              type="submit"
              className="btn-pine min-h-9 px-4 py-1 text-sm"
              disabled={!draft.trim()}
            >
              Save
            </button>
            <button
              type="button"
              className="text-sm font-bold underline"
              onClick={() => {
                setDraft(person.name);
                setEditing(false);
              }}
            >
              Cancel
            </button>
          </form>
        ) : (
          <button
            type="button"
            className="truncate text-left text-lg font-bold hover:underline"
            onClick={() => setEditing(true)}
            title="Rename"
          >
            {person.name}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-h-11 cursor-pointer items-center gap-2 px-2 text-sm font-bold">
          <input
            type="checkbox"
            className="h-5 w-5 accent-pine"
            checked={person.active}
            onChange={() => void onToggle()}
          />
          Active
        </label>
        <button type="button" className="btn-pine min-h-9 px-4 py-1 text-sm" onClick={copyLink}>
          {copied ? "Copied ✓" : "Copy link"}
        </button>
        <ConfirmButton
          className="btn-ghost min-h-9 px-4 py-1 text-sm"
          question="Old link stops working."
          confirmLabel="New link"
          onConfirm={onRotate}
        >
          New link
        </ConfirmButton>
        <ConfirmButton
          className="min-h-9 px-2 text-sm font-bold text-berry underline"
          question={`Delete ${person.name}?`}
          confirmLabel="Delete"
          onConfirm={onDelete}
        >
          Delete
        </ConfirmButton>
      </div>
      {manualLink && (
        <input
          readOnly
          aria-label={`Personal link for ${person.name}`}
          className="field py-1.5 text-sm sm:basis-full"
          value={manualLink}
          onFocus={(e) => e.currentTarget.select()}
          autoFocus
        />
      )}
    </li>
  );
}
