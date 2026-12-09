import { useEffect, useState } from "react";
import { getFollowStatus, setFollow } from "../services/followingApi";

export default function FollowButton({ userId }) {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getFollowStatus(userId)
      .then((value) => {
        if (active) setStatus(value);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  async function toggle() {
    setBusy(true);
    setError("");
    try {
      await setFollow(userId, status !== "following");
      setStatus(await getFollowStatus(userId));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (status === "self") return null;
  return (
    <div className="follow-control">
      {status === "friend" ? (
        <span className="follow-friend-status">Friends · Following</span>
      ) : (
        status && (
          <button
            type="button"
            className="btn-secondary"
            disabled={busy}
            onClick={toggle}
          >
            {busy
              ? "Saving..."
              : status === "following"
                ? "Unfollow"
                : "Follow"}
          </button>
        )
      )}
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
