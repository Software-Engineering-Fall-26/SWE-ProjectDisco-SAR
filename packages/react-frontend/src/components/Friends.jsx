import { useEffect, useState } from "react";
import {
  listFriends,
  removeFriendConnection,
  respondFriendRequest,
  searchFriends,
  sendFriendRequest,
} from "../services/friendsApi";

export default function Friends({ onMessage }) {
  const [open, setOpen] = useState(false);
  const [connections, setConnections] = useState([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    let active = true;
    listFriends()
      .then((data) => {
        if (active) setConnections(data || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!open || query.trim().length < 2) return;
    let active = true;
    const timer = setTimeout(() => {
      setSearching(true);
      searchFriends(query)
        .then((data) => {
          if (active) setResults(data || []);
        })
        .catch((err) => {
          if (active) setError(err.message);
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, query]);

  async function perform(action) {
    setBusy(true);
    setError("");
    try {
      await action();
      setConnections((await listFriends()) || []);
    } catch (err) {
      setError(err.message);
      try {
        setConnections((await listFriends()) || []);
      } catch {
        /* Keep the original error. */
      }
    } finally {
      setBusy(false);
    }
  }

  const incoming = connections.filter(
    (c) => c.status === "pending" && c.direction === "incoming",
  );
  const friends = connections.filter((c) => c.status === "accepted");

  return (
    <>
      <aside className="friends-panel" aria-label="Friends">
        <div className="friends-panel-header">
          <div>
            <h2>
              Friends{" "}
              <span className="conversation-count">{friends.length}</span>
            </h2>
            <p>Your connections</p>
          </div>
          <button
            type="button"
            className="friends-add"
            onClick={() => {
              setError("");
              setOpen(true);
            }}
          >
            + Add friend
          </button>
        </div>
        {error && !open && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}
        {incoming.length > 0 && (
          <button
            type="button"
            className="friends-requests-link"
            onClick={() => setOpen(true)}
          >
            Friend requests ({incoming.length})
          </button>
        )}
        {loading ? (
          <p className="friends-panel-empty">Loading friends...</p>
        ) : friends.length === 0 ? (
          <p className="friends-panel-empty">
            No friends yet. Add someone to get started.
          </p>
        ) : (
          <div className="friends-panel-list">
            {friends.map((friend) => (
              <div className="friend-entry" key={friend.id}>
                <button
                  type="button"
                  className="friend-select"
                  aria-expanded={selectedId === friend.id}
                  onClick={() =>
                    setSelectedId(selectedId === friend.id ? null : friend.id)
                  }
                >
                  <span className="friend-avatar" aria-hidden="true">
                    {friend.avatar_url ? (
                      <img
                        src={friend.avatar_url}
                        className="friend-avatar-img"
                        alt=""
                      />
                    ) : (
                      (friend.display_name || "A").charAt(0).toUpperCase()
                    )}
                  </span>

                  <strong>{friend.display_name || "A member"}</strong>
                  <span aria-hidden="true">
                    {selectedId === friend.id ? "−" : "+"}
                  </span>
                </button>
                {selectedId === friend.id && (
                  <div className="friend-entry-actions">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => perform(() => onMessage(friend))}
                    >
                      Message
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Remove ${friend.display_name || "this member"} from your friends?`,
                          )
                        )
                          perform(() => removeFriendConnection(friend.id));
                      }}
                    >
                      Unfriend
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </aside>
      {open && (
        <div
          className="collaboration-requests-backdrop friends-backdrop"
          onClick={() => setOpen(false)}
        >
          <section
            className="collaboration-requests-modal friends-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="friends-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="collaboration-requests-header">
              <h2 id="friends-title">Add friends</h2>
              <button
                type="button"
                aria-label="Close friends"
                onClick={() => setOpen(false)}
              >
                ×
              </button>
            </div>
            <label htmlFor="friend-search">Search public members</label>
            <input
              id="friend-search"
              className="conversation-search"
              type="search"
              placeholder="Search by display name"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setResults([]);
                setSearching(false);
              }}
            />
            {error && (
              <p className="error-message" role="alert">
                {error}
              </p>
            )}
            {query.trim().length >= 2 && (
              <div className="friends-section">
                <h3>Search results</h3>
                {searching ? (
                  <p>Searching...</p>
                ) : results.length === 0 ? (
                  <p>No matching members found.</p>
                ) : (
                  results.map((person) => {
                    const connection = connections.find(
                      (c) => c.user_id === person.id,
                    );
                    return (
                      <div className="friends-row" key={person.id}>
                        <strong>{person.display_name || "A member"}</strong>
                        {connection ? (
                          <span>
                            {connection.status === "accepted"
                              ? "Friends"
                              : connection.direction === "incoming"
                                ? "Request received"
                                : "Request sent"}
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busy || loading}
                            onClick={() =>
                              perform(() => sendFriendRequest(person.id))
                            }
                          >
                            Add friend
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
            {query.trim().length > 0 && query.trim().length < 2 && (
              <p>Enter at least 2 characters to search.</p>
            )}
            <div className="friends-section">
              <h3>Friend requests</h3>
              {loading ? (
                <p>Loading...</p>
              ) : incoming.length === 0 ? (
                <p>No pending friend requests.</p>
              ) : (
                incoming.map((item) => (
                  <div className="friends-row" key={item.id}>
                    <strong>{item.display_name || "A member"}</strong>
                    <div className="friends-actions">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          perform(() => respondFriendRequest(item.id, true))
                        }
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          perform(() => respondFriendRequest(item.id, false))
                        }
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
            {connections.some(
              (c) => c.status === "pending" && c.direction === "outgoing",
            ) && (
              <div className="friends-section">
                <h3>Sent requests</h3>
                {connections
                  .filter(
                    (c) => c.status === "pending" && c.direction === "outgoing",
                  )
                  .map((item) => (
                    <div className="friends-row" key={item.id}>
                      <strong>{item.display_name || "A member"}</strong>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          perform(() => removeFriendConnection(item.id))
                        }
                      >
                        Cancel request
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
