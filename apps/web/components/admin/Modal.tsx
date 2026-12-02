"use client";

import { useEffect, useRef } from "react";
import { XIcon } from "../Icons";

/**
 * A paper-card modal built on the native <dialog>, which gives us focus trapping, Escape to close
 * and the right screen-reader semantics for free.
 */
export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      // Clicking the dimmed backdrop (the dialog element itself, outside the card) closes it.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-transparent p-0 backdrop:bg-ink/50"
    >
      <div className="paper-card px-6 pt-8 pb-6 sm:px-8">
        <div className="relative flex items-start justify-between gap-4">
          <h2 className="font-hand text-4xl leading-none font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mt-1 -mr-2 flex min-h-9 min-w-9 items-center justify-center rounded-lg text-ink-soft hover:bg-ink/5 hover:text-ink"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>
        <div className="relative mt-5">{open && children}</div>
      </div>
    </dialog>
  );
}
