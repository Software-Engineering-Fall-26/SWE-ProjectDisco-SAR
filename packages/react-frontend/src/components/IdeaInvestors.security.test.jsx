import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import IdeaInvestors from "./IdeaInvestors";

it("only displays web links without embedded credentials", () => {
  const result = {
    niche: "Tools",
    summary: "Matches",
    note: "Verify",
    investors: [
      {
        name: "Fund",
        focus: "Tools",
        website: "javascript:alert(1)",
        profileUrl: "https://user:secret@example.com/profile",
        sourceUrl: "https://example.com/source",
      },
    ],
  };
  render(<IdeaInvestors result={result} onRefresh={vi.fn()} />);
  expect(
    screen.queryByRole("link", { name: "Website" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: "Profile" }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Source" })).toHaveAttribute(
    "href",
    "https://example.com/source",
  );
});
