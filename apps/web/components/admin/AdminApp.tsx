"use client";

import { useCallback, useEffect, useState } from "react";
import { DEFAULT_LOOK_ID, type AdminRound, type Look, type SessionResponse } from "@santa/shared";
import { api, ApiError } from "@/lib/api";
import { applyLook, useLookPolling } from "@/lib/look";
import { TapeLabel } from "../Craft";
import { LogOutIcon } from "../Icons";
import { AdminsTab } from "./AdminsTab";
import { LoginForm } from "./LoginForm";
import { PeopleTab } from "./PeopleTab";
import { RoundsTab } from "./RoundsTab";
import { ThemeTab } from "./ThemeTab";
import { AdminSessionProvider, type AdminSession } from "./session";
import { ToastProvider } from "./Toast";
import { Sep } from "../Sep";

const TABS = [
  { id: "rounds", label: "Round", superOnly: false },
  { id: "people", label: "People", superOnly: false },
  { id: "theme", label: "Theme", superOnly: false },
  { id: "admins", label: "Admins", superOnly: true },
] as const;
type TabId = (typeof TABS)[number]["id"];

const FILTER_KEY = "santa-admin-group";

export function AdminApp() {
  const [auth, setAuth] = useState<"checking" | "in" | "out">("checking");
  const [tab, setTab] = useState<TabId>("rounds");
  // On the local dev server (.dev.vars DEV_AUTO_LOGIN=true) the API skips the password entirely.
  const [devAutoLogin, setDevAutoLogin] = useState(false);
  const [session, setSession] = useState<SessionResponse | null>(null);
  // The Super Admin's group filter (remembered in this browser); null shows every group.
  const [filter, setFilterState] = useState<string | null>(null);
  const setFilter = (value: string | null) => {
    setFilterState(value);
    try {
      if (value) localStorage.setItem(FILTER_KEY, value);
      else localStorage.removeItem(FILTER_KEY);
    } catch {
      // storage blocked: the filter just isn't remembered
    }
    // Also as a cookie, so the server draws the admin page in that group's theme on reload.
    document.cookie = value
      ? `santa_group_filter=${encodeURIComponent(value)}; path=/admin; max-age=31536000; samesite=lax`
      : "santa_group_filter=; path=/admin; max-age=0; samesite=lax";
  };

  const check = useCallback(async () => {
    try {
      const fresh = await api<SessionResponse>("/admin/session");
      setDevAutoLogin(fresh.devAutoLogin);
      setSession(fresh);
      if (fresh.role === "super") {
        let saved: string | null = null;
        try {
          saved = localStorage.getItem(FILTER_KEY);
        } catch {
          // ignore
        }
        setFilterState(saved && fresh.groups.some((g) => g.id === saved) ? saved : null);
      }
      setAuth("in");
    } catch {
      setAuth("out");
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  // The dashboard follows the open round's look: on sign-in, and live after that (so a change
  // made in another tab or by another organizer shows up here too).
  const checkLook = useCallback(() => {
    if (auth !== "in") return;
    // Admins follow their group's round; the Super Admin the filtered group's (or, with every
    // group showing, the Default theme).
    const group = filter ? `?group=${encodeURIComponent(filter)}` : "";
    if (session?.role === "super" && !filter) {
      api<{ looks: Look[] }>("/admin/looks")
        .then(({ looks }) => applyLook(looks.find((l) => l.id === DEFAULT_LOOK_ID) ?? null))
        .catch(() => {});
      return;
    }
    Promise.all([
      api<{ rounds: AdminRound[] }>(`/admin/rounds${group}`),
      api<{ looks: Look[] }>(`/admin/looks${group}`),
    ])
      .then(([{ rounds }, { looks }]) => {
        const id = rounds.find((r) => r.status !== "closed")?.look ?? DEFAULT_LOOK_ID;
        applyLook(looks.find((l) => l.id === id) ?? null);
      })
      .catch(() => {});
  }, [auth, filter, session?.role]);
  useEffect(() => checkLook(), [checkLook]);
  useLookPolling(checkLook);

  /** Any admin call that comes back 401 drops us back to the login screen. */
  const onUnauthorized = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.status === 401) setAuth("out");
  }, []);

  async function logout() {
    await api("/admin/logout", { method: "POST" }).catch(() => {});
    setAuth("out");
  }

  if (auth === "checking") {
    return <p className="font-hand pt-24 text-center text-3xl">Opening the workshop…</p>;
  }
  if (auth === "out") return <LoginForm onLoggedIn={() => void check()} />;

  const isSuper = session?.role === "super";
  const adminSession: AdminSession = {
    role: session?.role ?? "admin",
    name: session?.name ?? "",
    groups: session?.groups ?? [],
    filter: isSuper ? filter : null,
    reloadGroups: check,
  };

  return (
    <AdminSessionProvider value={adminSession}>
      <ToastProvider>
        <main className="mx-auto w-full max-w-4xl px-4 pt-8 pb-16">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <TapeLabel>Organizer</TapeLabel>
              <h1 className="font-hand mt-2 text-5xl leading-none font-bold sm:text-6xl">
                {isSuper || !session ? "Santa's Workshop" : `${session.name}'s Workshop`}
              </h1>
            </div>
            {isSuper && (
              <div className="min-w-48">
                <label htmlFor="group-filter" className="label">
                  Showing
                </label>
                <select
                  id="group-filter"
                  className="field"
                  value={filter ?? ""}
                  onChange={(e) => setFilter(e.target.value || null)}
                >
                  <option value="">All groups</option>
                  {(session?.groups ?? []).map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {devAutoLogin ? (
              <span
                className="rounded-full border-2 [border-style:var(--stitch)] border-pine/40 px-4 py-1.5 text-sm font-bold text-pine"
                title="DEV_AUTO_LOGIN is on in apps/api/.dev.vars, so no password is needed here"
              >
                Local dev
                <Sep />
                no login needed
              </span>
            ) : (
              <button type="button" className="btn-ghost" onClick={logout}>
                <LogOutIcon />
                Log out
              </button>
            )}
          </header>

          <div role="tablist" aria-label="Sections" className="mt-8 flex gap-2 overflow-x-auto">
            {TABS.filter((t) => isSuper || !t.superOnly).map((t) => (
              <button
                key={t.id}
                id={`tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                onClick={() => setTab(t.id)}
                className={`min-h-11 shrink-0 rounded-t-xl px-5 py-2 font-bold transition ${
                  tab === t.id
                    ? "bg-cream text-ink"
                    : "bg-cream/40 text-ink-soft hover:bg-cream/70 focus-visible:bg-cream/70"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div
            role="tabpanel"
            id={`panel-${tab}`}
            aria-labelledby={`tab-${tab}`}
            className="paper-card rounded-tl-none px-4 py-6 sm:px-8 sm:py-8"
          >
            {/* Changing the group filter reloads the tab with that group's things. */}
            <div className="relative" key={filter ?? "all"}>
              {tab === "rounds" && <RoundsTab onError={onUnauthorized} />}
              {tab === "people" && <PeopleTab onError={onUnauthorized} />}
              {tab === "theme" && <ThemeTab onError={onUnauthorized} />}
              {tab === "admins" && isSuper && <AdminsTab onError={onUnauthorized} />}
            </div>
          </div>
        </main>
      </ToastProvider>
    </AdminSessionProvider>
  );
}
