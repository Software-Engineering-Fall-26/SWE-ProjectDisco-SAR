import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import Friends from "./Friends";
import {
  listFriends,
  searchFriends,
  sendFriendRequest,
  respondFriendRequest,
} from "../services/friendsApi";

vi.mock("../services/friendsApi", () => ({
  listFriends: vi.fn(),
  searchFriends: vi.fn(),
  sendFriendRequest: vi.fn(),
  respondFriendRequest: vi.fn(),
  removeFriendConnection: vi.fn(),
}));

beforeEach(() => {
  vi.resetAllMocks();
});

it("searches for a member and shows the outgoing request after adding them", async () => {
  const user = userEvent.setup();
  listFriends.mockResolvedValueOnce([]).mockResolvedValueOnce([
    {
      id: "r1",
      user_id: "u2",
      display_name: "Alex",
      status: "pending",
      direction: "outgoing",
    },
  ]);
  searchFriends.mockResolvedValue([{ id: "u2", display_name: "Alex" }]);
  sendFriendRequest.mockResolvedValue();
  render(<Friends />);
  await user.click(screen.getByRole("button", { name: "+ Add friend" }));
  await screen.findByText("No pending friend requests.");
  await user.type(screen.getByLabelText("Search public members"), "Alex");
  await user.click(await screen.findByRole("button", { name: "Add friend" }));
  expect(sendFriendRequest).toHaveBeenCalledWith("u2");
  expect(await screen.findByText("Request sent")).toBeInTheDocument();
});

it("accepts an incoming request and displays the new friend", async () => {
  const user = userEvent.setup();
  const request = {
    id: "r1",
    user_id: "u2",
    display_name: "Alex",
    status: "pending",
    direction: "incoming",
  };
  listFriends
    .mockResolvedValueOnce([request])
    .mockResolvedValueOnce([{ ...request, status: "accepted" }]);
  respondFriendRequest.mockResolvedValue();
  render(<Friends />);
  await user.click(screen.getByRole("button", { name: "+ Add friend" }));
  await user.click(await screen.findByRole("button", { name: "Accept" }));
  expect(respondFriendRequest).toHaveBeenCalledWith("r1", true);
  expect(
    await screen.findByRole("button", { name: /Alex/ }),
  ).toBeInTheDocument();
});

it("offers message and unfriend actions for a selected friend", async () => {
  const user = userEvent.setup();
  const friend = {
    id: "r1",
    user_id: "u2",
    display_name: "Alex",
    status: "accepted",
    direction: "incoming",
  };
  listFriends.mockResolvedValue([friend]);
  const onMessage = vi.fn().mockResolvedValue();
  render(<Friends onMessage={onMessage} />);
  await user.click(await screen.findByRole("button", { name: /Alex/ }));
  expect(screen.getByRole("button", { name: "Unfriend" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Message" }));
  expect(onMessage).toHaveBeenCalledWith(friend);
});
