import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import IdeaDetailModal from "./IdeaDetailModal";

const idea = {
  title: "Neighborhood tool library",
  description: "Borrow useful tools from nearby neighbors.",
  looking_for: "Developers",
  is_public: true,
  created_at: "2026-01-15T12:00:00.000Z",
};

function renderModal(overrides = {}) {
  const onClose = vi.fn();
  render(
    <IdeaDetailModal
      idea={idea}
      author="Avery"
      isOwner={false}
      onClose={onClose}
      {...overrides}
    />,
  );
  return onClose;
}

describe("IdeaDetailModal", () => {
  it("shows idea details and the public visibility badge", () => {
    renderModal();

    expect(
      screen.getByRole("dialog", { name: "Neighborhood tool library" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Borrow useful tools from nearby neighbors."),
    ).toBeInTheDocument();
    expect(screen.getByText("Looking for Developers")).toBeInTheDocument();
    expect(screen.getByText("Public")).toBeInTheDocument();
  });

  it("closes when the user presses Escape", async () => {
    const user = userEvent.setup();
    const onClose = renderModal();

    await user.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes from the accessible close button but not a click inside the dialog", async () => {
    const user = userEvent.setup();
    const onClose = renderModal();

    await user.click(
      screen.getByText("Borrow useful tools from nearby neighbors."),
    );
    expect(onClose).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole("button", { name: "Close idea details" }),
    );
    expect(onClose).toHaveBeenCalledOnce();
  });
});
