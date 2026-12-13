import { base64url, base64urlDecode, encoder, hmacKey, timingSafeEqualStrings } from "./crypto";

/**
 * Admin passwords: PBKDF2-SHA256 with a random per-admin salt, over the password first keyed with
 * the server secret (so a stolen database alone isn't enough to start guessing). The iteration
 * count is kept modest to stay inside the Workers free plan's CPU time per request; repeated wrong
 * guesses are also locked out per IP (lib/rateLimit.ts).
 */
const ITERATIONS = 20_000;

async function derive(secret: string, password: string, salt: Uint8Array<ArrayBuffer>) {
  const peppered = new Uint8Array(
    await crypto.subtle.sign(
      "HMAC",
      await hmacKey(secret),
      encoder.encode(`admin-password:${password}`),
    ),
  );
  const key = await crypto.subtle.importKey("raw", peppered, "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS },
    key,
    256,
  );
  return base64url(new Uint8Array(bits));
}

export async function hashPassword(secret: string, password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { passwordHash: await derive(secret, password, salt), passwordSalt: base64url(salt) };
}

export async function verifyPassword(
  secret: string,
  password: string,
  stored: { passwordHash: string; passwordSalt: string },
) {
  const hash = await derive(secret, password, base64urlDecode(stored.passwordSalt));
  return timingSafeEqualStrings(hash, stored.passwordHash);
}

/** Does the same work as a real check, so a wrong username takes as long as a wrong password. */
export async function wasteTime(secret: string, password: string) {
  await derive(secret, password, new Uint8Array(16));
}
