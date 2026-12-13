"use client";

import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { CheckIcon, XIcon } from "../Icons";

/** Creates a group (Super Admin). It's then available in every group dropdown. */
export function CreateGroupForm({
  onCreated,
  onCancel,
}: {
  onCreated: (name: string) => Promise<void> | void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        setError("");
        try {
          await api("/admin/groups", { method: "POST", body: { name } });
          await onCreated(name.trim());
        } catch (err) {
          setError(errorMessage(err));
          setSaving(false);
        }
      }}
    >
      <label htmlFor="group-name" className="label">
        Group name
      </label>
      <input
        id="group-name"
        className="field"
        required
        maxLength={60}
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Coworkers"
      />
      <p className="mt-2 text-sm text-ink-soft">
        Each group has its own people, rounds and themes, and never sees another group's.
      </p>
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
          {saving ? "Creating…" : "Create group"}
        </button>
      </div>
    </form>
  );
}
