import { beforeEach, expect, it, vi } from "vitest";
import { getFollowingIdeas } from "./followingApi";
import { supabase } from "../supabaseClient";
import { getPublicIdeas } from "./ideasAPi";

vi.mock("../supabaseClient", () => ({ supabase: { rpc: vi.fn() } }));
vi.mock("./ideasAPi", () => ({ getPublicIdeas: vi.fn() }));
beforeEach(() => vi.resetAllMocks());

it("loads public ideas only for the combined following IDs", async () => {
  supabase.rpc.mockResolvedValue({
    data: [{ user_id: "friend" }, { user_id: "followed" }],
    error: null,
  });
  getPublicIdeas.mockResolvedValue([{ id: "public-idea" }]);
  expect(await getFollowingIdeas()).toEqual([{ id: "public-idea" }]);
  expect(getPublicIdeas).toHaveBeenCalledWith({
    userIds: ["friend", "followed"],
  });
});

it("does not load ideas when no one is followed", async () => {
  supabase.rpc.mockResolvedValue({ data: [], error: null });
  expect(await getFollowingIdeas()).toEqual([]);
  expect(getPublicIdeas).not.toHaveBeenCalled();
});
