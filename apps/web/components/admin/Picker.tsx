"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * A dropdown like <select>, but it reports the option being hovered or arrowed to through
 * `onPreview` (null when nothing is), so a live preview can show it before it's chosen. Native
 * selects can't do that: their menu is drawn by the operating system.
 */
export function Picker<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  onPreview,
  optionStyle,
}: {
  id: string;
  label: string;
  value: T;
  options: readonly { key: T; name: string }[];
  onChange: (value: T) => void;
  onPreview?: (value: T | null) => void;
  /** Extra styling per option, e.g. showing each font in itself. */
  optionStyle?: (key: T) => React.CSSProperties;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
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

  // Clicking anywhere else closes it (and drops the preview).
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  });

  return (
    <div ref={root} className="relative">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        className="field flex items-center justify-between gap-2 text-left"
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
          }
        }}
      >
        <span className="truncate">{current?.name ?? "Choose…"}</span>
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
      {open && (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-xl border-2 border-ink/15 bg-cream p-1 shadow-[0_12px_28px_-10px_rgb(var(--shadow-tint)/0.5)]"
          onMouseLeave={() => onPreview?.(null)}
        >
          {options.map((o, i) => (
            <li
              key={o.key}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={o.key === value}
              className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 ${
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
                <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-pine" aria-hidden="true">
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
        </ul>
      )}
    </div>
  );
}
