"use client";

import { useCallback, useEffect, useState } from "react";
import { PERSON_COLORS, type AdminPerson } from "@santa/shared";
import { api, errorMessage } from "@/lib/api";
import { ConfirmButton } from "./ConfirmButton";
import {
  CheckIcon,
  CopyIcon,
  PencilIcon,
  PlusIcon,
  RefreshIcon,
  TrashIcon,
  UsersIcon,
} from "../Icons";
import { CreateGroupForm } from "./CreateGroupForm";
import { GroupBadge, GroupFilter, useAdminSession } from "./session";
import { ListCount } from "./ListCount";
import { Modal } from "./Modal";
import { useToast } from "./Toast";
import { PersonDetail } from "./PersonDetail";
import { PersonForm, type PersonChanges } from "./PersonForm";
import { Picker } from "./Picker";

export function PeopleTab({ onError }: { onError: (err: unknown) => void }) {
  const [people, setPeople] = useState<AdminPerson[] | null>(null);
  const toast = useToast();
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const session = useAdminSession();
  // The person whose page is open, if any.
  const [selectedId, setSelectedId] = useState<string | null>(null);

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

  async function add({ name, color, active, groupId }: PersonChanges): Promise<boolean> {
    setError("");
    try {
      let { person } = await api<{ person: AdminPerson }>("/admin/people", {
        method: "POST",
        body: { name, color, groupId },
      });
      // New people start active; switch them off straight away if that box was unticked.
      if (!active) {
        ({ person } = await api<{ person: AdminPerson }>(`/admin/people/${person.id}`, {
          method: "PATCH",
          body: { active: false },
        }));
      }
      setPeople((list) => [...(list ?? []), person]);
      toast(`${person.name} was added.`);
      return true;
    } catch (err) {
      report(err);
      return false;
    }
  }

  const replace = (person: AdminPerson) =>
    setPeople((list) => list?.map((p) => (p.id === person.id ? person : p)) ?? null);

  async function update(
    id: string,
    body: Partial<Pick<AdminPerson, "name" | "active" | "color">>,
  ): Promise<boolean> {
    setError("");
    try {
      const { person } = await api<{ person: AdminPerson }>(`/admin/people/${id}`, {
        method: "PATCH",
        body,
      });
      replace(person);
      toast(`${person.name}'s details were saved.`);
      return true;
    } catch (err) {
      report(err);
      return false;
    }
  }

  async function rotate(id: string) {
    setError("");
    try {
      const { person } = await api<{ person: AdminPerson }>(`/admin/people/${id}/rotate-token`, {
        method: "POST",
      });
      replace(person);
      toast(`${person.name} has a new link. Send it to them; the old one no longer works.`);
    } catch (err) {
      report(err);
    }
  }

  async function remove(id: string): Promise<boolean> {
    setError("");
    try {
      await api(`/admin/people/${id}`, { method: "DELETE" });
      const gone = people?.find((p) => p.id === id);
      setPeople((list) => list?.filter((p) => p.id !== id) ?? null);
      toast(`${gone?.name ?? "They"} ${gone ? "was" : "were"} deleted.`);
      return true;
    } catch (err) {
      report(err);
      return false;
    }
  }

  const activeCount = people?.filter((p) => p.active).length ?? 0;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const query = search.trim().toLowerCase();
  const shown = (people ?? []).filter(
    (p) =>
      (!status || (status === "active" ? p.active : !p.active)) &&
      (!groupFilter || p.groupId === groupFilter) &&
      (!query || p.name.toLowerCase().includes(query)),
  );
  const selected = people?.find((p) => p.id === selectedId);

  if (selected) {
    return (
      <>
        {error && (
          <p role="alert" className="mb-5 rounded-xl bg-berry/10 px-4 py-2 font-bold text-berry">
            {error}
          </p>
        )}
        <PersonDetail
          person={selected}
          onBack={() => {
            setError("");
            setSelectedId(null);
          }}
          onSave={(changes) => update(selected.id, changes)}
          onRotate={() => rotate(selected.id)}
          onDelete={async () => {
            if (await remove(selected.id)) setSelectedId(null);
          }}
          onError={onError}
        />
      </>
    );
  }

  return (
    <div>
      <h2 className="font-hand text-4xl font-bold">People</h2>
      <p className="mt-1 text-ink-soft">
        Each person has one permanent link. Send it to them privately; it works every month.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        {session.can("managePeople") && (
          <button type="button" className="btn-primary" onClick={() => setAdding(true)}>
            <PlusIcon />
            Add
          </button>
        )}
        {session.role === "super" && (
          <button type="button" className="btn-ghost" onClick={() => setCreatingGroup(true)}>
            <UsersIcon />
            Create group
          </button>
        )}
      </div>

      <Modal open={creatingGroup} title="Create a group" onClose={() => setCreatingGroup(false)}>
        <CreateGroupForm
          onCancel={() => setCreatingGroup(false)}
          onCreated={async (name) => {
            setCreatingGroup(false);
            await session.reloadGroups();
            toast(`${name} was created. You can pick it when adding people or rounds.`);
          }}
        />
      </Modal>

      <Modal open={adding} title="Add someone" onClose={() => setAdding(false)}>
        <PersonForm
          defaultColor={PERSON_COLORS[(people?.length ?? 0) % PERSON_COLORS.length]}
          onCancel={() => setAdding(false)}
          onSave={async (changes) => {
            if (await add(changes)) setAdding(false);
          }}
        />
      </Modal>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-berry/10 px-4 py-2 font-bold text-berry">
          {error}
        </p>
      )}

      {people === null ? (
        <p className="mt-6 text-ink-soft">Loading…</p>
      ) : people.length === 0 ? (
        <p className="font-hand mt-8 text-center text-3xl text-ink-soft">
          No one here yet. Tap Add to start your list.
        </p>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap gap-2">
            <input
              type="search"
              className="field max-w-xs flex-1"
              placeholder="Search people…"
              aria-label="Search people"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Picker
              id="people-status-filter"
              compact
              label="Filter by status"
              value={status}
              options={[
                { key: "", name: "Everyone" },
                { key: "active", name: "Active" },
                { key: "inactive", name: "Inactive" },
              ]}
              onChange={setStatus}
            />
            <GroupFilter value={groupFilter} onChange={setGroupFilter} />
          </div>
          <ListCount shown={shown.length} total={people.length} extra={`${activeCount} active`} />
          {shown.length === 0 && <p className="mt-6 text-ink-soft">No one matches.</p>}
          <ul className="mt-4 divide-y-2 *:[border-style:var(--stitch)] divide-ink/10">
            {shown.map((p) => (
              <PersonRow
                key={p.id}
                person={p}
                onSave={(changes) => update(p.id, changes)}
                onRotate={() => rotate(p.id)}
                onDelete={async () => void (await remove(p.id))}
                onOpen={() => {
                  setError("");
                  setSelectedId(p.id);
                }}
              />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function PersonRow({
  person,
  onSave,
  onOpen,
  onRotate,
  onDelete,
}: {
  person: AdminPerson;
  onSave: (changes: PersonChanges) => Promise<boolean>;
  /** Opens this person's page. */
  onOpen: () => void;
  onRotate: () => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const session = useAdminSession();
  const [editing, setEditing] = useState(false);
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
          style={{ backgroundColor: person.color ?? "var(--color-ink-soft)" }}
          aria-hidden="true"
        />
        <button
          type="button"
          onClick={onOpen}
          className="truncate text-left text-lg font-bold hover:underline"
          title={`Open ${person.name}'s page`}
        >
          {person.name}
        </button>
        <GroupBadge groupId={person.groupId} />
        {session.can("managePeople") && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label={`Edit ${person.name}`}
            title="Edit"
            className="shrink-0 rounded-lg p-2 text-ink-soft hover:bg-ink/5 hover:text-ink"
          >
            <PencilIcon />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!person.active && (
          <span className="rounded-lg bg-ink/10 px-2.5 py-1 text-xs font-bold tracking-widest text-ink/75 uppercase">
            Inactive
          </span>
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
            className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-berry hover:bg-berry/10"
            ariaLabel={`Delete ${person.name}`}
            question={`Delete ${person.name}?`}
            detail="This removes them for good. People who were part of a draw can't be deleted; deactivate them instead."
            confirmLabel="Delete"
            confirmIcon={<TrashIcon />}
            onConfirm={onDelete}
          >
            <TrashIcon />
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
