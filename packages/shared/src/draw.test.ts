import { describe, expect, it } from "vitest";
import { DrawError, drawPairs, secureRandomInt, shuffle, type Pair, type RandomInt } from "./draw";

const people = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

/** Deterministic random source (mulberry32) so failures are reproducible. */
function seeded(seed: number): RandomInt {
  let a = seed;
  return (max) => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * max);
  };
}

function expectValidDraw(ids: string[], pairs: Pair[]) {
  expect(pairs).toHaveLength(ids.length);
  expect(new Set(pairs.map((p) => p.giverId))).toEqual(new Set(ids));
  expect(new Set(pairs.map((p) => p.receiverId))).toEqual(new Set(ids));
  for (const p of pairs) expect(p.giverId).not.toBe(p.receiverId);

  const giving = new Map(pairs.map((p) => [p.giverId, p.receiverId]));
  for (const p of pairs) expect(giving.get(p.receiverId)).not.toBe(p.giverId); // no swaps

  // One big loop: following giver→receiver from anyone visits everyone before returning.
  let current = ids[0]!;
  const seen = new Set<string>();
  do {
    seen.add(current);
    current = giving.get(current)!;
  } while (current !== ids[0]);
  expect(seen.size).toBe(ids.length);
}

describe("secureRandomInt", () => {
  it("stays in range", () => {
    for (let i = 0; i < 1000; i++) {
      const n = secureRandomInt(7);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(7);
    }
  });

  it("rejects bad ranges", () => {
    expect(() => secureRandomInt(0)).toThrow(RangeError);
    expect(() => secureRandomInt(1.5)).toThrow(RangeError);
  });
});

describe("shuffle", () => {
  it("keeps every item and does not mutate the input", () => {
    const input = people(10);
    const copy = [...input];
    const out = shuffle(input);
    expect(input).toEqual(copy);
    expect([...out].sort()).toEqual([...input].sort());
  });
});

describe("drawPairs", () => {
  it("everyone gives once and receives once, with no self-pairs or swaps", () => {
    for (const n of [3, 4, 5, 8, 25]) {
      for (let seed = 1; seed <= 50; seed++) {
        const ids = people(n);
        const { pairs, repeats } = drawPairs(ids, [], { randomInt: seeded(seed) });
        expectValidDraw(ids, pairs);
        expect(repeats).toBe(0);
      }
    }
  });

  it("works with the real crypto random source", () => {
    const ids = people(12);
    expectValidDraw(ids, drawPairs(ids).pairs);
  });

  it("handles the 3-person edge case by avoiding last round's loop", () => {
    const ids = people(3);
    const previous: Pair[] = [
      { giverId: "p1", receiverId: "p2" },
      { giverId: "p2", receiverId: "p3" },
      { giverId: "p3", receiverId: "p1" },
    ];
    for (let seed = 1; seed <= 50; seed++) {
      const { pairs, repeats } = drawPairs(ids, previous, { randomInt: seeded(seed) });
      expectValidDraw(ids, pairs);
      expect(repeats).toBe(0);
      // The only other 3-person loop is the reverse direction.
      const giving = new Map(pairs.map((p) => [p.giverId, p.receiverId]));
      expect(giving.get("p1")).toBe("p3");
    }
  });

  it("avoids repeating any pair from last round when possible", () => {
    const ids = people(6);
    for (let seed = 1; seed <= 50; seed++) {
      const previous = drawPairs(ids, [], { randomInt: seeded(seed) }).pairs;
      const { pairs, repeats } = drawPairs(ids, previous, { randomInt: seeded(seed + 1000) });
      expectValidDraw(ids, pairs);
      expect(repeats).toBe(0);
      const prevKeys = new Set(previous.map((p) => `${p.giverId}>${p.receiverId}`));
      for (const p of pairs) expect(prevKeys.has(`${p.giverId}>${p.receiverId}`)).toBe(false);
    }
  });

  it("keeps the draw with the fewest repeats when a clean one is impossible", () => {
    const ids = people(3);
    // Both possible 3-person loops were used before, so every draw repeats exactly 3 pairs.
    const previous: Pair[] = [
      { giverId: "p1", receiverId: "p2" },
      { giverId: "p2", receiverId: "p3" },
      { giverId: "p3", receiverId: "p1" },
      { giverId: "p1", receiverId: "p3" },
      { giverId: "p3", receiverId: "p2" },
      { giverId: "p2", receiverId: "p1" },
    ];
    const { pairs, repeats } = drawPairs(ids, previous, { attempts: 10 });
    expectValidDraw(ids, pairs);
    expect(repeats).toBe(3);
  });

  it("ignores previous pairs involving people who left", () => {
    const ids = people(4);
    const previous: Pair[] = [{ giverId: "gone", receiverId: "p1" }];
    const { pairs, repeats } = drawPairs(ids, previous);
    expectValidDraw(ids, pairs);
    expect(repeats).toBe(0);
  });

  it("refuses fewer than 3 people", () => {
    expect(() => drawPairs(people(2))).toThrow(DrawError);
    expect(() => drawPairs([])).toThrow(DrawError);
  });

  it("refuses duplicate ids", () => {
    expect(() => drawPairs(["a", "b", "b"])).toThrow(DrawError);
  });
});
