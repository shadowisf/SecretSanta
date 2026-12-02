"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { TapeLabel } from "../Craft";
import { HistoryTab } from "./HistoryTab";
import { LoginForm } from "./LoginForm";
import { PeopleTab } from "./PeopleTab";
import { RoundTab } from "./RoundTab";

const TABS = [
  { id: "round", label: "This month" },
  { id: "people", label: "People" },
  { id: "history", label: "History" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function AdminApp() {
  const [auth, setAuth] = useState<"checking" | "in" | "out">("checking");
  const [tab, setTab] = useState<TabId>("round");

  const check = useCallback(async () => {
    try {
      await api("/admin/session");
      setAuth("in");
    } catch {
      setAuth("out");
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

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
  if (auth === "out") return <LoginForm onLoggedIn={() => setAuth("in")} />;

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pt-8 pb-16">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <TapeLabel>Organiser</TapeLabel>
          <h1 className="font-hand mt-2 text-5xl leading-none font-bold sm:text-6xl">
            Santa's workshop
          </h1>
        </div>
        <button type="button" className="btn-ghost" onClick={logout}>
          Log out
        </button>
      </header>

      <div role="tablist" aria-label="Sections" className="mt-8 flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => setTab(t.id)}
            className={`min-h-11 shrink-0 rounded-t-xl border-2 border-b-0 px-5 py-2 font-bold transition ${
              tab === t.id
                ? "border-ink/15 bg-cream text-ink"
                : "border-transparent bg-cream/40 text-ink-soft hover:bg-cream/70 focus-visible:bg-cream/70"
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
        <div className="relative">
          {tab === "round" && <RoundTab onError={onUnauthorized} />}
          {tab === "people" && <PeopleTab onError={onUnauthorized} />}
          {tab === "history" && <HistoryTab onError={onUnauthorized} />}
        </div>
      </div>
    </main>
  );
}
