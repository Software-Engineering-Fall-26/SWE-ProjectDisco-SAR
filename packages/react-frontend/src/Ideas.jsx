import { useEffect, useState } from "react";

import IdeaForm from "./components/IdeaForm";
import IdeaDetailModal from "./components/IdeaDetailModal";
import IdeaAnalysis from "./components/IdeaAnalysis";
import IdeaEnhance from "./components/IdeaEnhance";
import IdeaInvestors from "./components/IdeaInvestors";
import IdeasTable from "./components/IdeasTable";

import {
  analyzeIdea,
  enhanceIdea,
  findInvestors,
} from "./services/analyzeIdea";
import {
  reviewPublicIdea,
  reviewPublicIdeaForPublish,
} from "./services/contentModeration";
import {
  getIdeas,
  createIdea,
  updateIdea,
  setIdeaVisibility,
  deleteIdea,
} from "./services/ideasAPi";
import PublishFlag from "./components/PublishFlag";
import { loadInvestorCache, saveInvestorCache } from "./services/investorCache";
import {
  loadAnalysisCache,
  saveAnalysisCache,
  validAnalysis,
} from "./services/analysisCache";
import FollowingFeed from "./components/FollowingFeed";
import FriendsSharedIdeas from "./components/FriendsSharedIdeas";

function removeStateEntry(setState, id) {
  setState((current) => {
    if (!Object.prototype.hasOwnProperty.call(current, id)) {
      return current;
    }

    const next = { ...current };
    delete next[id];
    return next;
  });
}

