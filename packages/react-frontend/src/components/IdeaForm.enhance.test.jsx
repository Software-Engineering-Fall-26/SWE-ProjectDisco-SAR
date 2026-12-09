import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import IdeaForm from "./IdeaForm";
import { enhanceIdea, screenIdea } from "../services/analyzeIdea";

vi.mock("../services/analyzeIdea", () => ({
  enhanceIdea: vi.fn(),
  screenIdea: vi.fn(),
}));
beforeEach(() => vi.resetAllMocks());

it("shows and applies enhancement suggestions while editing a public idea", async () => {
  enhanceIdea.mockResolvedValue({
    verdict: "Clearer",
    upgrades: [],
    enhancedTitle: "Better title",
    enhancedDescription: "A clearer description",
  });
  const user = userEvent.setup();
  render(
    <IdeaForm
      ideaToEdit={{
        title: "Original",
        description: "A description",
        is_public: true,
      }}
      onSave={vi.fn()}
    />,
  );
  await user.click(screen.getByRole("button", { name: "Enhance" }));
  await user.click(
    await screen.findByRole("button", { name: "Use this version" }),
  );
  expect(screen.getByLabelText(/^Title/)).toHaveValue("Better title");
  expect(screen.getByLabelText(/^Description/)).toHaveValue(
    "A clearer description",
  );
});

it("lets the user retry publishing when the review service is unavailable", async () => {
  screenIdea
    .mockRejectedValueOnce(new Error("Review unavailable"))
    .mockResolvedValueOnce({ allowed: true });
  const onSave = vi.fn().mockResolvedValue(true);
  const user = userEvent.setup();
  render(
    <IdeaForm
      ideaToEdit={{
        title: "Idea",
        description: "Description",
        is_public: true,
      }}
      onSave={onSave}
    />,
  );
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByText("Review unavailable")).toBeInTheDocument();
  expect(onSave).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  expect(onSave).toHaveBeenCalledOnce();
});
