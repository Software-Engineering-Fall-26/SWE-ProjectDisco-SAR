import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import Messages from "./Messages";
import {
  deleteConversationForCurrentUser,
  fetchConversations,
} from "./services/messagesAPI";

vi.mock("./useAuth", () => ({ useAuth: () => ({ user: { id: "me" } }) }));
vi.mock("./components/Friends", () => ({ default: () => null }));
vi.mock("./supabaseClient", () => ({
  supabase: {
    channel: () => ({
      on() {
        return this;
      },
      subscribe() {
        return this;
      },
    }),
    removeChannel: vi.fn(),
    storage: { from: vi.fn() },
  },
}));
vi.mock("./services/collaborationAPI", () => ({
  fetchIncomingCollaborationRequests: vi.fn(),
  respondToCollaborationRequest: vi.fn(),
}));
vi.mock("./services/messagesAPI", () => ({
  fetchConversations: vi.fn(),
  fetchMessages: vi.fn().mockResolvedValue([]),
  sendMessage: vi.fn(),
  subscribeToMessages: vi.fn(() => () => {}),
  fetchUnreadCounts: vi.fn().mockResolvedValue({}),
  markConversationRead: vi.fn().mockResolvedValue(),
  subscribeToUnreadMessages: vi.fn(() => () => {}),
  deleteConversationForCurrentUser: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = vi.fn();
  fetchConversations.mockResolvedValue([
    {
      id: "chat",
      type: "direct",
      members: [{ user_id: "other", profile: { display_name: "Cyasam" } }],
    },
  ]);
});

it("explains that removal hides history and removes only the current inbox entry", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  deleteConversationForCurrentUser.mockResolvedValue();
  const user = userEvent.setup();
  render(<Messages />);
  await user.click(await screen.findByRole("button", { name: /Cyasam/ }));
  await user.click(screen.getByRole("button", { name: "Delete conversation" }));
  expect(confirm).toHaveBeenCalledWith(
    expect.stringContaining("previous messages will stay hidden"),
  );
  expect(deleteConversationForCurrentUser).toHaveBeenCalledWith("chat");
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: /Cyasam/ }),
    ).not.toBeInTheDocument(),
  );
  confirm.mockRestore();
});
