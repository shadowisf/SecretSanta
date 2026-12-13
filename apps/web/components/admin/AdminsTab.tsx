"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminAccount } from "@santa/shared";
import { api, errorMessage } from "@/lib/api";
import { onDay } from "@santa/shared";
import { CheckIcon, PencilIcon, PlusIcon, TrashIcon, UsersIcon, XIcon } from "../Icons";
import { ConfirmButton } from "./ConfirmButton";
import { CreateGroupForm } from "./CreateGroupForm";
import { Modal } from "./Modal";
import { GroupSelect, useAdminSession } from "./session";
import { useToast } from "./Toast";

/**
 * Super Admin only: the groups, and the admins who run each one. Admins sign in with their own
 * password and only ever see their own group.
 */
export function AdminsTab({ onError }: { onError: (err: unknown) => void }) {
  const toast = useToast();
  const session = useAdminSession();
  const [admins, setAdmins] = useState<AdminAccount[] | null>(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<AdminAccount | null>(null);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setAdmins((await api<{ admins: AdminAccount[] }>("/admin/admins")).admins);
    } catch (err) {
      onError(err);
      setError(errorMessage(err));
    }
  }, [onError]);

  useEffect(() => {
    void load();
  }, [load]);

  const groupName = (id: string) => session.groups.find((g) => g.id === id)?.name ?? "Unknown";

  return (
    <div>
      <h2 className="font-hand text-4xl font-bold">Admins</h2>
      <p className="mt-1 text-ink-soft">
        Each admin runs one group and signs in with their own password. They only see their own
        group's people, rounds and themes. You see everything.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className="btn-primary" onClick={() => setAdding(true)}>
          <PlusIcon />
          Add admin
        </button>
        <button type="button" className="btn-ghost" onClick={() => setCreatingGroup(true)}>
          <UsersIcon />
          Create group
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-berry/10 px-4 py-2 font-bold text-berry">
          {error}
        </p>
      )}

      <section className="mt-8">
        <h3 className="font-hand text-3xl font-bold">Groups</h3>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {session.groups.map((g) => (
            <li
              key={g.id}
              className="flex items-center justify-between gap-3 rounded-xl bg-well/50 px-4 py-3"
            >
              <span className="font-bold">{g.name}</span>
              <span className="flex items-center gap-2 text-sm text-ink-soft">
                {admins?.filter((a) => a.groupId === g.id).length ?? 0} admin(s)
                <button
                  type="button"
                  aria-label={`Rename ${g.name}`}
                  title={`Rename ${g.name}`}
                  className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-ink/5 hover:text-ink"
                  onClick={() => setRenaming(g)}
                >
                  <PencilIcon />
                </button>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h3 className="font-hand text-3xl font-bold">Admin accounts</h3>
        {admins === null ? (
          !error && <p className="mt-3 text-ink-soft">Loading…</p>
        ) : admins.length === 0 ? (
          <p className="mt-3 text-ink-soft">No admins yet. Add one to let someone run a group.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {admins.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-well/50 px-4 py-3"
              >
                <span>
                  <span className="font-bold">{a.name}</span>
                  <span className="ml-2 inline-block rounded-full bg-ink/10 px-2.5 py-0.5 text-xs font-bold text-ink/75">
                    {groupName(a.groupId)}
                  </span>
                  <span className="mt-0.5 block text-sm text-ink-soft">
                    Added {onDay(a.createdAt)}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <button
                    type="button"
                    className="btn-ghost min-h-9 px-4 py-1 text-sm"
                    onClick={() => setEditing(a)}
                  >
                    <PencilIcon />
                    Edit
                  </button>
                  <ConfirmButton
                    className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-berry hover:bg-berry/10"
                    ariaLabel={`Remove ${a.name}`}
                    question={`Remove ${a.name}?`}
                    detail="They can't sign in any more. Their group and everything in it stay as they are."
                    confirmLabel="Remove admin"
                    confirmIcon={<TrashIcon />}
                    onConfirm={async () => {
                      try {
                        await api(`/admin/admins/${a.id}`, { method: "DELETE" });
                        await load();
                        toast(`${a.name} was removed.`);
                      } catch (err) {
                        setError(errorMessage(err));
                      }
                    }}
                  >
                    <TrashIcon className="h-5 w-5" />
                  </ConfirmButton>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal open={adding} title="Add an admin" onClose={() => setAdding(false)}>
        {adding && (
          <AdminForm
            onCancel={() => setAdding(false)}
            onSaved={async (name) => {
              setAdding(false);
              await load();
              toast(`${name} can now sign in with their password.`);
            }}
          />
        )}
      </Modal>
      <Modal open={editing !== null} title="Edit admin" onClose={() => setEditing(null)}>
        {editing && (
          <AdminForm
            admin={editing}
            onCancel={() => setEditing(null)}
            onSaved={async (name) => {
              setEditing(null);
              await load();
              toast(`${name}'s details were saved.`);
            }}
          />
        )}
      </Modal>
      <Modal open={creatingGroup} title="Create a group" onClose={() => setCreatingGroup(false)}>
        <CreateGroupForm
          onCancel={() => setCreatingGroup(false)}
          onCreated={async (name) => {
            setCreatingGroup(false);
            await session.reloadGroups();
            toast(`${name} was created.`);
          }}
        />
      </Modal>
      <Modal open={renaming !== null} title="Rename group" onClose={() => setRenaming(null)}>
        {renaming && (
          <RenameGroupForm
            group={renaming}
            onCancel={() => setRenaming(null)}
            onSaved={async () => {
              setRenaming(null);
              await session.reloadGroups();
              toast("Group renamed.");
            }}
          />
        )}
      </Modal>
    </div>
  );
}

/** Adding an admin (name, group, password) or editing one (name, new password). */
function AdminForm({
  admin,
  onSaved,
  onCancel,
}: {
  admin?: AdminAccount;
  onSaved: (name: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(admin?.name ?? "");
  const [groupId, setGroupId] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        setError("");
        try {
          if (admin) {
            await api(`/admin/admins/${admin.id}`, {
              method: "PATCH",
              body: password ? { name, password } : { name },
            });
          } else {
            await api("/admin/admins", { method: "POST", body: { name, groupId, password } });
          }
          await onSaved(name.trim());
        } catch (err) {
          setError(errorMessage(err));
          setSaving(false);
        }
      }}
    >
      <div className="grid gap-4">
        {!admin && <GroupSelect id="admin-group" value={groupId} onChange={setGroupId} />}
        <div>
          <label htmlFor="admin-name" className="label">
            Name
          </label>
          <input
            id="admin-name"
            className="field"
            required
            maxLength={60}
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <p className="mt-1 text-xs text-ink-soft">
            Their dashboard is called &ldquo;{name.trim() || "Name"}&rsquo;s Workshop&rdquo;.
          </p>
        </div>
        <div>
          <label htmlFor="admin-password" className="label">
            {admin ? "New password (leave empty to keep it)" : "Password"}
          </label>
          <input
            id="admin-password"
            type="password"
            className="field"
            required={!admin}
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <p className="mt-1 text-xs text-ink-soft">
            At least 8 characters, different from yours and every other admin&rsquo;s. Share it with
            them privately.
          </p>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-3 font-bold text-berry">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" className="btn-ghost" disabled={saving} onClick={onCancel}>
          <XIcon />
          Cancel
        </button>
        <button type="submit" className="btn-primary" disabled={saving}>
          <CheckIcon />
          {saving ? "Saving…" : admin ? "Save" : "Add admin"}
        </button>
      </div>
    </form>
  );
}

function RenameGroupForm({
  group,
  onSaved,
  onCancel,
}: {
  group: { id: string; name: string };
  onSaved: () => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(group.name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          await api(`/admin/groups/${group.id}`, { method: "PATCH", body: { name } });
          await onSaved();
        } catch (err) {
          setError(errorMessage(err));
          setSaving(false);
        }
      }}
    >
      <label htmlFor="rename-group" className="label">
        Group name
      </label>
      <input
        id="rename-group"
        className="field"
        required
        maxLength={60}
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {error && (
        <p role="alert" className="mt-3 font-bold text-berry">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" className="btn-ghost" disabled={saving} onClick={onCancel}>
          <XIcon />
          Cancel
        </button>
        <button type="submit" className="btn-primary" disabled={saving}>
          <CheckIcon />
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
