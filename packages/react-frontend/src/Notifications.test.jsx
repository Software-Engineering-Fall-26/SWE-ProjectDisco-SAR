import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import Notifications from "./Notifications";
import {
  deleteNotification,
  fetchNotifications,
  fetchNotificationPreferences,
  markNotificationRead,
  saveNotificationPreferences,
} from "./services/notificationsApi";

vi.mock("./useAuth", () => ({ useAuth: () => ({ user: { id: "user-1" } }) }));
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
  },
}));
vi.mock("./services/notificationsApi", () => ({
  DEFAULT_NOTIFICATION_PREFERENCES: {
    idea_like: true,
    idea_comment: true,
    collaboration_request: true,
  },
  deleteNotification: vi.fn(),
  fetchNotifications: vi.fn(),
  fetchNotificationPreferences: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  saveNotificationPreferences: vi.fn(),
}));

const item = {
  id: "n1",
  type: "idea_like",
  message: "Someone liked your idea",
  created_at: "2026-01-01T00:00:00Z",
  read_at: null,
};
beforeEach(() => {
  vi.resetAllMocks();
  fetchNotifications.mockResolvedValue([item]);
  fetchNotificationPreferences.mockResolvedValue({
    idea_like: true,
    idea_comment: true,
    collaboration_request: true,
  });
});

it("keeps the other switches enabled while a preference is saving", async () => {
  let finishSave;
  saveNotificationPreferences.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finishSave = resolve;
      }),
  );
  const user = userEvent.setup();
  render(<Notifications />);
  const likes = screen.getByRole("checkbox", { name: "Likes on my ideas" });
  await waitFor(() => expect(likes).toBeEnabled());
  await user.click(likes);
  expect(likes).not.toBeChecked();
  expect(
    screen.getByRole("checkbox", { name: "Comments on my ideas" }),
  ).toBeEnabled();
  await user.click(
    screen.getByRole("checkbox", { name: "Comments on my ideas" }),
  );
  saveNotificationPreferences.mockResolvedValue();
  finishSave();
  await waitFor(() =>
    expect(saveNotificationPreferences).toHaveBeenCalledTimes(2),
  );
  expect(saveNotificationPreferences).toHaveBeenLastCalledWith("user-1", {
    idea_like: false,
    idea_comment: false,
    collaboration_request: true,
  });
});

it("marks a notification read and signals the sidebar to refresh", async () => {
  markNotificationRead.mockResolvedValue();
  const listener = vi.fn();
  window.addEventListener("disco:notifications-changed", listener);
  const user = userEvent.setup();
  render(<Notifications />);
  await user.click(await screen.findByRole("button", { name: "Mark as read" }));
  expect(await screen.findByText("0 unread")).toBeInTheDocument();
  expect(listener).toHaveBeenCalledOnce();
  window.removeEventListener("disco:notifications-changed", listener);
});

it("deletes a notification and signals the sidebar to refresh", async () => {
  deleteNotification.mockResolvedValue();
  const listener = vi.fn();
  window.addEventListener("disco:notifications-changed", listener);
  const user = userEvent.setup();
  render(<Notifications />);
  await user.click(
    await screen.findByRole("button", { name: /Delete notification/ }),
  );
  expect(deleteNotification).toHaveBeenCalledWith("n1");
  expect(
    await screen.findByText("You have no notifications yet."),
  ).toBeInTheDocument();
  expect(listener).toHaveBeenCalledOnce();
  window.removeEventListener("disco:notifications-changed", listener);
});

it("keeps a notification visible when deleting it fails", async () => {
  deleteNotification.mockRejectedValue(new Error("Delete failed"));
  const user = userEvent.setup();
  render(<Notifications />);
  await user.click(
    await screen.findByRole("button", { name: /Delete notification/ }),
  );
  expect(await screen.findByText("Delete failed")).toBeInTheDocument();
  expect(screen.getByText(item.message)).toBeInTheDocument();
});
