"use client";

import type { Look } from "@santa/shared";
import { InitialLookContext } from "@/lib/look";

/** Hands the theme the server rendered the page in to everything on it (see useRememberedLook). */
export function InitialLook({ look, children }: { look: Look | null; children: React.ReactNode }) {
  return <InitialLookContext.Provider value={look}>{children}</InitialLookContext.Provider>;
}
