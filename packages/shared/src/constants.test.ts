import { describe, expect, it } from "vitest";
import { roundName } from "./constants";

describe("roundName", () => {
  it("prefixes the label with Secret Santa", () => {
    expect(roundName("December 2026")).toBe("Secret Santa: December 2026");
  });

  it("doesn't double the prefix", () => {
    expect(roundName("Secret Santa: December 2026")).toBe("Secret Santa: December 2026");
    expect(roundName("secret santa december")).toBe("secret santa december");
  });
});
