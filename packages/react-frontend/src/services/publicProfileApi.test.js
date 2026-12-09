import { beforeEach, expect, it, vi } from "vitest";
import { fetchPublicMember } from "./publicProfileApi";
import { clearProfileCache } from "./profileCache";
import { supabase } from "../supabaseClient";

vi.mock("../supabaseClient", () => ({
  supabase: { from: vi.fn(), storage: { from: vi.fn() } },
}));
vi.mock("./ideasAPi", () => ({
  getPublicIdeas: vi.fn().mockResolvedValue([]),
}));
beforeEach(() => {
  clearProfileCache();
  vi.clearAllMocks();
});

it("rechecks visibility before reusing a public profile", async () => {
  let visible = true;
  let detailsReads = 0;
  supabase.from.mockReturnValue({
    select(fields) {
      return {
        eq() {
          return this;
        },
        async maybeSingle() {
          if (fields === "id")
            return { data: visible ? { id: "u" } : null, error: null };
          detailsReads += 1;
          return {
            data: {
              id: "u",
              display_name: "Alex",
              topics: [],
              avatar_path: null,
            },
            error: null,
          };
        },
      };
    },
  });
  expect((await fetchPublicMember("u")).profile.display_name).toBe("Alex");
  expect((await fetchPublicMember("u")).profile.display_name).toBe("Alex");
  expect(detailsReads).toBe(1);
  visible = false;
  expect(await fetchPublicMember("u")).toBeNull();
});
