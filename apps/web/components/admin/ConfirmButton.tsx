"use client";

import { useState } from "react";

/** A button that asks "Sure?" inline before running a destructive or important action. */
export function ConfirmButton({
  children,
  confirmLabel = "Yes, do it",
  question = "Are you sure?",
  onConfirm,
  className = "btn-ghost",
  disabled,
}: {
  children: React.ReactNode;
  confirmLabel?: string;
  question?: string;
  onConfirm: () => void | Promise<void>;
  className?: string;
  disabled?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!asking) {
    return (
      <button
        type="button"
        className={className}
        disabled={disabled}
        onClick={() => setAsking(true)}
      >
        {children}
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2 rounded-2xl bg-berry/10 px-3 py-1.5">
      <span className="text-sm font-bold text-berry">{question}</span>
      <button
        type="button"
        className="btn-primary min-h-9 px-4 py-1 text-sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await onConfirm();
          } finally {
            setBusy(false);
            setAsking(false);
          }
        }}
      >
        {busy ? "Working…" : confirmLabel}
      </button>
      <button
        type="button"
        className="text-sm font-bold underline"
        onClick={() => setAsking(false)}
      >
        Cancel
      </button>
    </span>
  );
}
