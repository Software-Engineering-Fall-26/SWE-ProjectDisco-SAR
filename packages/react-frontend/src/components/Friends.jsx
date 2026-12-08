import { useEffect, useState } from "react";
import {
  listFriends,
  removeFriendConnection,
  respondFriendRequest,
  searchFriends,
  sendFriendRequest,
} from "../services/friendsApi";

export default function Friends() {
  const [open, setOpen] = useState(false);
  const [connections, setConnections] = useState([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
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
  }, [open]);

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
      <button
        type="button"
        className="collaboration-requests-trigger"
        onClick={() => {
          setLoading(true);
          setError("");
          setOpen(true);
        }}
      >
        <span aria-hidden="true">♙</span>
        <span>Friends</span>
      </button>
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
              <h2 id="friends-title">Friends</h2>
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
            <div className="friends-section">
              <h3>Your friends</h3>
              {!loading &&
                (friends.length === 0 ? (
                  <p>No friends yet.</p>
                ) : (
                  friends.map((item) => (
                    <div className="friends-row" key={item.id}>
                      <strong>{item.display_name || "A member"}</strong>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          perform(() => removeFriendConnection(item.id))
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))
                ))}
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
