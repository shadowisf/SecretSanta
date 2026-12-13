import type { Look } from "@santa/shared";
import { LOOK_RESTORE_SCRIPT } from "@/lib/lookBoot";
import { lookVariables } from "@/lib/lookVars";
import { InitialLook } from "./InitialLook";

/**
 * Draws a page in its group's current theme from the very first paint: the theme's colors go into
 * a stylesheet in the HTML (later live changes override them from the browser), and the theme is
 * handed to the page for its gifts and wording. If the theme couldn't be fetched, it falls back to
 * the one this browser saw last.
 */
export function ThemedPage({ look, children }: { look: Look | null; children: React.ReactNode }) {
  const css = look
    ? `:root{${Object.entries(lookVariables(look))
        .map(([name, value]) => `${name}:${value}`)
        .join(";")}}`
    : null;
  return (
    <>
      {css ? (
        <style id="ssr-look" dangerouslySetInnerHTML={{ __html: css }} />
      ) : (
        <script dangerouslySetInnerHTML={{ __html: LOOK_RESTORE_SCRIPT }} />
      )}
      <InitialLook look={look}>{children}</InitialLook>
    </>
  );
}
