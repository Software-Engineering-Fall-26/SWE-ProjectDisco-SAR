import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { useConversationMessages } from "./useConversationMessages";
import {
  fetchMessages,
  sendMessage,
  subscribeToMessages,
} from "../services/messagesAPI";

vi.mock("../services/messagesAPI", () => ({
  fetchMessages: vi.fn(),
  sendMessage: vi.fn(),
  subscribeToMessages: vi.fn(),
}));
const message = (id, conversation_id, created_at, sender_id = "other") => ({
  id,
  conversation_id,
  created_at,
  sender_id,
});
const early = message("early", "a", "2026-01-01T00:00:01Z");
const late = message("late", "a", "2026-01-01T00:00:03Z");
let listeners;
beforeEach(() => {
  vi.resetAllMocks();
  listeners = {};
  subscribeToMessages.mockImplementation((id, callback) => {
    listeners[id] = callback;
    return vi.fn();
  });
});

it("merges events received during loading, deduplicates and sorts later events", async () => {
  let finish;
  fetchMessages.mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const onIncoming = vi.fn();
  const { result } = renderHook(() =>
    useConversationMessages({ conversationId: "a", userId: "me", onIncoming }),
  );
  act(() => {
    listeners.a(late);
  });
  await act(async () => {
    finish([late, early]);
  });
  expect(result.current.messages.map((m) => m.id)).toEqual(["early", "late"]);
  act(() => {
    listeners.a(message("middle", "a", "2026-01-01T00:00:02Z"));
    listeners.a(late);
  });
  expect(result.current.messages.map((m) => m.id)).toEqual([
    "early",
    "middle",
    "late",
  ]);
});

it("never displays the previous conversation when its fetch resolves late", async () => {
  let finishA;
  fetchMessages.mockImplementation((id) =>
    id === "a"
      ? new Promise((resolve) => {
          finishA = resolve;
        })
      : Promise.resolve([message("b1", "b", "2026-01-01T00:00:01Z")]),
  );
  const { result, rerender } = renderHook(
    ({ id }) => useConversationMessages({ conversationId: id, userId: "me" }),
    { initialProps: { id: "a" } },
  );
  rerender({ id: "b" });
  await waitFor(() => expect(result.current.messages[0]?.id).toBe("b1"));
  await act(async () => {
    finishA([early]);
  });
  expect(result.current.messages.map((m) => m.id)).toEqual(["b1"]);
});

it("shows a sent message once even if realtime delivers it during loading", async () => {
  let finish;
  fetchMessages.mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const sent = message("sent", "a", "2026-01-01T00:00:02Z", "me");
  sendMessage.mockResolvedValue(sent);
  const { result } = renderHook(() =>
    useConversationMessages({ conversationId: "a", userId: "me" }),
  );
  await act(async () => {
    await result.current.send("hello");
    listeners.a(sent);
  });
  await act(async () => {
    finish([sent, early]);
  });
  expect(result.current.messages.map((m) => m.id)).toEqual(["early", "sent"]);
});

it("does not place a late send into a newly selected conversation", async () => {
  let finish;
  fetchMessages.mockResolvedValue([]);
  sendMessage.mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const { result, rerender } = renderHook(
    ({ id }) => useConversationMessages({ conversationId: id, userId: "me" }),
    { initialProps: { id: "a" } },
  );
  await waitFor(() => expect(result.current.loadingMessages).toBe(false));
  let sent;
  act(() => {
    sent = result.current.send("hello");
  });
  rerender({ id: "b" });
  await act(async () => {
    finish(message("sent", "a", "2026-01-01T00:00:02Z", "me"));
    await sent;
  });
  expect(result.current.messages).toEqual([]);
});
