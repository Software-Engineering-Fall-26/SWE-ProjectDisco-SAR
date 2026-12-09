import { useEffect, useRef, useState } from "react";

import { useAuth } from "./useAuth";
import { supabase } from "./supabaseClient";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  deleteNotification,
  fetchNotifications,
  fetchNotificationPreferences,
  markAllNotificationsRead,
  markNotificationRead,
  saveNotificationPreferences,
} from "./services/notificationsApi";

function formatDate(value) {
  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function notificationTitle(type) {
  if (type === "idea_like") return "Your idea received a like";
  if (type === "idea_comment") return "New comment on your idea";
  if (type === "collaboration_request") return "New collaboration request";
  if (type === "followed_idea") return "New idea from someone you follow";
  return "New notification";
}

function Notifications() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [markingAll, setMarkingAll] = useState(false);
  const [preferences, setPreferences] = useState(
    DEFAULT_NOTIFICATION_PREFERENCES,
  );
  const [deletingId, setDeletingId] = useState(null);
  const [preferencesLoading, setPreferencesLoading] = useState(true);
  const notificationRequestVersion = useRef(0);
  const preferencesRef = useRef(DEFAULT_NOTIFICATION_PREFERENCES);
  const savedPreferencesRef = useRef(DEFAULT_NOTIFICATION_PREFERENCES);
  const preferenceQueue = useRef(Promise.resolve());
  const preferenceVersions = useRef({});

  useEffect(() => {
    if (!user?.id) return undefined;

    let active = true;

    async function loadNotifications(initial = false) {
      const version = ++notificationRequestVersion.current;
      try {
        const items = await fetchNotifications(user.id);
        if (active && version === notificationRequestVersion.current)
          setNotifications(items);
      } catch (loadError) {
        if (active && version === notificationRequestVersion.current)
          setError(loadError.message);
      } finally {
        if (
          active &&
          (initial || version === notificationRequestVersion.current)
        )
          setLoading(false);
      }
    }

    loadNotifications(true);
    fetchNotificationPreferences(user.id)
      .then((saved) => {
        if (active && Object.keys(preferenceVersions.current).length === 0) {
          preferencesRef.current = saved;
          savedPreferencesRef.current = saved;
          setPreferences(saved);
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setPreferencesLoading(false);
      });

    const channel = supabase
      .channel(`notification-center-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        () => loadNotifications(),
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  async function handleMarkRead(notificationId) {
    try {
      await markNotificationRead(notificationId);
      notificationRequestVersion.current += 1;
      setNotifications((current) =>
        current.map((item) =>
          item.id === notificationId
            ? { ...item, read_at: new Date().toISOString() }
            : item,
        ),
      );
      window.dispatchEvent(new Event("disco:notifications-changed"));
    } catch (markError) {
      setError(markError.message);
    }
  }

  async function handleMarkAllRead() {
    if (!user?.id) return;

    setMarkingAll(true);
    setError("");

    try {
      await markAllNotificationsRead(user.id);
      notificationRequestVersion.current += 1;
      const now = new Date().toISOString();
      setNotifications((current) =>
        current.map((item) => ({ ...item, read_at: item.read_at || now })),
      );
      window.dispatchEvent(new Event("disco:notifications-changed"));
    } catch (markError) {
      setError(markError.message);
    } finally {
      setMarkingAll(false);
    }
  }

  function handlePreferenceChange(event) {
    const { name, checked } = event.target;
    const nextPreferences = { ...preferencesRef.current, [name]: checked };
    const version = (preferenceVersions.current[name] || 0) + 1;
    preferenceVersions.current[name] = version;
    preferencesRef.current = nextPreferences;

    setPreferences(nextPreferences);
    setError("");
    preferenceQueue.current = preferenceQueue.current.then(async () => {
      const snapshot = { ...preferencesRef.current };
      try {
        await saveNotificationPreferences(user.id, snapshot);
        savedPreferencesRef.current = snapshot;
      } catch (saveError) {
        if (preferenceVersions.current[name] === version) {
          const restored = {
            ...preferencesRef.current,
            [name]: savedPreferencesRef.current[name],
          };
          preferencesRef.current = restored;
          setPreferences(restored);
        }
        setError(saveError.message);
      }
    });
  }

  async function handleDelete(notificationId) {
    if (deletingId) return;
    setDeletingId(notificationId);
    setError("");
    try {
      await deleteNotification(notificationId);
      notificationRequestVersion.current += 1;
      setNotifications((current) =>
        current.filter((item) => item.id !== notificationId),
      );
      window.dispatchEvent(new Event("disco:notifications-changed"));
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setDeletingId(null);
    }
  }

  const unreadCount = notifications.filter((item) => !item.read_at).length;

  return (
    <div className="notifications-page">
      <header className="page-header">
        <p className="page-kicker">Activity</p>
        <h1>Notifications</h1>
        <p className="page-intro">
          Keep track of likes, comments, collaboration requests, and new public
          ideas from people you follow.
        </p>
      </header>

      <div className="notifications-toolbar">
        <span>{unreadCount} unread</span>
        <button
          type="button"
          className="btn-secondary"
          onClick={handleMarkAllRead}
          disabled={markingAll || unreadCount === 0}
        >
          {markingAll ? "Marking..." : "Mark all as read"}
        </button>
      </div>

      <section
        className="notification-settings"
        aria-labelledby="notification-settings-title"
      >
        <div>
          <h2 id="notification-settings-title">Notification settings</h2>
          <p>Choose which activity you want to receive notifications for.</p>
        </div>
        <label>
          <input
            type="checkbox"
            name="idea_like"
            checked={preferences.idea_like}
            onChange={handlePreferenceChange}
            disabled={preferencesLoading}
          />
          Likes on my ideas
        </label>
        <label>
          <input
            type="checkbox"
            name="idea_comment"
            checked={preferences.idea_comment}
            onChange={handlePreferenceChange}
            disabled={preferencesLoading}
          />
          Comments on my ideas
        </label>
        <label>
          <input
            type="checkbox"
            name="collaboration_request"
            checked={preferences.collaboration_request}
            onChange={handlePreferenceChange}
            disabled={preferencesLoading}
          />
          Collaboration requests
        </label>
      </section>

      {error && <p className="error-message">{error}</p>}

      {loading ? (
        <p className="empty-state">Loading notifications...</p>
      ) : notifications.length === 0 ? (
        <p className="empty-state">You have no notifications yet.</p>
      ) : (
        <div className="notification-list">
          {notifications.map((notification) => (
            <article
              key={notification.id}
              className={
                notification.read_at
                  ? "notification-item"
                  : "notification-item unread"
              }
            >
              <div>
                <h2>{notificationTitle(notification.type)}</h2>
                <p>{notification.message}</p>
                <time dateTime={notification.created_at}>
                  {formatDate(notification.created_at)}
                </time>
              </div>
              <div className="notification-actions">
                {!notification.read_at && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => handleMarkRead(notification.id)}
                  >
                    Mark as read
                  </button>
                )}
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={deletingId !== null}
                  onClick={() => handleDelete(notification.id)}
                  aria-label={`Delete notification: ${notification.message}`}
                >
                  {deletingId === notification.id ? "Deleting..." : "Delete"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default Notifications;
