"use client";

import { useState } from "react";
import { CheckIcon, XIcon } from "../Icons";
import { Modal } from "./Modal";

/** A button that asks for confirmation in a modal before running a destructive or important action. */
export function ConfirmButton({
  children,
  confirmLabel = "Yes, do it",
  question = "Are you sure?",
  detail,
  onConfirm,
  confirmIcon = <CheckIcon />,
  className = "btn-ghost",
  ariaLabel,
  disabled,
}: {
  children: React.ReactNode;
  confirmLabel?: string;
  /** The modal's title, e.g. "Delete Ana?". */
  question?: string;
  /** Optional explanation under the title, e.g. what happens and whether it can be undone. */
  detail?: React.ReactNode;
  onConfirm: () => void | Promise<void>;
  /** Icon on the modal's confirm button (a check by default). */
  confirmIcon?: React.ReactNode;
  className?: string;
  /** Accessible name, needed when the button shows only an icon. */
  ariaLabel?: string;
  disabled?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={ariaLabel}
        title={ariaLabel}
        disabled={disabled}
        onClick={() => setAsking(true)}
      >
        {children}
      </button>
      <Modal open={asking} title={question} onClose={() => !busy && setAsking(false)}>
        {detail && <p className="text-lg">{detail}</p>}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            className="btn-ghost"
            disabled={busy}
            onClick={() => setAsking(false)}
          >
            <XIcon />
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={busy}
            autoFocus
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
            {confirmIcon}
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </Modal>
    </>
  );
}
