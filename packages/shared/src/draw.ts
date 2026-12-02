import { DRAW_ATTEMPTS, MIN_PARTICIPANTS } from "./constants";

/** Returns a uniformly random integer in [0, maxExclusive). */
export type RandomInt = (maxExclusive: number) => number;

export interface Pair {
  giverId: string;
  receiverId: string;
}

export interface DrawResult {
  pairs: Pair[];
  /** How many pairs repeat a giver→receiver pair from the previous round. */
  repeats: number;
}

export class DrawError extends Error {}

const UINT32_RANGE = 2 ** 32;

/** Cryptographically secure random integer, using rejection sampling to avoid modulo bias. */
export const secureRandomInt: RandomInt = (maxExclusive) => {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0 || maxExclusive > UINT32_RANGE) {
    throw new RangeError(`maxExclusive must be an integer in 1..2^32, got ${maxExclusive}`);
  }
  const limit = UINT32_RANGE - (UINT32_RANGE % maxExclusive);
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    const value = buf[0]!;
    if (value < limit) return value % maxExclusive;
  }
};

/** Fisher–Yates shuffle into a new array. */
export function shuffle<T>(items: readonly T[], randomInt: RandomInt = secureRandomInt): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

const pairKey = (giverId: string, receiverId: string) => `${giverId}\u0000${receiverId}`;

/**
 * Draws a Secret Santa round as one big loop: shuffle everyone, then each person gives to the
 * next and the last gives to the first. That guarantees nobody draws themselves and no two
 * people simply swap.
 *
 * Tries up to `attempts` shuffles and keeps the first with no giver→receiver pair repeated from
 * `previousPairs`; if none is found, keeps the one with the fewest repeats.
 */
export function drawPairs(
  participantIds: readonly string[],
  previousPairs: readonly Pair[] = [],
  {
    attempts = DRAW_ATTEMPTS,
    randomInt = secureRandomInt,
  }: { attempts?: number; randomInt?: RandomInt } = {},
): DrawResult {
  if (new Set(participantIds).size !== participantIds.length) {
    throw new DrawError("Participant list contains duplicates");
  }
  if (participantIds.length < MIN_PARTICIPANTS) {
    throw new DrawError(`A draw needs at least ${MIN_PARTICIPANTS} active people`);
  }

  const previous = new Set(previousPairs.map((p) => pairKey(p.giverId, p.receiverId)));
  let best: DrawResult | undefined;

  for (let attempt = 0; attempt < Math.max(1, attempts); attempt++) {
    const order = shuffle(participantIds, randomInt);
    const pairs = order.map((giverId, i) => ({
      giverId,
      receiverId: order[(i + 1) % order.length]!,
    }));
    const repeats = pairs.filter((p) => previous.has(pairKey(p.giverId, p.receiverId))).length;
    if (!best || repeats < best.repeats) best = { pairs, repeats };
    if (repeats === 0) break;
  }

  return best!;
}
