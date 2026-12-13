"use client";

import { useState } from "react";
import { PERSON_COLORS, type AdminPerson } from "@santa/shared";
import { CheckIcon, PlusIcon, XIcon } from "../Icons";
import { GroupSelect } from "./session";

export type PersonChanges = {
  name: string;
  color: string;
  active: boolean;
  /** Only when adding someone (the Super Admin picks it; admins' people go into their group). */
  groupId?: string;
};

/** Shared by the "Add someone" and "Edit" modals; without `person` it's a blank new-person form. */
export function PersonForm({
  person,
  defaultColor = PERSON_COLORS[0],
  onSave,
  onCancel,
}: {
  person?: AdminPerson;
  defaultColor?: string;
  onSave: (changes: PersonChanges) => Promise<void>;
  onCancel: () => void;
}) {
  const id = person?.id ?? "new";
  const [name, setName] = useState(person?.name ?? "");
  const [color, setColor] = useState<string>(person?.color ?? defaultColor);
  const [active, setActive] = useState(person?.active ?? true);
  const [groupId, setGroupId] = useState("");
  const [saving, setSaving] = useState(false);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        await onSave({ name, color, active, groupId: groupId || undefined });
        setSaving(false);
      }}
    >
      {!person && (
        <div className="mb-5">
          <GroupSelect id={`person-group-${id}`} value={groupId} onChange={setGroupId} />
        </div>
      )}
      <label htmlFor={`person-name-${id}`} className="label">
        Name
      </label>
      <input
        id={`person-name-${id}`}
        className="field"
        required
        maxLength={60}
        value={name}
        autoFocus
        onChange={(e) => setName(e.target.value)}
      />

      <fieldset className="mt-5">
        <legend className="label">Tag color</legend>
        <div className="flex flex-wrap gap-2">
          {PERSON_COLORS.map((c) => (
            <label key={c} className="cursor-pointer" title={c}>
              <input
                type="radio"
                name={`color-${id}`}
                value={c}
                checked={color.toLowerCase() === c.toLowerCase()}
                onChange={() => setColor(c)}
                className="peer sr-only"
              />
              <span
                className="block h-9 w-9 rounded-full ring-2 ring-transparent ring-offset-2 ring-offset-cream transition peer-checked:ring-ink peer-focus-visible:ring-pine"
                style={{ backgroundColor: c }}
              />
              <span className="sr-only">{c}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="mt-5 flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          className="mt-0.5 h-5 w-5 shrink-0 accent-pine"
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
        />
        <span>
          <span className="font-bold">Active</span>
          <span className="block text-sm text-ink-soft">
            Inactive people can't join new rounds. Their link still works.
          </span>
        </span>
      </label>

      <div className="mt-7 flex justify-end gap-3">
        <button type="button" className="btn-ghost" onClick={onCancel}>
          <XIcon />
          Cancel
        </button>
        <button type="submit" className="btn-primary" disabled={saving || !name.trim()}>
          {person ? <CheckIcon /> : <PlusIcon />}
          {saving ? "Saving…" : person ? "Save" : "Add person"}
        </button>
      </div>
    </form>
  );
}
