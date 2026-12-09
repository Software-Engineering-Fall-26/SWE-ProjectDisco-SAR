import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import FriendsSharedIdeas from "./FriendsSharedIdeas";
import { getFriendsSharedIdeas } from "../services/ideasAPi";

vi.mock("../services/ideasAPi", () => ({ getFriendsSharedIdeas: vi.fn() }));

it("shows a friend's shared idea and opens its details", async () => {
  getFriendsSharedIdeas.mockResolvedValue([
    {
      id: "idea",
      title: "A shared idea",
      description: "For friends",
      author_username: "Alex",
      is_friends_only: true,
      created_at: "2026-01-15T12:00:00Z",
    },
  ]);
  const user = userEvent.setup();
  render(<FriendsSharedIdeas />);
  await user.click(
    await screen.findByRole("button", { name: /A shared idea/ }),
  );
  expect(
    screen.getByRole("dialog", { name: "A shared idea" }),
  ).toHaveTextContent("For friends");
  expect(screen.getByText("Friends only")).toBeInTheDocument();
});
