import { supabase } from "../supabaseClient";

const snapshot = (idea) => ({
  idea_title: idea.title,
  idea_description: idea.description,
  idea_looking_for: idea.looking_for || idea.lookingFor || "",
});
export function validAnalysis(result) {
  return (
    result &&
    ["feasibility", "uniqueness", "quality"].every(
      (key) =>
        Number.isFinite(result[key]?.score) &&
        result[key].score >= 1 &&
        result[key].score <= 10 &&
        typeof result[key].summary === "string" &&
        result[key].summary.trim(),
    ) &&
    ["strengths", "weaknesses", "suggestions"].every(
      (key) =>
        Array.isArray(result[key]) &&
        result[key].length > 0 &&
        result[key].every((item) => typeof item === "string"),
    )
  );
}

export async function loadAnalysisCache(idea) {
  const { data, error } = await supabase
    .from("idea_analysis_cache")
    .select("idea_title, idea_description, idea_looking_for, result, saved_at")
    .eq("idea_id", idea.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data || !validAnalysis(data.result)) return null;
  const current = snapshot(idea);
  return {
    result: data.result,
    savedAt: data.saved_at,
    outdated: Object.keys(current).some((key) => current[key] !== data[key]),
  };
}

export async function saveAnalysisCache(idea, result) {
  if (!validAnalysis(result))
    throw new Error("The analysis was incomplete. Please try again.");
  const savedAt = new Date().toISOString();
  const { error } = await supabase
    .from("idea_analysis_cache")
    .upsert(
      { idea_id: idea.id, ...snapshot(idea), result, saved_at: savedAt },
      { onConflict: "idea_id" },
    );
  if (error) throw new Error(error.message);
  return savedAt;
}
