import { supabase } from "../supabaseClient";

function snapshot(idea) {
  return {
    idea_title: idea.title,
    idea_description: idea.description,
    idea_looking_for: idea.looking_for || idea.lookingFor || "",
  };
}

export async function loadInvestorCache(idea) {
  const { data, error } = await supabase
    .from("idea_investor_cache")
    .select("idea_title, idea_description, idea_looking_for, result, saved_at")
    .eq("idea_id", idea.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (
    !data ||
    !Array.isArray(data.result?.investors) ||
    data.result.investors.length === 0
  )
    return null;
  const current = snapshot(idea);
  return {
    result: data.result,
    savedAt: data.saved_at,
    outdated: Object.keys(current).some((key) => current[key] !== data[key]),
  };
}

export async function saveInvestorCache(idea, result) {
  const savedAt = new Date().toISOString();
  const { error } = await supabase.from("idea_investor_cache").upsert(
    {
      idea_id: idea.id,
      ...snapshot(idea),
      result,
      saved_at: savedAt,
    },
    { onConflict: "idea_id" },
  );
  if (error) throw new Error(error.message);
  return savedAt;
}
