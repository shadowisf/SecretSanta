"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ADMIN_PERMISSIONS,
  GIVER_PERMISSIONS,
  type AdminAccount,
  type Permissions,
} from "@santa/shared";
import { api, errorMessage } from "@/lib/api";
import { onDay } from "@santa/shared";
import { CheckIcon, PencilIcon, PlusIcon, TrashIcon, XIcon } from "../Icons";
import { ConfirmButton } from "./ConfirmButton";
import { ListCount } from "./ListCount";
import { Modal } from "./Modal";
import { GroupFilter, GroupSelect, useAdminSession } from "./session";
import { useToast } from "./Toast";

/**
 * Super Admin only: admin accounts (who runs which group), the groups, and what admins and givers
 * are allowed to do. Admins sign in with their own password and only ever see their own group.
 */
export function PermissionTab({ onError }: { onError: (err: unknown) => void }) {
  const toast = useToast();
  const session = useAdminSession();
  const [admins, setAdmins] = useState<AdminAccount[] | null>(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<AdminAccount | null>(null);
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const [permissions, setPermissions] = useState<Permissions>(session.permissions);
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
  const shownAdmins = (admins ?? []).filter(
    (a) =>
      (!groupFilter || a.groupId === groupFilter) &&
      `${a.name} ${a.username}`.toLowerCase().includes(search.trim().toLowerCase()),
  );

  /** Flips one permission and saves straight away. */
  async function toggle(kind: "admin" | "giver", key: string, value: boolean) {
    const next = { ...permissions, [kind]: { ...permissions[kind], [key]: value } } as Permissions;
    setPermissions(next);
    try {
      await api("/admin/permissions", { method: "PUT", body: next });
      await session.reloadGroups(); // refresh what the screens show
      toast("Permissions saved.");
    } catch (err) {
      setPermissions(permissions);
      setError(errorMessage(err));
    }
  }

  return (
    <div>
      <h2 className="font-hand text-4xl font-bold">Permission</h2>
      <p className="mt-1 text-ink-soft">
        Admin accounts, and what admins and givers are allowed to do. Each admin signs in with their
        own username and password, runs one group and only sees its people, rounds and photos. You
        sign in as &ldquo;santa&rdquo; and can always do everything.
      </p>
      <div className="mt-4">
        <button type="button" className="btn-primary" onClick={() => setAdding(true)}>
          <PlusIcon />
          Add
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
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            type="search"
            className="field max-w-xs flex-1"
            placeholder="Search admins…"
            aria-label="Search admins"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <GroupFilter value={groupFilter} onChange={setGroupFilter} />
        </div>
        {admins && <ListCount shown={shownAdmins.length} total={admins.length} />}
        {admins === null ? (
          !error && <p className="mt-3 text-ink-soft">Loading…</p>
        ) : admins.length === 0 ? (
          <p className="mt-3 text-ink-soft">No admins yet. Add one to let someone run a group.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {shownAdmins.length === 0 && <li className="text-ink-soft">No admins match.</li>}
            {shownAdmins.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-well/50 px-4 py-3"
              >
                <span>
                  <span className="font-bold">{a.name}</span>
                  <span className="ml-1.5 text-sm text-ink-soft">@{a.username}</span>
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
                    aria-label={`Edit ${a.name}`}
                    title={`Edit ${a.name}`}
                    className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-ink-soft hover:bg-ink/5 hover:text-ink"
                    onClick={() => setEditing(a)}
                  >
                    <PencilIcon className="h-5 w-5" />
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

      <PermissionList
        title="What admins can do"
        hint="In their own group only."
        items={ADMIN_PERMISSIONS}
        values={permissions.admin}
        onChange={(key, value) => void toggle("admin", key, value)}
      />
      <PermissionList
        title="What givers can do"
        hint="Everyone with a link, in every group."
        items={GIVER_PERMISSIONS}
        values={permissions.giver}
        onChange={(key, value) => void toggle("giver", key, value)}
      />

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
  const [username, setUsername] = useState(admin?.username ?? "");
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
              body: password ? { name, username, password } : { name, username },
            });
          } else {
            await api("/admin/admins", {
              method: "POST",
              body: { name, username, groupId, password },
            });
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
          <label htmlFor="admin-username" className="label">
            Username
          </label>
          <input
            id="admin-username"
            className="field"
            required
            minLength={3}
            maxLength={30}
            pattern="[A-Za-z0-9._-]+"
            autoCapitalize="none"
            spellCheck={false}
            autoComplete="off"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <p className="mt-1 text-xs text-ink-soft">
            What they sign in with: 3 to 30 letters, numbers, dots, dashes or underscores.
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
            At least 8 characters. Share their username and password with them privately.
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

/** A list of on/off switches for one kind of user. */
function PermissionList<K extends string>({
  title,
  hint,
  items,
  values,
  onChange,
}: {
  title: string;
  hint: string;
  items: readonly { key: K; name: string; hint: string }[];
  values: Record<K, boolean>;
  onChange: (key: K, value: boolean) => void;
}) {
  return (
    <section className="mt-8">
      <h3 className="font-hand text-3xl font-bold">{title}</h3>
      <p className="text-sm text-ink-soft">{hint}</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item.key}>
            <label className="flex h-full cursor-pointer items-start gap-3 rounded-xl bg-well/50 px-4 py-3">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 shrink-0 accent-pine"
                checked={values[item.key]}
                onChange={(e) => onChange(item.key, e.target.checked)}
              />
              <span>
                <span className="block font-bold">{item.name}</span>
                <span className="block text-sm text-ink-soft">{item.hint}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
