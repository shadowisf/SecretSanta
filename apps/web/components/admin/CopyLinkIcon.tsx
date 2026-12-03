"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "../Icons";
import { useToast } from "./Toast";

/** A small copy icon that copies someone's personal link, e.g. to nudge them from the round view. */
export function CopyLinkIcon({ name, token }: { name: string; token: string }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Copy ${name}'s link`}
      title={`Copy ${name}'s link`}
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-soft hover:bg-ink/5 hover:text-ink"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(`${window.location.origin}/s/${token}`);
          setCopied(true);
          toast(`Copied ${name}'s link.`);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          toast("Couldn't copy automatically. Use Copy link on the People tab instead.");
        }
      }}
    >
      {copied ? <CheckIcon className="h-4 w-4 text-pine" /> : <CopyIcon className="h-4 w-4" />}
    </button>
  );
}
