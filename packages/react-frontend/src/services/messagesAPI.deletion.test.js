import { beforeEach, expect, it, vi } from "vitest";
import { fetchMessages } from "./messagesAPI";
import { supabase } from "../supabaseClient";
vi.mock("../supabaseClient", () => ({ supabase: { from: vi.fn() } }));

let query;
beforeEach(() => {
  query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue({ data: [], error: null }),
  };
  supabase.from.mockReturnValue(query);
});

it("only loads messages newer than this user's deletion", async () => {
  await fetchMessages("chat", "2026-01-01T00:00:00Z");
  expect(query.eq).toHaveBeenCalledWith("conversation_id", "chat");
  expect(query.gt).toHaveBeenCalledWith("created_at", "2026-01-01T00:00:00Z");
});

it("loads the complete history when the user has not deleted the chat", async () => {
  await fetchMessages("chat");
  expect(query.gt).not.toHaveBeenCalled();
});
