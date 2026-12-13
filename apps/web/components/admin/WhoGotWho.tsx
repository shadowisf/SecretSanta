"use client";

import { useState } from "react";
import type { AdminAssignment } from "@santa/shared";
import { EyeIcon, EyeOffIcon } from "../Icons";

const Dot = ({ color }: { color: string | null }) => (
  <span
    className="inline-block h-3 w-3 shrink-0 rounded-full"
    style={{ backgroundColor: color ?? "var(--color-ink-soft)" }}
    aria-hidden="true"
  />
);

/** Who got who, blurred until clicked so it's safe on a shared screen. */
export function WhoGotWho({ assignments }: { assignments: AdminAssignment[] }) {
  const [shown, setShown] = useState(false);

  return (
    <div className="relative overflow-hidden rounded-xl border-2 [border-style:var(--stitch)] border-ink/20">
      <table
        className={`w-full text-left transition duration-300 ${shown ? "" : "pointer-events-none blur-md select-none"}`}
        aria-hidden={!shown}
      >
        <thead className="bg-ink/5 text-sm text-ink-soft">
          <tr>
            <th className="px-4 py-2 font-bold">Giver</th>
            <th className="px-2 py-2" aria-label="gives to" />
            <th className="px-4 py-2 font-bold">Receiver</th>
          </tr>
        </thead>
        <tbody>
          {assignments.map((a) => (
            <tr key={a.giver.id} className="border-t border-ink/10">
              <td className="px-4 py-2">
                <span className="flex items-center gap-2 font-semibold">
                  <Dot color={a.giver.color} />
                  {a.giver.name}
                </span>
              </td>
              <td className="px-2 py-2 text-ink-soft" aria-hidden="true">
                →
              </td>
              <td className="px-4 py-2">
                <span className="flex items-center gap-2 font-semibold">
                  <Dot color={a.receiver?.color ?? null} />
                  {a.receiver?.name ?? "Hidden"}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {shown ? (
        <button
          type="button"
          className="absolute top-2 right-2 flex items-center gap-1.5 rounded-lg bg-cream px-3 py-1 text-sm font-bold shadow"
          onClick={() => setShown(false)}
        >
          <EyeOffIcon />
          Hide
        </button>
      ) : (
        <button
          type="button"
          className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-cream/30 font-bold"
          onClick={() => setShown(true)}
        >
          <EyeIcon className="h-6 w-6" />
          Click to reveal who got who
        </button>
      )}
    </div>
  );
}
