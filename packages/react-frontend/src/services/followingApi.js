import { supabase } from "../supabaseClient";
import { getPublicIdeas } from "./ideasAPi";

async function rpc(name, args) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data;
}

export const getFollowStatus = (userId) =>
  rpc("follow_status", { p_user_id: userId });
export const setFollow = (userId, follow) =>
  rpc("set_follow", { p_user_id: userId, p_follow: follow });
export async function getFollowingIdeas() {
  const ids = await rpc("following_ids");
  if (!ids?.length) return [];
  return (
    await getPublicIdeas({ userIds: ids.map((item) => item.user_id) })
  ).slice(0, 20);
}
