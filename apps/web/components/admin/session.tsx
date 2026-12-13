"use client";

import { createContext, useCallback, useContext } from "react";
import type { Group } from "@santa/shared";

/** Who's signed in to the admin, and (for the Super Admin) which group they're looking at. */
export interface AdminSession {
  role: "super" | "admin";
  name: string;
  /** The groups this person can see (all of them for the Super Admin). */
  groups: Group[];
  /** The Super Admin's group filter: null shows every group. Admins always see only theirs. */
  filter: string | null;
  /** Fetches the groups again (after creating one). */
  reloadGroups: () => Promise<void>;
}

const SessionContext = createContext<AdminSession>({
  role: "admin",
  name: "",
  groups: [],
  filter: null,
  reloadGroups: async () => {},
});

export const AdminSessionProvider = SessionContext.Provider;
export const useAdminSession = () => useContext(SessionContext);

/** Adds the Super Admin's group filter to an admin API path (admins are scoped by the server). */
export function useScopedPath() {
  const { filter } = useAdminSession();
  return useCallback(
    (path: string) =>
      filter ? `${path}${path.includes("?") ? "&" : "?"}group=${encodeURIComponent(filter)}` : path,
    [filter],
  );
}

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
