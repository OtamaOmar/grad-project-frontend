import { describe, expect, it } from "vitest";
import { defaultCutoffId } from "./forecastData";

describe("defaultCutoffId", () => {
  it("takes the newest finalised term, not a term that still has blank grades", () => {
    const cutoffs = [
      { id: 3, is_finalised: false },
      { id: 2, is_finalised: true },
      { id: 1, is_finalised: true },
    ];
    expect(defaultCutoffId(cutoffs)).toBe(2);
  });

  it("falls back to the newest earlier term when none is finalised", () => {
    expect(defaultCutoffId([{ id: 5 }, { id: 4 }])).toBe(5);
  });

  it("is undefined with no earlier term", () => {
    expect(defaultCutoffId([])).toBeUndefined();
  });
});
