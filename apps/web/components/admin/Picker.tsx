"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * The app's dropdown, used in place of every <select> so they all look like the rest of the app
 * (a native select's menu is drawn by the operating system). It can also report the option being
 * hovered or arrowed to through `onPreview` (null when nothing is), so a live preview can show it
 * before it's chosen. `compact` makes a small one for filter rows, labelled for screen readers only.
 */
export function Picker<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  onPreview,
  optionStyle,
  compact = false,
  placeholder = "Choose…",
  required = false,
}: {
  id: string;
  /** Shown above it, or (when compact) read out by screen readers only. */
  label: string;
  value: T;
  options: readonly { key: T; name: string }[];
  onChange: (value: T) => void;
  onPreview?: (value: T | null) => void;
  /** Extra styling per option, e.g. showing each font in itself. */
  optionStyle?: (key: T) => React.CSSProperties;
  /** A small one for filter rows: as wide as its text, no label shown. */
  compact?: boolean;
  /** Shown while nothing is chosen. */
  placeholder?: string;
  /** Saving the form is blocked until something is chosen, like a required <select>. */
  required?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  // Where the open list goes: drawn over everything (so a modal's scrolling area can't cut it off),
  // inside the open <dialog> if there is one (dialogs sit above the rest of the page).
  const [layer, setLayer] = useState<Element | null>(null);
  const [place, setPlace] = useState<React.CSSProperties>({});
  const listId = useId();
  const current = options.find((o) => o.key === value);

  function show(index: number) {
    setActive(index);
    onPreview?.(options[index]!.key);
    list.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }
  function openList() {
    setOpen(true);
    show(
      Math.max(
        0,
        options.findIndex((o) => o.key === value),
      ),
    );
  }
  function close() {
    setOpen(false);
    onPreview?.(null);
  }
  function choose(index: number) {
    onChange(options[index]!.key);
    close();
  }

  // Clicking anywhere else closes it (and drops the preview). Clicks in the list, including its
  // scrollbar, don't.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!root.current?.contains(target) && !list.current?.contains(target)) close();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  });

  // While open, keep the list stuck to its button every frame: if the page or modal scrolls, or a
  // preview next to it changes size, the list moves with the button instead of drifting off. It
  // opens upward when there isn't room below, and never runs off the screen.
  useLayoutEffect(() => {
    if (!open) return;
    setLayer(button.current?.closest("dialog") ?? document.body);
    let frame = 0;
    const follow = () => {
      const rect = button.current?.getBoundingClientRect();
      if (rect) {
        const gap = 6;
        const below = window.innerHeight - rect.bottom - gap * 2;
        const above = rect.top - gap * 2;
        const up = below < 220 && above > below;
        // A compact one's list can be wider than its button; keep it on screen either way.
        const width = Math.min(
          Math.max(rect.width, list.current?.scrollWidth ?? 0),
          window.innerWidth - gap * 2,
        );
        const left = Math.max(gap, Math.min(rect.left, window.innerWidth - width - gap));
        setPlace((old) => {
          const next: React.CSSProperties = {
            position: "fixed",
            left,
            minWidth: rect.width,
            maxWidth: window.innerWidth - gap * 2,
            ...(compact ? {} : { width: rect.width }),
            maxHeight: Math.max(120, Math.min(288, up ? above : below)),
            ...(up
              ? { bottom: window.innerHeight - rect.top + gap, top: "auto" }
              : { top: rect.bottom + gap, bottom: "auto" }),
          };
          return JSON.stringify(next) === JSON.stringify(old) ? old : next;
        });
      }
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [open, compact]);

  /** Typing a letter jumps to the next option starting with it, like a native select. */
  function typeAhead(key: string) {
    const letter = key.toLowerCase();
    const from = open ? active : options.findIndex((o) => o.key === value);
    for (let step = 1; step <= options.length; step++) {
      const i = (from + step + options.length) % options.length;
      if (options[i]!.name.toLowerCase().startsWith(letter)) {
        if (open) show(i);
        else onChange(options[i]!.key);
        return;
      }
    }
  }

  return (
    <div ref={root} className="relative">
      {!compact && (
        <label htmlFor={id} className="label">
          {label}
        </label>
      )}
      {required && (
        // Lets the browser's form check stop a save while nothing is chosen, pointing at the
        // dropdown, like a required <select> does.
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={current ? value : ""}
          onChange={() => {}}
          onFocus={() => button.current?.focus()}
          className="pointer-events-none absolute bottom-0 left-4 h-px w-px opacity-0"
        />
      )}
      <button
        ref={button}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-label={compact ? label : undefined}
        aria-required={required || undefined}
        className={`field flex items-center justify-between gap-2 text-left ${compact ? "w-auto whitespace-nowrap" : ""}`}
        style={current && optionStyle ? optionStyle(current.key) : undefined}
        onClick={() => (open ? close() : openList())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) return openList();
            const step = e.key === "ArrowDown" ? 1 : -1;
            show((active + step + options.length) % options.length);
          } else if ((e.key === "Enter" || e.key === " ") && open) {
            e.preventDefault();
            choose(active);
          } else if (e.key === "Escape" && open) {
            // Close just the list, not the whole modal around it.
            e.preventDefault();
            e.stopPropagation();
            close();
          } else if (e.key === "Tab" && open) {
            close();
          } else if ((e.key === "Home" || e.key === "End") && open) {
            e.preventDefault();
            show(e.key === "Home" ? 0 : options.length - 1);
          } else if (e.key.length === 1 && e.key !== " " && !e.metaKey && !e.ctrlKey && !e.altKey) {
            typeAhead(e.key);
          }
        }}
      >
        <span className={`truncate ${current ? "" : "text-ink-soft"}`}>
          {current?.name ?? placeholder}
        </span>
        <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true">
          <path
            d="M5 8l5 5 5-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </button>
      {open &&
        layer &&
        createPortal(
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-label={label}
            className="z-[80] overflow-auto overscroll-contain rounded-xl border-2 border-ink/15 bg-cream p-1 shadow-[0_12px_28px_-10px_rgb(var(--shadow-tint)/0.5)]"
            style={place}
            onMouseLeave={() => onPreview?.(null)}
          >
            {options.map((o, i) => (
              <li
                key={o.key}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={o.key === value}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 ${compact ? "whitespace-nowrap" : ""} ${
                  i === active ? "bg-pine/15" : ""
                } ${o.key === value ? "font-bold" : ""}`}
                style={optionStyle?.(o.key)}
                onMouseEnter={() => show(i)}
                // mousedown, so the button doesn't lose focus first
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(i);
                }}
              >
                {o.name}
                {o.key === value && (
                  <svg
                    viewBox="0 0 20 20"
                    className="h-4 w-4 shrink-0 text-pine"
                    aria-hidden="true"
                  >
                    <path
                      d="M4 10l4 4 8-8"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </li>
            ))}
          </ul>,
          layer,
        )}
    </div>
  );
}
