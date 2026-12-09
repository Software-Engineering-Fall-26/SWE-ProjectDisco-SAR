import { supabase } from "../supabaseClient";

const profiles = new Map();
const publicProfiles = new Map();
const avatars = new Map();
let generation = 0;
const PROFILE_TTL = 30_000;
const AVATAR_TTL = 60_000;

export function clearProfileCache() {
  generation += 1;
  profiles.clear();
  publicProfiles.clear();
  avatars.clear();
}
export function getCachedOwnProfile(userId) {
  const entry = profiles.get(userId);
  return entry && entry.expires > Date.now()
    ? structuredClone(entry.value)
    : null;
}
export async function cacheOwnProfile(userId, load) {
  const cached = getCachedOwnProfile(userId);
  if (cached) return cached;
  const revision = generation;
  const value = await load();
  if (revision === generation)
    profiles.set(userId, {
      value: structuredClone(value),
      expires: Date.now() + PROFILE_TTL,
    });
  return value;
}
// Call only after checking that this profile is still public for this viewer.
export async function cachePublicProfile(userId, load) {
  const cached = publicProfiles.get(userId);
  if (cached && cached.expires > Date.now())
    return structuredClone(cached.value);
  const revision = generation;
  const value = await load();
  if (value && revision === generation)
    publicProfiles.set(userId, {
      value: structuredClone(value),
      expires: Date.now() + PROFILE_TTL,
    });
  return value;
}
export async function getCachedAvatarUrl(path) {
  if (!path) return "";
  const cached = avatars.get(path);
  if (cached && cached.expires > Date.now()) return cached.value;
  const revision = generation;
  const { data, error } = await supabase.storage
    .from("avatars")
    .createSignedUrl(path, 60 * 60);
  if (error) throw error;
  const url = new URL(data.signedUrl);
  url.searchParams.set("v", String(revision));
  const value = url.toString();
  if (revision === generation)
    avatars.set(path, { value, expires: Date.now() + AVATAR_TTL });
  return value;
}
