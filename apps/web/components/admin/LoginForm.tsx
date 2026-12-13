"use client";

import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { PaperCard, TapeLabel } from "../Craft";
import { LogInIcon } from "../Icons";

export function LoginForm({ onLoggedIn }: { onLoggedIn: () => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/admin/login", { method: "POST", body: { username, password } });
      onLoggedIn();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-4 py-12">
      <PaperCard className="px-7 pt-10 pb-8" tilt={-1}>
        <form onSubmit={submit}>
          <div className="text-center">
            <TapeLabel>Organizer</TapeLabel>
            <h1 className="font-hand mt-3 text-5xl font-bold">Santa's Workshop</h1>
          </div>
          <label htmlFor="username" className="label mt-6">
            Username
          </label>
          <input
            id="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            className="field"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            autoFocus
          />
          <label htmlFor="password" className="label mt-4">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            className="field"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && (
            <p role="alert" className="mt-3 font-bold text-berry">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="btn-primary mt-5 w-full"
            disabled={busy || !username || !password}
          >
            <LogInIcon />
            {busy ? "Checking…" : "Log in"}
          </button>
        </form>
      </PaperCard>
    </main>
  );
}
