import type { Context, MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { AppEnv } from "../env";
import { base64url, base64urlDecode, encoder, hmacKey } from "./crypto";
import { fail } from "./http";

export const SESSION_COOKIE = "santa_admin";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

function sessionSecret(c: Context<AppEnv>): string {
  const secret = c.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    console.error("SESSION_SECRET is missing or shorter than 32 characters");
    fail(500, "The server isn't configured yet (SESSION_SECRET is missing or under 32 characters)");
  }
  return secret;
}

const payloadFor = (expires: number) => encoder.encode(`admin.v1.${expires}`);

/** Cookie value is `<expiry unix seconds>.<HMAC-SHA256 signature>`. */
export async function signSession(secret: string, nowMs: number): Promise<string> {
  const expires = Math.floor(nowMs / 1000) + SESSION_TTL_SECONDS;
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret), payloadFor(expires));
  return `${expires}.${base64url(new Uint8Array(sig))}`;
}

export async function verifySession(
  secret: string,
  value: string | undefined,
  nowMs: number,
): Promise<boolean> {
  const match = value?.match(/^(\d{1,12})\.([A-Za-z0-9_-]{43})$/);
  if (!match) return false;
  const expires = Number(match[1]);
  if (expires * 1000 <= nowMs) return false;
  // crypto.subtle.verify compares in constant time.
  return crypto.subtle.verify(
    "HMAC",
    await hmacKey(secret),
    base64urlDecode(match[2]!),
    payloadFor(expires),
  );
}

export async function startSession(c: Context<AppEnv>): Promise<void> {
  setCookie(c, SESSION_COOKIE, await signSession(sessionSecret(c), Date.now()), {
    path: "/",
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function endSession(c: Context<AppEnv>): void {
  deleteCookie(c, SESSION_COOKIE, { path: "/", secure: true });
}

/** True only when `.dev.vars` sets DEV_AUTO_LOGIN=true, which the local dev server reads. */
export const devAutoLogin = (c: Context<AppEnv>) => c.env.DEV_AUTO_LOGIN === "true";

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (devAutoLogin(c)) return next();
  const ok = await verifySession(sessionSecret(c), getCookie(c, SESSION_COOKIE), Date.now());
  if (!ok) fail(401, "Please log in");
  await next();
};
