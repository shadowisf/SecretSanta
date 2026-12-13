"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ALL_TOUCHES,
  BULLET_STYLES,
  CARD_STYLES,
  LOOK_TOUCHES,
  NO_TOUCHES,
  DEFAULT_LOOK_ID,
  FALLBACK_LOOK,
  GIFT_OBJECTS,
  LOOK_FONTS,
  PATTERN_SETS,
  roundName,
  type AdminRound,
  type Look,
  type LookColors,
  type LookInput,
} from "@santa/shared";
import { api, errorMessage } from "@/lib/api";
import { applyLook, fontStack, LookContext, lookStyle } from "@/lib/look";
import { CheckCircleIcon, CheckIcon, PencilIcon, PlusIcon, TrashIcon, XIcon } from "../Icons";
import { Bullet } from "../Bullet";
import { PaperCard, TapeLabel } from "../Craft";
import { GiftTag } from "../GiftTag";
import { ParcelArt } from "../ParcelArt";
import { Snowfall } from "../Snowfall";
import { ConfirmButton } from "./ConfirmButton";
import { Picker } from "./Picker";
import { Modal } from "./Modal";
import { useScopedPath } from "./session";
import { useToast } from "./Toast";

const isOpen = (r: AdminRound) => r.status !== "closed";

const COLOR_FIELDS: { key: keyof LookColors; label: string }[] = [
  { key: "page", label: "Page" },
  { key: "card", label: "Cards" },
  { key: "primary", label: "Main accent" },
  { key: "secondary", label: "Second accent" },
  { key: "highlight", label: "Highlight" },
  { key: "text", label: "Text" },
];

/**
 * Themes (looks) live in the database: add, edit and delete them here, and pick which one each
 * round uses. Participants' links show their round's look, and this dashboard follows the open
 * round's.
 */
