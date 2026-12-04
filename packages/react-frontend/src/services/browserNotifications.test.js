import { afterEach, describe, expect, it, vi } from "vitest";

import {
  disableBrowserNotifications,
  enableBrowserNotifications,
  getBrowserNotificationState,
  showBrowserMessageNotification,
  showBrowserNotification,
} from "./browserNotifications";

const STORAGE_KEY = "disco-browser-notifications-enabled";

function setNotificationMock({
  permission = "granted",
  requestPermission,
} = {}) {
  const NotificationMock = vi.fn(function NotificationMock(title, options) {
    this.title = title;
    this.options = options;
    this.close = vi.fn();
  });

  NotificationMock.permission = permission;
  NotificationMock.requestPermission = requestPermission || vi.fn();
  vi.stubGlobal("Notification", NotificationMock);
  return NotificationMock;
}

afterEach(() => {
  window.localStorage.clear();
  vi.unstubAllGlobals();
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: "visible",
  });
});

describe("browser notifications", () => {
  it("does not report notifications as enabled until permission is granted", () => {
    setNotificationMock({ permission: "default" });
    window.localStorage.setItem(STORAGE_KEY, "true");

    expect(getBrowserNotificationState()).toMatchObject({
      supported: true,
      enabled: false,
      permission: "default",
    });
  });

  it("requests permission and stores the user's enabled choice", async () => {
    const requestPermission = vi.fn().mockResolvedValue("granted");
    setNotificationMock({ permission: "default", requestPermission });

    await enableBrowserNotifications();

    expect(requestPermission).toHaveBeenCalledOnce();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("true");
  });

  it("removes the local enabled choice when notifications are disabled", () => {
    setNotificationMock();
    window.localStorage.setItem(STORAGE_KEY, "true");

    disableBrowserNotifications();

    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("only shows an enabled notification while the page is in the background", () => {
    const NotificationMock = setNotificationMock();
    window.localStorage.setItem(STORAGE_KEY, "true");
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "hidden",
    });

    showBrowserNotification({
      title: "New activity",
      body: "A".repeat(200),
      tag: "test-activity",
    });

    expect(NotificationMock).toHaveBeenCalledWith("New activity", {
      body: "A".repeat(140),
      tag: "test-activity",
    });
  });

  it("does not create a notification for an empty message", () => {
    const NotificationMock = setNotificationMock();
    window.localStorage.setItem(STORAGE_KEY, "true");

    showBrowserMessageNotification({ content: "" });

    expect(NotificationMock).not.toHaveBeenCalled();
  });
});
