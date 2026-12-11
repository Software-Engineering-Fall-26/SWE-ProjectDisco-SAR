import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import IdeaBoard from "./IdeaBoard";
import { reportPublicIdea } from "./services/reportsApi";
import { alreadyHasConversation } from "./services/collaborationAPI";

vi.mock("./useAuth", () => ({ useAuth: () => ({ user: { id: "viewer" } }) }));
vi.mock("./services/ideasAPi", () => ({
  getPublicIdeas: vi.fn().mockResolvedValue([
    {
      id: "idea",
      user_id: "author",
      title: "A public idea",
      description: "An idea for neighbors",
      looking_for: "",
      author_username: "Alex",
      created_at: "2026-01-01T00:00:00Z",
    },
  ]),
  getIdeaLikeSummaries: vi.fn().mockResolvedValue({}),
  setIdeaLike: vi.fn(),
}));
vi.mock("./services/reportsApi", () => ({ reportPublicIdea: vi.fn() }));
vi.mock("./services/collaborationAPI", () => ({
  sendCollaborationRequest: vi.fn(),
  fetchMyCollaborationRequest: vi.fn().mockResolvedValue(null),
  alreadyHasConversation: vi.fn().mockResolvedValue(false),
}));
vi.mock("./components/IdeaComments", () => ({ default: () => null }));
vi.mock("./components/FollowButton", () => ({ default: () => null }));

it("submits a report for review while keeping the idea visible", async () => {
  reportPublicIdea.mockResolvedValue();
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <IdeaBoard />
    </MemoryRouter>,
  );
  await user.click(
    await screen.findByRole("button", { name: /A public idea/ }),
  );
  const dialog = screen.getByRole("dialog");
  await user.click(within(dialog).getByRole("button", { name: "Report" }));
  expect(within(dialog).getByText(/remain visible/)).toBeInTheDocument();
  await user.click(
    within(dialog).getByRole("button", { name: "Submit report" }),
  );
  expect(await within(dialog).findByText(/under review/)).toBeInTheDocument();
  await user.click(
    within(dialog).getByRole("button", { name: "Close idea details" }),
  );
  expect(
    screen.getByRole("button", { name: /A public idea/ }),
  ).toBeInTheDocument();
});

it("ignores an old collaboration check when an idea is reopened", async () => {
  let resolveOldCheck;
  alreadyHasConversation
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveOldCheck = resolve;
        }),
    )
    .mockResolvedValueOnce(false);
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <IdeaBoard />
    </MemoryRouter>,
  );
  await user.click(
    await screen.findByRole("button", { name: /A public idea/ }),
  );
  await user.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "Close idea details",
    }),
  );
  await user.click(screen.getByRole("button", { name: /A public idea/ }));
  expect(
    await within(screen.getByRole("dialog")).findByRole("button", {
      name: /Request to collaborate/,
    }),
  ).toBeEnabled();
  await act(async () => resolveOldCheck(true));
  expect(
    within(screen.getByRole("dialog")).queryByText(/Already collaborating/),
  ).not.toBeInTheDocument();
});
