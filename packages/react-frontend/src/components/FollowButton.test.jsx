import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import FollowButton from "./FollowButton";
import { getFollowStatus, setFollow } from "../services/followingApi";

vi.mock("../services/followingApi", () => ({
  getFollowStatus: vi.fn(),
  setFollow: vi.fn(),
}));
beforeEach(() => vi.resetAllMocks());

it("follows a public member and shows the new status", async () => {
  getFollowStatus
    .mockResolvedValueOnce("not_following")
    .mockResolvedValueOnce("following");
  setFollow.mockResolvedValue();
  const user = userEvent.setup();
  render(<FollowButton userId="member" />);
  await user.click(await screen.findByRole("button", { name: "Follow" }));
  expect(setFollow).toHaveBeenCalledWith("member", true);
  expect(
    await screen.findByRole("button", { name: "Unfollow" }),
  ).toBeInTheDocument();
});

it("shows friends as following without an extra follow button", async () => {
  getFollowStatus.mockResolvedValue("friend");
  render(<FollowButton userId="friend" />);
  expect(await screen.findByText("Friends · Following")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Follow" }),
  ).not.toBeInTheDocument();
});
