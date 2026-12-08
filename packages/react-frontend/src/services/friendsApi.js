import { supabase } from "../supabaseClient";

async function call(name, args) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data;
}

export const listFriends = () => call("list_friend_connections");
export const searchFriends = (query) =>
  call("search_friend_profiles", { p_query: query });
export const sendFriendRequest = (userId) =>
  call("send_friend_request", { p_recipient_id: userId });
export const respondFriendRequest = (id, accept) =>
  call("respond_friend_request", { p_request_id: id, p_accept: accept });
export const removeFriendConnection = (id) =>
  call("remove_friend_connection", { p_request_id: id });