function Ideas() {
  const [ideas, setIdeas] = useState([]);
  const [editingIdeaId, setEditingIdeaId] = useState(null);
  const [selectedIdeaId, setSelectedIdeaId] = useState(null);

  const ideaToEdit = ideas.find((idea) => idea.id === editingIdeaId) ?? null;

  const selectedIdea = ideas.find((idea) => idea.id === selectedIdeaId) ?? null;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [analyses, setAnalyses] = useState({});
  const [enhancements, setEnhancements] = useState({});
  const [investors, setInvestors] = useState({});
  const [openPanel, setOpenPanel] = useState(null);
  const [analyzingId, setAnalyzingId] = useState(null);
  const [enhancingId, setEnhancingId] = useState(null);
  const [findingInvestorsId, setFindingInvestorsId] = useState(null);
  const [applyingId, setApplyingId] = useState(null);
  const [publishFlags, setPublishFlags] = useState([]);
  const [checkingPublish, setCheckingPublish] = useState(false);

  useEffect(() => {
    async function loadIdeas() {
      try {
        const loadedIdeas = await getIdeas();
        setIdeas(loadedIdeas);
      } catch (loadError) {
        setError(loadError.message);
      } finally {
        setLoading(false);
      }
    }

    loadIdeas();
  }, []);

  useEffect(() => {
    if (!openPanel || openPanel.mode !== "enhance") {
      return;
    }

    document
      .querySelector(`[data-idea-panel="${openPanel.id}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [openPanel]);

  function replaceIdea(updatedIdea) {
    setIdeas((current) =>
      current.map((idea) => (idea.id === updatedIdea.id ? updatedIdea : idea)),
    );
  }

  function showEnhancement(id, result) {
    setEnhancements((current) => ({
      ...current,
      [id]: { result, error: "" },
    }));
    setOpenPanel({ id, mode: "enhance" });
  }

  function dismissCoach(id) {
    removeStateEntry(setAnalyses, id);
    removeStateEntry(setEnhancements, id);

    setOpenPanel((current) => (current?.id === id ? null : current));
  }

  async function handleSave(idea, meta) {
    setError("");

    try {
      const isEditing = Boolean(ideaToEdit);
      let savedIdea;

      if (isEditing) {
        savedIdea = await updateIdea(ideaToEdit.id, {
          ...idea,
          moderation_status: ideaToEdit.moderation_status,
          moderation_reason: ideaToEdit.moderation_reason,
        });

        replaceIdea(savedIdea);
        setEditingIdeaId(null);
        removeStateEntry(setAnalyses, savedIdea.id);
        removeStateEntry(setInvestors, savedIdea.id);
      } else {
        savedIdea = await createIdea(idea);

        setIdeas((current) => [savedIdea, ...current]);
      }

      if (idea.isPublic || meta?.accepted) {
        dismissCoach(savedIdea.id);
      } else if (meta?.enhancement) {
        showEnhancement(savedIdea.id, meta.enhancement);
      } else if (isEditing) {
        dismissCoach(savedIdea.id);
      } else {
        runEnhance(savedIdea);
      }

      return true;
    } catch (saveError) {
      if (saveError.flags?.length) {
        setPublishFlags(saveError.flags);
      }

      setError(saveError.message);
      return false;
    }
  }
  function selectIdea(idea) {
    setPublishFlags([]);
    setSelectedIdeaId(idea.id);
  }

  function handleEdit(idea) {
    setEditingIdeaId(idea.id);
    setSelectedIdeaId(null);
    setError("");
  }

  function cancelEdit() {
    setEditingIdeaId(null);
  }

  async function handleDelete(id) {
    const shouldDelete = window.confirm(
      "Are you sure you want to delete this idea?",
    );

    if (!shouldDelete) {
      return;
    }

    setError("");

    try {
      await deleteIdea(id);

      setIdeas((current) => current.filter((idea) => idea.id !== id));

      setEditingIdeaId((current) => (current === id ? null : current));

      setSelectedIdeaId((current) => (current === id ? null : current));

      dismissCoach(id);
      removeStateEntry(setInvestors, id);
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }

  async function runAnalysis(idea, { refresh = false } = {}) {
    setAnalyzingId(idea.id);
    setOpenPanel({ id: idea.id, mode: "analysis" });
    setAnalyses((current) => ({
      ...current,
      [idea.id]: {
        ...current[idea.id],
        result: current[idea.id]?.result ?? null,
        error: "",
      },
    }));

    try {
      let warning = "";
      if (!refresh) {
        try {
          const cached = await loadAnalysisCache(idea);
          if (cached) {
            setAnalyses((current) => ({
              ...current,
              [idea.id]: { ...cached, error: "" },
            }));
            return;
          }
        } catch {
          warning =
            "Could not load saved analysis. It may not be available between visits.";
        }
      }
      const result = await analyzeIdea(idea);
      if (!validAnalysis(result))
        throw new Error("The analysis was incomplete. Please try again.");
      let savedAt = null;
      try {
        savedAt = await saveAnalysisCache(idea, result);
        warning = "";
      } catch {
        warning = "Could not save this analysis for your next visit.";
      }

      setAnalyses((current) => ({
        ...current,
        [idea.id]: { result, savedAt, outdated: false, error: warning },
      }));
    } catch (analysisError) {
      setAnalyses((current) => ({
        ...current,
        [idea.id]: {
          ...current[idea.id],
          result: current[idea.id]?.result ?? null,
          error: analysisError.message,
        },
      }));
    } finally {
      setAnalyzingId(null);
    }
  }

  function handleAnalyze(idea) {
    if (analyzingId === idea.id) {
      return;
    }

    if (openPanel?.id === idea.id && openPanel.mode === "analysis") {
      setOpenPanel(null);
      return;
    }

    if (analyses[idea.id]?.result) {
      setOpenPanel({ id: idea.id, mode: "analysis" });
      return;
    }

    runAnalysis(idea);
  }

  async function runEnhance(idea) {
    setEnhancingId(idea.id);
    setOpenPanel({ id: idea.id, mode: "enhance" });
    setEnhancements((current) => ({
      ...current,
      [idea.id]: {
        result: current[idea.id]?.result ?? null,
        error: "",
      },
    }));

    try {
      const result = await enhanceIdea(idea);

      setEnhancements((current) => ({
        ...current,
        [idea.id]: { result, error: "" },
      }));
    } catch (enhanceError) {
      setEnhancements((current) => ({
        ...current,
        [idea.id]: {
          result: null,
          error: enhanceError.message,
        },
      }));
    } finally {
      setEnhancingId(null);
    }
  }

  function handleEnhance(idea) {
    if (enhancingId === idea.id) {
      return;
    }

    if (openPanel?.id === idea.id && openPanel.mode === "enhance") {
      setOpenPanel(null);
      return;
    }

    if (enhancements[idea.id]?.result) {
      setOpenPanel({ id: idea.id, mode: "enhance" });
      return;
    }

    runEnhance(idea);
  }

  async function runFindInvestors(idea, { refresh = false } = {}) {
    setFindingInvestorsId(idea.id);
    setOpenPanel({ id: idea.id, mode: "investors" });
    setInvestors((current) => ({
      ...current,
      [idea.id]: {
        ...current[idea.id],
        result: current[idea.id]?.result ?? null,
        error: "",
      },
    }));

    let cacheWarning = "";
    try {
      if (!refresh) {
        try {
          const cached = await loadInvestorCache(idea);
          if (cached) {
            setInvestors((current) => ({
              ...current,
              [idea.id]: { ...cached, error: "" },
            }));
            return;
          }
        } catch {
          cacheWarning =
            "Could not load saved investors. Results may not be saved between visits.";
        }
      }

      const result = await findInvestors(idea);
      if (
        result.investors.length === 0 &&
        investors[idea.id]?.result?.investors?.length
      ) {
        setInvestors((current) => ({
          ...current,
          [idea.id]: {
            ...current[idea.id],
            error:
              "The refresh found no investors. Your previous list is still shown.",
          },
        }));
        return;
      }
      let savedAt = null;
      if (result.investors.length > 0) {
        try {
          savedAt = await saveInvestorCache(idea, result);
          cacheWarning = "";
        } catch {
          cacheWarning = "Could not save these investors for your next visit.";
        }
      }
      setInvestors((current) => ({
        ...current,
        [idea.id]: { result, savedAt, outdated: false, error: cacheWarning },
      }));
    } catch (investorError) {
      setInvestors((current) => ({
        ...current,
        [idea.id]: {
          ...current[idea.id],
          result: current[idea.id]?.result ?? null,
          error: investorError.message,
        },
      }));
    } finally {
      setFindingInvestorsId(null);
    }
  }

  function handleFindInvestors(idea) {
    if (findingInvestorsId === idea.id) {
      return;
    }

    if (openPanel?.id === idea.id && openPanel.mode === "investors") {
      setOpenPanel(null);
      return;
    }

    if (investors[idea.id]?.result) {
      setOpenPanel({ id: idea.id, mode: "investors" });
      return;
    }

    runFindInvestors(idea);
  }

  async function handleApplyEnhancement(idea, enhancement) {
    setApplyingId(idea.id);
    setError("");

    try {
      if (idea.is_public) {
        const review = await reviewPublicIdeaForPublish({
          title: enhancement.enhancedTitle,
          description: enhancement.enhancedDescription,
          looking_for: idea.looking_for || "",
          moderation_status: idea.moderation_status,
          moderation_reason: idea.moderation_reason,
        });

        if (!review.allowed) {
          if (review.unavailable) setError(review.message);
          else setPublishFlags(review.flags);
          return;
        }
      }

      const updatedIdea = await updateIdea(idea.id, {
        title: enhancement.enhancedTitle,
        description: enhancement.enhancedDescription,
        lookingFor: idea.looking_for || "",
        isPublic: Boolean(idea.is_public),
        isFriendsOnly: Boolean(idea.is_friends_only),
        moderation_status: idea.moderation_status,
        moderation_reason: idea.moderation_reason,
      });

      replaceIdea(updatedIdea);
      setInvestors((current) =>
        current[idea.id]
          ? {
              ...current,
              [idea.id]: { ...current[idea.id], outdated: true },
            }
          : current,
      );
      dismissCoach(idea.id);
      setPublishFlags([]);
    } catch (applyError) {
      if (applyError.flags?.length) {
        setPublishFlags(applyError.flags);
      } else {
        setError(applyError.message);
      }
    } finally {
      setApplyingId(null);
    }
  }

  async function handleToggleVisibility(idea) {
    const nextPublic = !idea.is_public;

    if (nextPublic) {
      setCheckingPublish(true);
      setError("");

      let review;

      try {
        review = await reviewPublicIdeaForPublish(idea);
      } finally {
        setCheckingPublish(false);
      }

      if (!review.allowed) {
        if (review.unavailable) setError(review.message);
        else setPublishFlags(review.flags);
        return;
      }

      const shouldPublish = window.confirm(
        "Make this idea public on the Idea Board? Other signed-in users will be able to see it.",
      );

      if (!shouldPublish) {
        return;
      }
    }

    setError("");
    setPublishFlags([]);

    try {
      const updatedIdea = await setIdeaVisibility(idea.id, nextPublic, idea);
      replaceIdea(updatedIdea);

      if (nextPublic) {
        dismissCoach(idea.id);
      }
    } catch (toggleError) {
      if (toggleError.flags?.length) {
        setPublishFlags(toggleError.flags);
      } else {
        setError(toggleError.message);
      }
    }
  }

  const selectedAnalysis = selectedIdea ? analyses[selectedIdea.id] : null;
  const selectedEnhancement = selectedIdea
    ? enhancements[selectedIdea.id]
    : null;
  const selectedInvestors = selectedIdea ? investors[selectedIdea.id] : null;
  const showingSelectedAnalysis =
    Boolean(openPanel && selectedIdea) &&
    openPanel.id === selectedIdea.id &&
    openPanel.mode === "analysis";
  const showingSelectedEnhance =
    Boolean(openPanel && selectedIdea) &&
    openPanel.id === selectedIdea.id &&
    openPanel.mode === "enhance";
  const showingSelectedInvestors =
    Boolean(openPanel && selectedIdea) &&
    openPanel.id === selectedIdea.id &&
    openPanel.mode === "investors";
  const selectedEnhancementApplied =
    selectedEnhancement?.result &&
    selectedIdea.title === selectedEnhancement.result.enhancedTitle &&
    selectedIdea.description === selectedEnhancement.result.enhancedDescription;
  const selectedReview = selectedIdea ? reviewPublicIdea(selectedIdea) : null;
  const selectedFlagged = Boolean(
    selectedIdea?.is_public && selectedReview && !selectedReview.allowed,
  );
  const modalFlags = publishFlags.length
    ? publishFlags
    : selectedFlagged
      ? selectedReview.flags
      : [];

  return (
    <div className="ideas-page">
      <header className="page-header">
        <p className="page-kicker">Workspace</p>
        <h1>Ideas</h1>
        <p className="page-intro">
          Write the idea, then enhance it. You get a sharper version and the
          specific changes that would make it stronger. Open an idea to find
          investors who publicly back that niche. It stays private until you
          publish. Inappropriate ideas can't be published, and Disco flags why.
        </p>
      </header>

      {error && <p className="error-message">{error}</p>}

      <div className="ideas-content">
        <div className="ideas-main">
          <IdeaForm
            key={`${ideaToEdit?.id ?? "new-idea"}-${ideaToEdit?.is_public ? "public" : "private"}`}
            ideaToEdit={ideaToEdit}
            onSave={handleSave}
            onCancel={cancelEdit}
          />

          <section className="ideas-list">
            <div className="section-heading">
              <h2>Your ideas</h2>
            </div>

            {loading ? (
              <p className="empty-state">Loading ideas...</p>
            ) : (
              <IdeasTable ideas={ideas} onSelectIdea={selectIdea} />
            )}
          </section>
        </div>
        <div className="ideas-side-panels">
          <FriendsSharedIdeas />
          <FollowingFeed />
        </div>
      </div>

      {selectedIdea && (
        <IdeaDetailModal
          idea={selectedIdea}
          author="You"
          isOwner
          visibilityLabel={selectedFlagged ? "Flagged" : undefined}
          visibilityTone={selectedFlagged ? "flagged" : undefined}
          onClose={() => {
            setSelectedIdeaId(null);
            setPublishFlags([]);
          }}
        >
          {modalFlags.length > 0 && (
            <div className="idea-modal-flag">
              <PublishFlag flags={modalFlags} />
            </div>
          )}

          <div className="idea-modal-actions">
            <button
              type="button"
              className="enhance"
              onClick={() => handleEnhance(selectedIdea)}
            >
              {showingSelectedEnhance ? "Hide enhance" : "Enhance"}
            </button>
            <button type="button" onClick={() => handleAnalyze(selectedIdea)}>
              {showingSelectedAnalysis ? "Hide analysis" : "Analyze"}
            </button>
            <button
              type="button"
              onClick={() => handleFindInvestors(selectedIdea)}
            >
              {showingSelectedInvestors ? "Hide investors" : "Investors"}
            </button>
            <button type="button" onClick={() => handleEdit(selectedIdea)}>
              Edit
            </button>
            <button
              type="button"
              onClick={() => handleToggleVisibility(selectedIdea)}
              disabled={checkingPublish}
            >
              {checkingPublish
                ? "Checking..."
                : selectedIdea.is_public
                  ? "Make private"
                  : "Make public"}
            </button>
            <button
              type="button"
              className="danger"
              onClick={() => handleDelete(selectedIdea.id)}
            >
              Delete
            </button>
          </div>

          {showingSelectedAnalysis && (
            <IdeaAnalysis
              analysis={selectedAnalysis?.result}
              savedAt={selectedAnalysis?.savedAt}
              outdated={selectedAnalysis?.outdated}
              loading={analyzingId === selectedIdea.id}
              error={selectedAnalysis?.error}
              onRefresh={() => runAnalysis(selectedIdea, { refresh: true })}
            />
          )}

          {showingSelectedInvestors && (
            <IdeaInvestors
              result={selectedInvestors?.result}
              savedAt={selectedInvestors?.savedAt}
              outdated={selectedInvestors?.outdated}
              loading={findingInvestorsId === selectedIdea.id}
              error={selectedInvestors?.error}
              onRefresh={() =>
                runFindInvestors(selectedIdea, { refresh: true })
              }
            />
          )}

          {showingSelectedEnhance && (
            <div data-idea-panel={selectedIdea.id}>
              <IdeaEnhance
                enhancement={selectedEnhancement?.result}
                loading={enhancingId === selectedIdea.id}
                error={selectedEnhancement?.error}
                onRetry={() => runEnhance(selectedIdea)}
                onApply={() =>
                  handleApplyEnhancement(
                    selectedIdea,
                    selectedEnhancement.result,
                  )
                }
                applying={applyingId === selectedIdea.id}
                applied={selectedEnhancementApplied}
                note="Saved. Use the sharper version, or keep what you wrote."
              />
            </div>
          )}
        </IdeaDetailModal>
      )}
    </div>
  );
}

export default Ideas;
