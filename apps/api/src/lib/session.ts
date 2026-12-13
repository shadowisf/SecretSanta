import type { Context, MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { eq } from "drizzle-orm";
import { admins } from "../db/schema";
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

/** Who is signed in: the Super Admin (every group) or one group's admin. */
export interface AdminIdentity {
  role: "super" | "admin";
  /** The admin's id (null for the Super Admin). */
  adminId: string | null;
  /** The admin's group (null for the Super Admin, who has them all). */
  groupId: string | null;
  name: string;
}

export const SUPER_ADMIN: AdminIdentity = {
  role: "super",
  adminId: null,
  groupId: null,
  name: "Super Admin",
};

const decoder = new TextDecoder();

/** Cookie value is `<base64url JSON: who + expiry>.<HMAC-SHA256 signature of that>`. */
export async function signSession(
  secret: string,
  nowMs: number,
  who: AdminIdentity = SUPER_ADMIN,
): Promise<string> {
  const expires = Math.floor(nowMs / 1000) + SESSION_TTL_SECONDS;
  const payload = base64url(encoder.encode(JSON.stringify({ v: 2, e: expires, ...who })));
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret), encoder.encode(payload));
  return `${payload}.${base64url(new Uint8Array(sig))}`;
}

export async function verifySession(
  secret: string,
  value: string | undefined,
  nowMs: number,
): Promise<AdminIdentity | null> {
  const match = value?.match(/^([A-Za-z0-9_-]{1,800})\.([A-Za-z0-9_-]{43})$/);
  if (!match) return null;
  // crypto.subtle.verify compares in constant time.
  const ok = await crypto.subtle.verify(
    "HMAC",
    await hmacKey(secret),
    base64urlDecode(match[2]!),
    encoder.encode(match[1]!),
  );
  if (!ok) return null;
  try {
    const data = JSON.parse(decoder.decode(base64urlDecode(match[1]!))) as AdminIdentity & {
      v: number;
      e: number;
    };
    if (data.v !== 2 || data.e * 1000 <= nowMs) return null;
    return { role: data.role, adminId: data.adminId, groupId: data.groupId, name: data.name };
  } catch {
    return null;
  }
}

export async function startSession(c: Context<AppEnv>, who: AdminIdentity): Promise<void> {
  setCookie(c, SESSION_COOKIE, await signSession(sessionSecret(c), Date.now(), who), {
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
  if (devAutoLogin(c)) {
    c.set("admin", SUPER_ADMIN);
    return next();
  }
  const who = await verifySession(sessionSecret(c), getCookie(c, SESSION_COOKIE), Date.now());
  if (!who) fail(401, "Please log in");
  if (who.role === "admin") {
    // A deleted admin's sessions stop working straight away.
    const still = await c.var.db
      .select({ groupId: admins.groupId, name: admins.name })
      .from(admins)
      .where(eq(admins.id, who.adminId ?? ""))
      .get();
    if (!still) fail(401, "Please log in");
    c.set("admin", { ...who, groupId: still.groupId, name: still.name });
  } else {
    c.set("admin", SUPER_ADMIN);
  }
  await next();
};

/** A keyed hash of an admin's password: what's stored and looked up (never the password). */
export async function adminPasswordKey(c: Context<AppEnv>, password: string): Promise<string> {
  const sig = await crypto.subtle.sign(
    "HMAC",
    await hmacKey(sessionSecret(c)),
    encoder.encode(`admin-password:${password}`),
  );
  return base64url(new Uint8Array(sig));
}
