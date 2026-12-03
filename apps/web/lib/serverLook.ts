import { env } from "cloudflare:workers";
import type { Look } from "@santa/shared";

/**
 * The theme pages are drawn in right now (the open round's, or Default), asked from the API over
 * the Service Binding while the page is rendered on the server. Null if the API can't be reached;
 * pages then fall back to the theme this browser saw last (see lib/lookBoot.ts).
 */
export async function getCurrentLook(): Promise<Look | null> {
  try {
    const res = await env.API.fetch(new Request("https://santa-api.internal/santa/look"));
    if (!res.ok) return null;
    const { look } = (await res.json()) as { look?: Look };
    return look && look.colors && look.touches ? look : null;
  } catch {
    return null;
  }
}
