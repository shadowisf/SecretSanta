"use client";

import type { Look } from "@santa/shared";
import { LookContext, useRememberedLook } from "@/lib/look";

/**
 * Shows its contents in the last theme this browser saw (gift, card, wording), for pages that
 * appear before the round is known. Its colors are already applied by the boot script in <head>.
 */
export function RememberedLook({
  children,
  look,
}: {
  children: React.ReactNode;
  /** A known look to use instead (e.g. the round's), when there is one. */
  look?: Look | null;
}) {
  const remembered = useRememberedLook();
  return <LookContext.Provider value={look ?? remembered}>{children}</LookContext.Provider>;
}