export function ThemeTab({ onError }: { onError: (err: unknown) => void }) {
  const scoped = useScopedPath();
  const toast = useToast();
  const [rounds, setRounds] = useState<AdminRound[] | null>(null);
  const [looks, setLooks] = useState<Look[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState("");
  // The look being edited ("new" for a new one).
  const [editing, setEditing] = useState<Look | "new" | null>(null);

  const load = useCallback(async () => {
    try {
      const [{ rounds }, { looks }] = await Promise.all([
        api<{ rounds: AdminRound[] }>(scoped("/admin/rounds")),
        api<{ looks: Look[] }>(scoped("/admin/looks")),
      ]);
      // The open round first, then newest first.
      const sorted = [...rounds].sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)));
      setRounds(sorted);
      setLooks(looks);
      setSelectedId((id) => id ?? sorted[0]?.id ?? null);
      return { rounds: sorted, looks };
    } catch (err) {
      onError(err);
      setError(errorMessage(err));
      return null;
    }
  }, [onError, scoped]);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = rounds?.find((r) => r.id === selectedId);
  const openRound = rounds?.find(isOpen);

  /** Restyles this dashboard if the open round's look is involved. */
  function refreshOwnLook(nextRounds: AdminRound[], nextLooks: Look[]) {
    const id = nextRounds.find(isOpen)?.look ?? DEFAULT_LOOK_ID;
    applyLook(nextLooks.find((l) => l.id === id) ?? null);
  }

  async function choose(look: Look) {
    if (!selected || look.id === selected.look) return;
    setSaving(look.id);
    setError("");
    try {
      await api(`/admin/rounds/${selected.id}`, { method: "PATCH", body: { look: look.id } });
      const next = rounds!.map((r) => (r.id === selected.id ? { ...r, look: look.id } : r));
      setRounds(next);
      refreshOwnLook(next, looks!);
      toast(`${roundName(selected.label)} now uses ${look.name}.`);
    } catch (err) {
      onError(err);
      setError(errorMessage(err));
    }
    setSaving(null);
  }

  async function save(input: LookInput) {
    const isNew = editing === "new";
    const edited = isNew ? null : (editing as Look);
    const { look } = await api<{ look: Look }>(
      isNew ? "/admin/looks" : `/admin/looks/${edited!.id}`,
      {
        method: isNew ? "POST" : "PATCH",
        body: input,
      },
    );
    setEditing(null);
    // An admin editing a shared theme gets their own copy (and their rounds switch to it), so
    // reload rather than patch the list in place.
    const fresh = await load();
    if (fresh) refreshOwnLook(fresh.rounds, fresh.looks);
    toast(
      isNew
        ? `${look.name} added.`
        : edited && look.id !== edited.id
          ? `${look.name} saved as your group's own copy.`
          : `${look.name} saved.`,
    );
  }

  async function remove(look: Look) {
    setError("");
    try {
      await api(`/admin/looks/${look.id}`, { method: "DELETE" });
      const result = await load();
      if (result) refreshOwnLook(result.rounds, result.looks);
      toast(`${look.name} deleted.`);
    } catch (err) {
      onError(err);
      setError(errorMessage(err));
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-hand text-4xl font-bold">Theme</h2>
          <p className="mt-1 text-ink-soft">
            Each round has its own theme. Participants' links show their round's, and this dashboard
            follows the open round.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setEditing("new")}>
          <PlusIcon />
          New theme
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-berry/10 px-4 py-2 font-bold text-berry">
          {error}
        </p>
      )}

      {rounds === null || looks === null ? (
        !error && <p className="mt-6 text-ink-soft">Loading…</p>
      ) : (
        <>
          {rounds.length > 0 ? (
            <div className="mt-5 max-w-sm">
              <label htmlFor="theme-round" className="label">
                Round
              </label>
              <select
                id="theme-round"
                className="field"
                value={selectedId ?? ""}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {rounds.map((r) => (
                  <option key={r.id} value={r.id}>
                    {roundName(r.label)}
                    {isOpen(r) ? " (current)" : ""}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <p className="mt-5 text-ink-soft">
              Create a round to give it a theme. You can still add and edit themes now.
            </p>
          )}

          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {looks.map((look) => {
              const active = selected?.look === look.id;
              const usedBy = rounds.filter((r) => r.look === look.id);
              return (
                <li
                  key={look.id}
                  className={`relative rounded-2xl border-2 p-3 transition ${
                    active ? "border-pine bg-pine/10" : "border-ink/15 hover:border-ink/35"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => choose(look)}
                    disabled={!selected || saving !== null}
                    aria-pressed={active}
                    aria-label={
                      selected ? `Use ${look.name} for ${roundName(selected.label)}` : look.name
                    }
                    // Stretched over the whole card (see ::after), so clicking anywhere on it picks the theme.
                    className="block w-full text-left after:absolute after:inset-0 after:rounded-2xl after:content-[''] disabled:cursor-default"
                  >
                    <LookSwatch look={look} />
                  </button>
                  <div className="mt-3 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 font-bold">
                        {look.name}
                        {active && <CheckCircleIcon className="h-5 w-5 text-pine" />}
                        {saving === look.id && (
                          <span className="text-sm font-normal text-ink-soft">Saving…</span>
                        )}
                      </p>
                      {look.blurb && <p className="mt-0.5 text-sm text-ink-soft">{look.blurb}</p>}
                      <p className="mt-0.5 text-xs font-bold text-ink-soft">
                        by {look.author ?? "Santa"}
                      </p>
                    </div>
                    <div className="relative z-10 flex shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditing(look)}
                        aria-label={`Edit ${look.name}`}
                        title={`Edit ${look.name}`}
                        className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-ink-soft hover:bg-ink/5 hover:text-ink"
                      >
                        <PencilIcon className="h-5 w-5" />
                      </button>
                      {look.id !== DEFAULT_LOOK_ID && (
                        <ConfirmButton
                          className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-berry hover:bg-berry/10"
                          ariaLabel={`Delete ${look.name}`}
                          question={`Delete ${look.name}?`}
                          detail={
                            usedBy.length
                              ? `${usedBy.map((r) => roundName(r.label)).join(", ")} ${usedBy.length === 1 ? "uses" : "use"} it and will switch to the Default theme. This can't be undone.`
                              : "No round uses it. This can't be undone."
                          }
                          confirmLabel="Delete theme"
                          confirmIcon={<TrashIcon />}
                          onConfirm={() => remove(look)}
                        >
                          <TrashIcon className="h-5 w-5" />
                        </ConfirmButton>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          {openRound && (
            <p className="mt-4 text-sm text-ink-soft">
              Open links pick up theme changes within about 15 seconds, no refresh needed.
            </p>
          )}
        </>
      )}

      <Modal
        open={editing !== null}
        wide
        title={editing === "new" ? "New theme" : "Edit theme"}
        onClose={() => setEditing(null)}
      >
        {editing !== null && (
          <LookForm
            initial={editing === "new" ? null : editing}
            onCancel={() => setEditing(null)}
            onSave={save}
          />
        )}
      </Modal>
    </div>
  );
}

/** A tiny page in the look's own colors and heading font, with one of its gifts. */
function LookSwatch({ look }: { look: Look }) {
  return (
    <LookContext.Provider value={look}>
      <span
        className="flex items-center gap-3 rounded-xl bg-kraft p-3"
        style={lookStyle(look)}
        aria-hidden="true"
      >
        <span className="w-16 shrink-0">
          <ParcelArt variant={0} />
        </span>
        <span className="block min-w-0 flex-1 rounded-lg bg-cream p-3 text-ink">
          <span className="font-hand block truncate text-2xl leading-tight font-bold">Aa Bb</span>
          <span className="mt-2 flex gap-2">
            <span className="h-5 w-12 rounded-md bg-berry" />
            <span className="h-5 w-12 rounded-md bg-pine" />
            <span className="h-5 w-5 rounded-full bg-mustard" />
          </span>
        </span>
      </span>
    </LookContext.Provider>
  );
}

function LookForm({
  initial,
  onSave,
  onCancel,
}: {
  /** The look being edited, or null for a new one (starts from Default's values). */
  initial: Look | null;
  onSave: (input: LookInput) => Promise<void>;
  onCancel: () => void;
}) {
  const start = initial ?? { ...FALLBACK_LOOK, name: "", blurb: "" };
  const [draft, setDraft] = useState<LookInput>({
    name: start.name,
    blurb: start.blurb,
    colors: { ...start.colors },
    headingFont: start.headingFont,
    bodyFont: start.bodyFont,
    object: start.object,
    patterns: start.patterns,
    card: start.card,
    bullet: start.bullet,
    touches: { ...start.touches },
    ideasTitle: start.ideasTitle,
    ideasIntro: start.ideasIntro,
    ideas: start.ideas,
  });
  // Edited as text, one idea per line; blank lines are ignored.
  const [ideasText, setIdeasText] = useState((start.ideas ?? []).join("\n"));
  const ideaList = ideasText
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = <K extends keyof LookInput>(key: K, value: LookInput[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const setColor = (key: keyof LookColors, value: string) =>
    setDraft((d) => ({ ...d, colors: { ...d.colors, [key]: value } }));
  // What's being hovered in a dropdown, shown in the preview until the pointer moves away.
  const [hover, setHover] = useState<Partial<LookInput> | null>(null);
  const preview: Look = {
    id: "preview",
    ...draft,
    blurb: draft.blurb ?? "",
    card: draft.card ?? "tag",
    bullet: draft.bullet ?? "button",
    // Themes saved before a touch existed don't have it yet: it counts as off.
    touches: { ...NO_TOUCHES, ...(draft.touches ?? ALL_TOUCHES) },
    ideasTitle: draft.ideasTitle ?? "",
    ideasIntro: draft.ideasIntro ?? "",
    ideas: ideaList,
    ...(hover as Partial<Look>),
  };
  const validColors = Object.values(draft.colors).every((c) => /^#[0-9a-fA-F]{6}$/.test(c));

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          await onSave({ ...draft, ideas: ideaList });
        } catch (err) {
          setError(errorMessage(err));
          setBusy(false);
        }
      }}
    >
      <div className="grid gap-6 md:grid-cols-[1fr_15rem]">
        <div className="grid content-start gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="look-name" className="label">
                Name
              </label>
              <input
                id="look-name"
                className="field"
                required
                maxLength={40}
                value={draft.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="e.g. Peppermint Party"
              />
            </div>
            <div>
              <label htmlFor="look-blurb" className="label">
                Short description
              </label>
              <input
                id="look-blurb"
                className="field"
                maxLength={120}
                value={draft.blurb}
                onChange={(e) => set("blurb", e.target.value)}
                placeholder="Optional"
              />
            </div>
          </div>

          <fieldset>
            <legend className="label">Colors</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {COLOR_FIELDS.map(({ key, label }) => (
                <label
                  key={key}
                  className="flex items-center gap-2 rounded-xl border-2 border-ink/15 bg-well px-2 py-1.5"
                >
                  <input
                    type="color"
                    className="h-8 w-8 shrink-0 cursor-pointer rounded-md border-0 bg-transparent p-0"
                    value={
                      /^#[0-9a-fA-F]{6}$/.test(draft.colors[key]) ? draft.colors[key] : "#000000"
                    }
                    onChange={(e) => setColor(key, e.target.value)}
                    aria-label={`${label} color`}
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-ink-soft">{label}</span>
                    <input
                      className="w-full bg-transparent font-mono text-sm outline-none"
                      value={draft.colors[key]}
                      onChange={(e) => setColor(key, e.target.value.trim())}
                      maxLength={7}
                      aria-label={`${label} color code`}
                    />
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <Picker
              id="look-heading"
              label="Heading font"
              value={draft.headingFont}
              options={LOOK_FONTS}
              onChange={(v) => set("headingFont", v)}
              onPreview={(v) => setHover(v ? { headingFont: v } : null)}
              optionStyle={(f) => ({ fontFamily: fontStack(f) })}
            />
            <Picker
              id="look-body"
              label="Body font"
              value={draft.bodyFont}
              options={LOOK_FONTS}
              onChange={(v) => set("bodyFont", v)}
              onPreview={(v) => setHover(v ? { bodyFont: v } : null)}
              optionStyle={(f) => ({ fontFamily: fontStack(f) })}
            />
            <Picker
              id="look-object"
              label="Gift"
              value={draft.object}
              options={GIFT_OBJECTS}
              onChange={(v) => set("object", v)}
              onPreview={(v) => setHover(v ? { object: v } : null)}
            />
            <Picker
              id="look-patterns"
              label="Wrapping patterns"
              value={draft.patterns}
              options={PATTERN_SETS}
              onChange={(v) => set("patterns", v)}
              onPreview={(v) => setHover(v ? { patterns: v } : null)}
            />
            <Picker
              id="look-card"
              label="Name card"
              value={draft.card ?? "tag"}
              options={CARD_STYLES}
              onChange={(v) => set("card", v)}
              onPreview={(v) => setHover(v ? { card: v } : null)}
            />
            <Picker
              id="look-bullet"
              label="List bullets"
              value={draft.bullet ?? "button"}
              options={BULLET_STYLES}
              onChange={(v) => set("bullet", v)}
              onPreview={(v) => setHover(v ? { bullet: v } : null)}
            />
          </div>
          <fieldset>
            <legend className="label">Touches</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {LOOK_TOUCHES.map((t) => (
                <label key={t.key} className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 h-5 w-5 shrink-0 accent-pine"
                    checked={(draft.touches ?? ALL_TOUCHES)[t.key]}
                    onChange={(e) =>
                      set("touches", {
                        ...(draft.touches ?? ALL_TOUCHES),
                        [t.key]: e.target.checked,
                      })
                    }
                  />
                  <span>
                    <span className="block font-bold">{t.name}</span>
                    <span className="block text-sm text-ink-soft">{t.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="grid gap-4">
            <legend className="label">Gift ideas (shown under the reveal, 3 at a time)</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="look-ideas-title" className="label">
                  Heading
                </label>
                <input
                  id="look-ideas-title"
                  className="field"
                  required
                  maxLength={40}
                  value={draft.ideasTitle ?? ""}
                  onChange={(e) => set("ideasTitle", e.target.value)}
                  placeholder="e.g. Make it by hand"
                />
              </div>
              <div>
                <label htmlFor="look-ideas-intro" className="label">
                  Line under it
                </label>
                <input
                  id="look-ideas-intro"
                  className="field"
                  maxLength={100}
                  value={draft.ideasIntro ?? ""}
                  onChange={(e) => set("ideasIntro", e.target.value)}
                  placeholder="Optional"
                />
              </div>
            </div>
            <div>
              <label htmlFor="look-ideas" className="label">
                Ideas, one per line ({ideaList.length})
              </label>
              <textarea
                id="look-ideas"
                className="field min-h-36"
                value={ideasText}
                onChange={(e) => setIdeasText(e.target.value)}
                placeholder={"Fuzzy socks\nHot chocolate sachets\nLip balm"}
              />
              {ideaList.length < 3 && (
                <p className="mt-1 text-sm font-bold text-berry">Add at least 3 ideas.</p>
              )}
            </div>
          </fieldset>
        </div>

        {/* Live preview, styled only inside this box. Pinned while the form scrolls, so hovering an
            option anywhere shows it here. */}
        <div className="self-start md:sticky md:top-0">
          <p className="label">Preview</p>
          <LookContext.Provider value={preview}>
            <div
              className="relative overflow-hidden rounded-2xl bg-kraft p-4 text-ink"
              style={validColors ? lookStyle(preview) : {}}
            >
              <Snowfall contained />
              <div className="mx-auto grid w-40 grid-cols-2 gap-1">
                {[0, 1, 2, 3].map((v) => (
                  <div
                    key={v}
                    style={{
                      rotate: preview.touches.giftTilt ? `${[-4, 3, -2, 5][v]}deg` : "0deg",
                    }}
                  >
                    <ParcelArt variant={v} />
                  </div>
                ))}
              </div>
              <div className="mx-auto mt-3 w-36">
                <GiftTag name="Les" color={null} />
              </div>
              <PaperCard
                as="div"
                className="mt-6 px-4 pt-6 pb-4 text-center"
                tape="var(--color-berry)"
                tilt={-1}
              >
                <TapeLabel>Secret Santa</TapeLabel>
                <p className="font-hand mt-2 text-2xl leading-tight font-bold text-berry">
                  {preview.ideasTitle || draft.name || "Your theme"}
                </p>
                <p className="mt-1 font-body text-sm text-ink-soft">
                  {preview.ideasIntro || "One holds your giftee's name."}
                </p>
                <p className="mt-3 flex items-start gap-2 rounded-lg border-2 [border-style:var(--stitch)] border-ink/20 bg-well/50 px-3 py-2 text-left text-sm font-semibold">
                  <Bullet color="var(--color-berry)" className="h-5 w-5 shrink-0" />
                  {preview.ideas[0] ?? "A gift idea"}
                </p>
                <div className="mt-3 flex justify-center gap-2">
                  <span className="rounded-lg bg-berry px-3 py-1 text-sm font-bold text-on-accent">
                    Join
                  </span>
                  <span className="rounded-lg bg-pine px-3 py-1 text-sm font-bold text-on-accent">
                    Skip
                  </span>
                </div>
              </PaperCard>
            </div>
          </LookContext.Provider>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-berry/10 px-4 py-2 font-bold text-berry">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" className="btn-ghost" disabled={busy} onClick={onCancel}>
          <XIcon />
          Cancel
        </button>
        <button
          type="submit"
          className="btn-primary"
          disabled={busy || !validColors || ideaList.length < 3}
        >
          <CheckIcon />
          {busy ? "Saving…" : initial ? "Save theme" : "Add theme"}
        </button>
      </div>
    </form>
  );
}
