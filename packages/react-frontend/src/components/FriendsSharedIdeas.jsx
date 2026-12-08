import { useEffect, useState } from "react";
import { getFriendsSharedIdeas } from "../services/ideasAPi";
import IdeaDetailModal from "./IdeaDetailModal";

export default function FriendsSharedIdeas() {
  const [ideas, setIdeas] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getFriendsSharedIdeas()
      .then((items) => {
        if (active) setIdeas(items);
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
    <section className="following-feed" aria-labelledby="friends-shared-title">
      <h2 id="friends-shared-title">Friends shared with you</h2>
      <p>Ideas shared only with friends.</p>
      {loading ? (
        <p>Loading shared ideas...</p>
      ) : error ? (
        <p className="error-message" role="alert">
          {error}
        </p>
      ) : ideas.length === 0 ? (
        <p>No friends-only ideas shared with you yet.</p>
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
                {idea.author_username || "A friend"} ·{" "}
                {new Date(idea.created_at).toLocaleDateString()}
              </span>
            </button>
          ))}
        </div>
      )}
      {selected && (
        <IdeaDetailModal
          idea={selected}
          author={selected.author_username || "A friend"}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  );
}
