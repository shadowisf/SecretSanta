"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import type { Look, LookFont } from "@santa/shared";

/*
 * Looks (themes) come from the database: six base colors plus fonts, the gift object and its
 * patterns. Applying one sets CSS variables on <html>, overriding the built-in values from
 * globals.css (@theme), so every page restyles at once.
 */

const FONT_STACKS: Record<LookFont, string> = {
  nunito: 'var(--font-nunito), "Nunito", ui-rounded, system-ui, sans-serif',
  caveat: 'var(--font-caveat), "Caveat", "Comic Sans MS", cursive',
  mountains: 'var(--font-mountains), "Mountains of Christmas", cursive',
  lora: 'var(--font-lora), "Lora", Georgia, serif',
  dancing: 'var(--font-dancing), "Dancing Script", cursive',
  quicksand: 'var(--font-quicksand), "Quicksand", system-ui, sans-serif',
  kalam: 'var(--font-kalam), "Kalam", cursive',
  sniglet: 'var(--font-sniglet), "Sniglet", cursive',
  baloo: 'var(--font-baloo), "Baloo 2", system-ui, sans-serif',
  fredoka: 'var(--font-fredoka), "Fredoka", system-ui, sans-serif',
  comfortaa: 'var(--font-comfortaa), "Comfortaa", system-ui, sans-serif',
  playfair: 'var(--font-playfair), "Playfair Display", Georgia, serif',
};

/** The CSS font stack for one of the look fonts (also used to show each font in the editor). */
export const fontStack = (font: LookFont) => FONT_STACKS[font];

type Rgb = [number, number, number];
const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const toHex = (rgb: Rgb) =>
  `#${rgb
    .map((v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
/** Blend `a` toward `b` by `t` (0–1). */
const mix = (a: string, b: string, t: number) => {
  const [x, y] = [toRgb(a), toRgb(b)];
  return toHex(x.map((v, i) => v + (y[i]! - v) * t) as Rgb);
};
/** Relative luminance (0 = black, 1 = white). */
const luminance = (hex: string) => {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const isDarkColor = (hex: string) => luminance(hex) < 0.18;
/** White or near-black, whichever reads better on `bg`. */
const textOn = (bg: string) => (luminance(bg) > 0.42 ? "#1d1813" : "#ffffff");

/** Every CSS variable a look sets, derived from its six base colors and fonts. */
export function lookVariables(look: Look): Record<string, string> {
  const { page, card, primary, secondary, highlight, text } = look.colors;
  const dark = isDarkColor(page);
  return {
    "--color-kraft": page,
    "--color-kraft-dark": mix(page, dark ? "#000000" : "#5a4632", dark ? 0.3 : 0.12),
    "--color-cream": card,
    "--color-berry": primary,
    "--color-berry-dark": mix(primary, "#000000", 0.18),
    "--color-pine": secondary,
    "--color-pine-dark": mix(secondary, "#000000", 0.18),
    "--color-mustard": highlight,
    "--color-ink": text,
    // Softer text; kept a little stronger on dark pages, where it fades faster.
    "--color-ink-soft": mix(text, card, dark ? 0.32 : 0.4),
    "--color-on-accent": textOn(primary),
    // Panels inside cards (pills, tiles): a shade lighter than a dark or tinted card; on a
    // white or near-white card there's no lighter to go, so a faint tint of the text instead.
    "--color-well": isDarkColor(card)
      ? mix(card, "#ffffff", 0.08)
      : Math.min(...toRgb(card)) >= 240
        ? mix(card, text, 0.1)
        : mix(card, "#ffffff", 0.7),
    "--color-on-highlight": textOn(highlight),
    "--page-glow": dark ? "rgb(255 255 255 / 0.05)" : "rgb(255 255 255 / 0.4)",
    // Wrapping papers in the card and page colors would vanish against a dark page, so dark
    // looks use lighter versions of them for gifts.
    "--color-paper-light": dark ? mix(card, text, 0.32) : card,
    "--color-paper-mid": dark
      ? mix(page, text, 0.2)
      : mix(page, dark ? "#000000" : "#5a4632", 0.12),
    "--ground-shadow": dark ? "rgb(0 0 0 / 0.6)" : "rgb(59 47 42 / 0.25)",
    "--shadow-tint": dark ? "0 0 0" : "59 47 42",
    "--font-hand": FONT_STACKS[look.headingFont],
    "--font-body": FONT_STACKS[look.bodyFont],
    // Decorative touches, each switched on or off by the look (see LOOK_TOUCHES).
    "--tilt": look.touches.tilt ? "1" : "0",
    "--tape": look.touches.tape ? "block" : "none",
    "--stitch": look.touches.dashed ? "dashed" : "solid",
    "--card-stitch": look.touches.seam ? "dashed" : "none",
    "color-scheme": dark ? "dark" : "light",
  };
}

/** The same, as a React style, for styling just one box in a look (theme previews). */
export function lookStyle(look: Look): React.CSSProperties {
  const { "color-scheme": colorScheme, ...vars } = lookVariables(look);
  return { ...vars, colorScheme } as React.CSSProperties;
}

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

/**
 * The last look this browser showed, for pages that appear before the round is known (the
 * loading screen, a broken link, the homepage), so their gift matches the theme instead of the
 * default parcel. Null on the server and in a browser that hasn't seen one yet.
 */
export function useRememberedLook(): Look | null {
  const raw = useSyncExternalStore(noSubscribe, readRemembered, () => null);
  return useMemo(() => {
    if (!raw) return null;
    try {
      const look = JSON.parse(raw) as Look;
      return look && typeof look === "object" && look.colors && look.touches ? look : null;
    } catch {
      return null;
    }
  }, [raw]);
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
