import { supabase } from "../supabaseClient";
import { getPublicIdeas } from "./ideasAPi";
import { cachePublicProfile, getCachedAvatarUrl } from "./profileCache";

const PROFILE_FIELDS = "id, display_name, description, topics, avatar_path";

function requireSupabase() {
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }
}

async function getAvatarUrl(avatarPath) {
  if (!avatarPath) {
    return "";
  }

  return getCachedAvatarUrl(avatarPath);
}

export async function fetchPublicMember(userId) {
  requireSupabase();

  // Recheck access on every visit before using any cached profile data.
  const { data: visible, error: visibilityError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .eq("is_public", true)
    .maybeSingle();
  if (visibilityError) throw visibilityError;
  if (!visible) return null;

  const profile = await cachePublicProfile(userId, async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select(PROFILE_FIELDS)
      .eq("id", userId)
      .eq("is_public", true)
      .maybeSingle();
    if (error) throw error;
    return data;
  });

  if (!profile) {
    return null;
  }

  const ideas = await getPublicIdeas({ userId });

  const avatarUrl = await getAvatarUrl(profile.avatar_path);

  return {
    profile: { ...profile, topics: profile.topics ?? [] },
    avatarUrl,
    ideas: ideas ?? [],
  };
}

export async function fetchPublicLinkedInAccount(userId) {
  requireSupabase();

  const { data, error } = await supabase
    .from("social_accounts")
    .select("provider, display_name, profile_url")
    .eq("user_id", userId)
    .eq("provider", "linkedin")
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}
