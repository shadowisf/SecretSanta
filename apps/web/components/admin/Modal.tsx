"use client";

import { useEffect, useRef, useState } from "react";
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
  wide = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Room for bigger content, like the theme editor. */
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Keeps the content on screen while the closing animation plays. Callers often stop rendering
  // the content the moment they close (e.g. `{editing && <Form />}`), so hold on to the last
  // content we had while open and keep showing that until the dialog has animated out.
  const [showContent, setShowContent] = useState(open);
  const [lastContent, setLastContent] = useState<React.ReactNode>(children);
  if (open && lastContent !== children) setLastContent(children);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      setShowContent(true);
      dialog.removeAttribute("data-closing");
      if (!dialog.open) dialog.showModal();
      return;
    }
    if (!dialog.open) return;
    // Play the closing animation (see .modal in globals.css), then really close.
    dialog.setAttribute("data-closing", "");
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      dialog.close();
      dialog.removeAttribute("data-closing");
      setShowContent(false);
    };
    dialog.addEventListener("animationend", finish, { once: true });
    const fallback = setTimeout(finish, 300); // e.g. reduced motion: no animation runs
    return () => clearTimeout(fallback);
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      // Escape would snap the dialog shut; close through onClose instead so it animates out.
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // Clicking the dimmed backdrop (the dialog element itself, outside the card) closes it.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      // Wide modals (forms with a live preview) sit near the top instead of centered: when their
      // content changes height, everything above the change stays exactly where it is.
      // The dialog itself never scrolls (its scrollbar would sit outside the card); the card's body
      // does, inside the card.
      className={`modal w-[calc(100%-2rem)] max-h-none overflow-visible ${wide ? "mx-auto mt-[4dvh] mb-auto max-w-3xl" : "m-auto max-w-lg"} rounded-2xl bg-transparent p-0 backdrop:bg-ink/50`}
    >
      <div
        className={`paper-card flex flex-col overflow-hidden ${wide ? "max-h-[92dvh]" : "max-h-[calc(100dvh-2rem)]"}`}
      >
        {/* The title row stays put; everything under it scrolls. */}
        <div className="relative flex shrink-0 items-start justify-between gap-4 px-6 pt-8 sm:px-8">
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
        <div className="relative min-h-0 overflow-y-auto px-6 pt-5 pb-6 [scrollbar-width:thin] sm:px-8">
          {showContent && (open ? children : lastContent)}
        </div>
      </div>
    </dialog>
  );
}
