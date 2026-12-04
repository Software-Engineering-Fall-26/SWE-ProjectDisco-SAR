import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { reportPublicIdea } from "../services/reportsApi";
import ReportIdea from "./ReportIdea";

vi.mock("../services/reportsApi", () => ({
  reportPublicIdea: vi.fn(),
}));

describe("ReportIdea", () => {
  it("requires a note when the user selects Something else", async () => {
    const user = userEvent.setup();

    render(
      <ReportIdea ideaId="idea-1" onCancel={vi.fn()} onReported={vi.fn()} />,
    );

    await user.selectOptions(
      screen.getByLabelText("What's wrong"),
      "Something else",
    );
    await user.click(screen.getByRole("button", { name: "Submit report" }));

    expect(screen.getByLabelText(/^Details/)).toBeRequired();
    expect(reportPublicIdea).not.toHaveBeenCalled();
  });

  it("submits a selected report reason and calls onReported", async () => {
    const user = userEvent.setup();
    const onReported = vi.fn();
    reportPublicIdea.mockResolvedValueOnce();

    render(
      <ReportIdea ideaId="idea-1" onCancel={vi.fn()} onReported={onReported} />,
    );

    await user.click(screen.getByRole("button", { name: "Submit report" }));

    expect(reportPublicIdea).toHaveBeenCalledWith({
      ideaId: "idea-1",
      reason: "Hate speech",
      details: "",
    });
    expect(onReported).toHaveBeenCalledOnce();
  });

  it("shows the API error when reporting fails", async () => {
    const user = userEvent.setup();
    reportPublicIdea.mockRejectedValueOnce(
      new Error("Could not submit report."),
    );

    render(
      <ReportIdea ideaId="idea-1" onCancel={vi.fn()} onReported={vi.fn()} />,
    );

    await user.click(screen.getByRole("button", { name: "Submit report" }));

    expect(
      await screen.findByText("Could not submit report."),
    ).toBeInTheDocument();
  });
});
