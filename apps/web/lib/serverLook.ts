import { env } from "cloudflare:workers";
import type { Look } from "@santa/shared";

/**
 * The theme a page should be drawn in, asked from the API over the Service Binding while the page
 * renders on the server. Each group has its own, so the page says whose: a participant's link
 * (`token`), or the signed-in admin's cookies (plus the Super Admin's group filter). Null if it
 * can't be worked out; the page then falls back to the theme this browser saw last.
 */
export async function getCurrentLook(who: {
  token?: string;
  cookie?: string;
  group?: string;
}): Promise<Look | null> {
  try {
    const params = new URLSearchParams();
    if (who.token) params.set("token", who.token);
    if (who.group) params.set("group", who.group);
    const res = await env.API.fetch(
      new Request(`https://santa-api.internal/santa/look?${params}`, {
        headers: who.cookie ? { cookie: who.cookie } : {},
      }),
    );
    if (!res.ok) return null;
    const { look } = (await res.json()) as { look?: Look };
    return look && look.colors && look.touches ? look : null;
  } catch {
    return null;
  }
}
