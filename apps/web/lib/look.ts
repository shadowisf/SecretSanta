"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import type { Look } from "@santa/shared";

// The colors and fonts a look sets live in lookVars.ts, so the server can use them too.
import { lookVariables } from "./lookVars";
export { fontStack, isDarkColor, lookStyle, lookVariables } from "./lookVars";

const STORAGE_KEY = "santa-look-vars";
/** The whole last look (gift, card, wording…), for pages that show before the round is known. */
const LOOK_KEY = "santa-look";

/** Applies a look to the whole page (null = the built-in colors from globals.css). */
export function applyLook(look: Look | null | undefined) {
  const root = document.documentElement;
  const vars = look ? lookVariables(look) : {};
  // Clear whatever an earlier look (or the boot script) set, then set this one's.
  for (const name of [...root.style]) {
    if (name.startsWith("--")) root.style.removeProperty(name);
  }
  root.style.removeProperty("color-scheme");
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
  // Remembered so the next page load paints in this look straight away (see lib/lookBoot.ts).
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(vars));
    if (look) localStorage.setItem(LOOK_KEY, JSON.stringify(look));
  } catch {
    // Storage blocked (e.g. private mode): the page still works, it may just flash on reload.
  }
}

const readRemembered = () => {
  try {
    return localStorage.getItem(LOOK_KEY);
  } catch {
    return null;
  }
};
const noSubscribe = () => () => {};

/** The theme the server rendered this page in (see components/InitialLook), if it knew it. */
export const InitialLookContext = createContext<Look | null>(null);

/**
 * The theme for pages that appear before the round is known (the loading screen, a broken link,
 * the homepage), so their gift and words match it instead of the default parcel. That's the theme
 * the server rendered the page in, which is always current; failing that, the last look this
 * browser showed.
 */
export function useRememberedLook(): Look | null {
  const initial = useContext(InitialLookContext);
  const raw = useSyncExternalStore(noSubscribe, readRemembered, () => null);
  const remembered = useMemo(() => {
    if (!raw) return null;
    try {
      const look = JSON.parse(raw) as Look;
      return look && typeof look === "object" && look.colors && look.touches ? look : null;
    } catch {
      return null;
    }
  }, [raw]);
  return initial ?? remembered;
}

/** Keeps the page in `look` while the calling component is on screen. */
export function useLook(look: Look | null | undefined) {
  useEffect(() => {
    applyLook(look);
  }, [look]);
}

/** The look the participant page is showing, for its gift object and wrapping patterns. */
export const LookContext = createContext<Look | null>(null);
export const useCurrentLook = () => useContext(LookContext);

/** How often open pages re-check their round's look, so changes in the Theme tab show up live. */
const LOOK_POLL_MS = 15_000;

/**
 * Calls `check` every 15 seconds, and straight away whenever the tab becomes visible again, so a
 * look changed in the admin Theme tab reaches pages that are already open.
 */
export function useLookPolling(check: () => void) {
  useEffect(() => {
    const timer = setInterval(check, LOOK_POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [check]);
}
