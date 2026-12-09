import { supabase } from "../supabaseClient";

async function call(name, args) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data;
}

export async function listFriends() {
  const friends = await call("list_friend_connections");

  return Promise.all(
    (friends || []).map(async (friend) => {
      let avatarUrl = "";

      if (friend.avatar_path) {
        const { data, error } = await supabase.storage
          .from("avatars")
          .createSignedUrl(friend.avatar_path, 60 * 60);

        if (!error) {
          avatarUrl = data.signedUrl;
        } else {
          console.error("Failed to load friend avatar:", error);
        }
      }

      return {
        ...friend,
        avatar_url: avatarUrl,
      };
    }),
  );
}

export const searchFriends = (query) =>
  call("search_friend_profiles", { p_query: query });

export const sendFriendRequest = (userId) =>
  call("send_friend_request", { p_recipient_id: userId });

export const respondFriendRequest = (id, accept) =>
  call("respond_friend_request", {
    p_request_id: id,
    p_accept: accept,
  });

export const removeFriendConnection = (id) =>
  call("remove_friend_connection", { p_request_id: id });
