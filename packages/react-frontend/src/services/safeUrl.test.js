import { describe, expect, it } from "vitest";
import { safeHttpUrl, safeLinkedInUrl } from "./safeUrl";

describe("external links", () => {
  it("rejects unsafe schemes and URLs containing credentials", () => {
    expect(safeHttpUrl("javascript:alert(1)")).toBe("");
    expect(safeHttpUrl("https://user:password@example.com/")).toBe("");
    expect(safeHttpUrl("https://example.com/path")).toBe(
      "https://example.com/path",
    );
  });

  it("only accepts HTTPS LinkedIn profile links", () => {
    expect(safeLinkedInUrl("https://www.linkedin.com/in/member")).toBe(
      "https://www.linkedin.com/in/member",
    );
    expect(safeLinkedInUrl("http://linkedin.com/in/member")).toBe("");
    expect(safeLinkedInUrl("https://linkedin.com.evil.example/")).toBe("");
    expect(safeLinkedInUrl("https://linkedin.com@evil.example/")).toBe("");
  });
});
