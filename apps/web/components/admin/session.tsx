"use client";

import { createContext, useContext } from "react";
import {
  DEFAULT_PERMISSIONS,
  type AdminPermission,
  type Group,
  type Permissions,
} from "@santa/shared";

/** Who's signed in to the admin, what they can see, and what they're allowed to do. */
export interface AdminSession {
  role: "super" | "admin";
  name: string;
  /** The groups this person can see (all of them for the Super Admin). */
  groups: Group[];
  /** Fetches the groups (and permissions) again, e.g. after creating a group. */
  reloadGroups: () => Promise<void>;
  /** Whether the signed-in person may do this (always, for the Super Admin). */
  can: (permission: AdminPermission) => boolean;
  /** What admins and givers may do (for the Permission tab). */
  permissions: Permissions;
}

const SessionContext = createContext<AdminSession>({
  role: "admin",
  name: "",
  groups: [],
  reloadGroups: async () => {},
  can: () => false,
  permissions: DEFAULT_PERMISSIONS,
});

export const AdminSessionProvider = SessionContext.Provider;
export const useAdminSession = () => useContext(SessionContext);

/** The group a person or round belongs to, shown to the Super Admin (admins only see theirs). */
export function GroupBadge({ groupId }: { groupId: string }) {
  const { role, groups } = useAdminSession();
  if (role !== "super") return null;
  const name = groups.find((g) => g.id === groupId)?.name ?? "Unknown group";
  return (
    <span className="inline-block rounded-full bg-ink/10 px-2.5 py-0.5 text-xs font-bold text-ink/75">
      {name}
    </span>
  );
}

/**
 * Which group a new person or round goes into: shown to the Super Admin only, required,
 * and with nothing picked to start with. Admins' things always go into their own group.
 */
export function GroupSelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { role, groups } = useAdminSession();
  if (role !== "super") return null;
  return (
    <div>
      <label htmlFor={id} className="label">
        Group
      </label>
      <select
        id={id}
        className="field"
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="" disabled>
          Choose a group…
        </option>
        {groups.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </select>
    </div>
  );
}

/** "All groups" or one group: a list filter for the Super Admin (admins only have their own). */
export function GroupFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { role, groups } = useAdminSession();
  if (role !== "super") return null;
  return (
    <select
      aria-label="Filter by group"
      className="field w-auto"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">All groups</option>
      {groups.map((g) => (
        <option key={g.id} value={g.id}>
          {g.name}
        </option>
      ))}
    </select>
  );
}
