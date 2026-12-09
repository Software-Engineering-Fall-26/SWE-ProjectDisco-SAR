import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import IdeasTable from "./IdeasTable";

describe("IdeasTable", () => {
  it("shows a useful empty state when the user has no ideas", () => {
    render(<IdeasTable ideas={[]} onSelectIdea={vi.fn()} />);

    expect(
      screen.getByText(
        "No ideas yet. Start with a rough one above, then enhance it.",
      ),
    ).toBeInTheDocument();
  });

  it("shows public and private ideas with the appropriate badges", () => {
    render(
      <IdeasTable
        onSelectIdea={vi.fn()}
        ideas={[
          {
            id: "public",
            title: "Study group finder",
            description: "Find study partners",
            is_public: true,
          },
          {
            id: "private",
            title: "Private notes",
            description: "Only for me",
            is_public: false,
          },
        ]}
      />,
    );

    expect(screen.getByText("Public")).toBeInTheDocument();
    expect(screen.getByText("Private")).toBeInTheDocument();
    expect(screen.getAllByText("—")).toHaveLength(2);
  });

  it("flags unsafe public ideas and sends a selected idea to its parent", async () => {
    const user = userEvent.setup();
    const onSelectIdea = vi.fn();
    const unsafeIdea = {
      id: "unsafe",
      title: "Fast delivery",
      description: "Buy cocaine with same-day delivery.",
      is_public: true,
    };

    render(<IdeasTable ideas={[unsafeIdea]} onSelectIdea={onSelectIdea} />);

    expect(screen.getByText("Flagged")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Fast delivery" }));
    expect(onSelectIdea).toHaveBeenCalledWith(unsafeIdea);
  });
});
