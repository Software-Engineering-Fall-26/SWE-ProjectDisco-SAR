import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cacheOwnProfile,
  clearProfileCache,
  getCachedAvatarUrl,
} from "./profileCache";
import { supabase } from "../supabaseClient";
vi.mock("../supabaseClient", () => ({
  supabase: { storage: { from: vi.fn() } },
}));
beforeEach(() => {
  clearProfileCache();
  vi.resetAllMocks();
});
afterEach(() => vi.useRealTimers());

it("caches own profile briefly and returns independent copies", async () => {
  vi.useFakeTimers();
  const load = vi
    .fn()
    .mockResolvedValue({ profile: { topics: ["Design"] }, avatarUrl: "image" });
  const first = await cacheOwnProfile("u", load);
  first.profile.topics.push("changed");
  expect((await cacheOwnProfile("u", load)).profile.topics).toEqual(["Design"]);
  expect(load).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(30_001);
  await cacheOwnProfile("u", load);
  expect(load).toHaveBeenCalledTimes(2);
});

it("does not reuse a profile loaded before invalidation", async () => {
  let finish;
  const load = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValueOnce({ profile: { display_name: "New" } });
  const pending = cacheOwnProfile("u", load);
  clearProfileCache();
  finish({ profile: { display_name: "Old" } });
  await pending;
  expect((await cacheOwnProfile("u", load)).profile.display_name).toBe("New");
});

it("reuses signed avatar URLs only until expiry or invalidation", async () => {
  vi.useFakeTimers();
  const sign = vi.fn().mockResolvedValue({
    data: { signedUrl: "https://example.com/avatar?token=private" },
    error: null,
  });
  supabase.storage.from.mockReturnValue({ createSignedUrl: sign });
  await getCachedAvatarUrl("u/avatar.png");
  await getCachedAvatarUrl("u/avatar.png");
  expect(sign).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(60_001);
  await getCachedAvatarUrl("u/avatar.png");
  clearProfileCache();
  await getCachedAvatarUrl("u/avatar.png");
  expect(sign).toHaveBeenCalledTimes(3);
});
