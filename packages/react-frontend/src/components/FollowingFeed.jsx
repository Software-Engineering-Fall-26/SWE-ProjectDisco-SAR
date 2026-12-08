import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getFollowingIdeas } from "../services/followingApi";
import IdeaDetailModal from "./IdeaDetailModal";

export default function FollowingFeed() {
  const [ideas, setIdeas] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getFollowingIdeas()
      .then((data) => {
        if (active) setIdeas(data);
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

  return (
    <aside className="following-feed" aria-labelledby="following-title">
      <h2 id="following-title">Following</h2>
      <p className="following-intro">
        Recent public ideas from friends and people you follow.
      </p>
      {loading ? (
        <p>Loading ideas...</p>
      ) : error ? (
        <p className="error-message" role="alert">
          {error}
        </p>
      ) : ideas.length === 0 ? (
        <p>No public ideas from your connections yet.</p>
      ) : (
        <div className="following-list">
          {ideas.map((idea) => (
            <button
              type="button"
              className="following-idea"
              key={idea.id}
              onClick={() => setSelected(idea)}
            >
              <strong>{idea.title}</strong>
              <span>
                {idea.author_username || "Disco member"} ·{" "}
                {new Date(idea.created_at).toLocaleDateString()}
              </span>
            </button>
          ))}
        </div>
      )}
      {selected && (
        <IdeaDetailModal
          idea={selected}
          author={selected.author_username || "Disco member"}
          showVisibility={false}
          onClose={() => setSelected(null)}
        >
          <Link to={`/members/${selected.user_id}`}>View member profile</Link>
        </IdeaDetailModal>
      )}
    </aside>
  );
}
