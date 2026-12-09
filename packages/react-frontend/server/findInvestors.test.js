import { describe, expect, it } from "vitest";
import { normalizeInvestors } from "./findInvestors";

describe("investor response handling", () => {
  it("accepts valid sourced investors when optional summary fields are missing", () => {
    const result = normalizeInvestors(
      {
        investors: [
          {
            name: "Acme Fund",
            focus: "Tools",
            sourceUrl: "https://example.com",
          },
        ],
      },
      { idea: { title: "Tool sharing" } },
    );
    expect(result.niche).toBe("Tool sharing");
    expect(result.investors).toHaveLength(1);
    expect(result.investors[0].sourceUrl).toBe("https://example.com/");
  });
  it("does not turn a malformed response into a fabricated list", () => {
    expect(() => normalizeInvestors({ message: "not enough detail" })).toThrow(
      /Add more detail/,
    );
  });
  it("filters out unsourced investors from live results", () => {
    expect(
      normalizeInvestors({ investors: [{ name: "Fund", focus: "Tools" }] })
        .investors,
    ).toEqual([]);
  });
});
