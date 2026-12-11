import { beforeEach, expect, it, vi } from "vitest";
import {
  assembleConversations,
  fetchConversations,
  fetchMessages,
} from "./messagesAPI";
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

it("returns an empty inbox without fetching further tables", async () => {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockResolvedValue({ data: [], error: null }),
  };
  supabase.from.mockReturnValue(chain);
  expect(await fetchConversations("me")).toEqual([]);
  expect(supabase.from).toHaveBeenCalledTimes(1);
});

it("assembles every group member and tolerates missing profiles", () => {
  const conversations = assembleConversations(
    [{ id: "group", type: "group" }],
    [
      { conversation_id: "group", user_id: "a" },
      { conversation_id: "group", user_id: "b" },
      { conversation_id: "group", user_id: "c" },
    ],
    [
      { id: "a", display_name: "Alex" },
      { id: "b", display_name: "Blair" },
    ],
    [{ conversation_id: "group" }],
  );
  expect(
    conversations[0].members.map(
      (member) => member.profile?.display_name ?? null,
    ),
  ).toEqual(["Alex", "Blair", null]);
});

it("attaches the correct members, profiles and deletion boundary to each conversation", async () => {
  const data = [
    [
      { conversation_id: "one", history_cleared_at: "2026-01-01" },
      { conversation_id: "two", history_cleared_at: null },
    ],
    [{ id: "one" }, { id: "two" }],
    [
      { conversation_id: "two", user_id: "b" },
      { conversation_id: "one", user_id: "a" },
      { conversation_id: "one", user_id: "missing" },
    ],
    [
      { id: "a", display_name: "Alex" },
      { id: "b", display_name: "Blair" },
    ],
  ];
  supabase.from.mockReset();
  data.forEach((rows) => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      then: (resolve) =>
        Promise.resolve({ data: rows, error: null }).then(resolve),
    };
    supabase.from.mockReturnValueOnce(chain);
  });
  const conversations = await fetchConversations("me");
  expect(conversations[0].historyClearedAt).toBe("2026-01-01");
  expect(
    conversations[0].members.map(
      (member) => member.profile?.display_name ?? null,
    ),
  ).toEqual(["Alex", null]);
  expect(conversations[1].members[0].profile.display_name).toBe("Blair");
});
