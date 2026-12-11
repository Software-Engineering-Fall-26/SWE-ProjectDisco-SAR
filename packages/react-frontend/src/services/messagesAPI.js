import { supabase } from "../supabaseClient";

async function fetchVisibleMemberships(userId) {
  const { data: myMemberships, error: membershipError } = await supabase
    .from("conversation_members")
    .select("conversation_id, history_cleared_at")
    .eq("user_id", userId)
    .is("deleted_at", null);

  if (membershipError) throw membershipError;
  return myMemberships ?? [];
}

async function fetchConversationRecords(conversationIds) {
  const { data: conversations, error: conversationError } = await supabase
    .from("conversations")
    .select("*")
    .in("id", conversationIds)
    .order("created_at", { ascending: false });

  if (conversationError) throw conversationError;
  return conversations ?? [];
}

async function fetchConversationMembers(conversationIds) {
  const { data: memberships, error: membersError } = await supabase
    .from("conversation_members")
    .select("conversation_id, user_id, joined_at")
    .in("conversation_id", conversationIds);

  if (membersError) throw membersError;
  return memberships ?? [];
}

async function fetchMemberProfiles(userIds) {
  if (!userIds.length) return [];
  const { data, error: profilesError } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_path")
    .in("id", userIds);

  if (profilesError) throw profilesError;
  return data ?? [];
}

export function assembleConversations(
  conversations,
  memberships,
  profiles,
  myMemberships,
) {
  // Index once so large inboxes do not repeatedly scan all members and profiles.
  const profilesById = new Map(
    profiles.map((profile) => [profile.id, profile]),
  );
  const membersByConversation = new Map();
  for (const member of memberships) {
    const group = membersByConversation.get(member.conversation_id) ?? [];
    group.push({
      ...member,
      profile: profilesById.get(member.user_id) ?? null,
    });
    membersByConversation.set(member.conversation_id, group);
  }
  const membershipsByConversation = new Map(
    myMemberships.map((member) => [member.conversation_id, member]),
  );

  return conversations.map((conversation) => ({
    ...conversation,
    historyClearedAt:
      membershipsByConversation.get(conversation.id)?.history_cleared_at ??
      null,
    members: membersByConversation.get(conversation.id) ?? [],
  }));
}

export async function fetchConversations(userId) {
  if (!userId) return [];
  const myMemberships = await fetchVisibleMemberships(userId);
  const conversationIds = [
    ...new Set(myMemberships.map((row) => row.conversation_id)),
  ];
  if (!conversationIds.length) return [];
  const [conversations, memberships] = await Promise.all([
    fetchConversationRecords(conversationIds),
    fetchConversationMembers(conversationIds),
  ]);
  const profiles = await fetchMemberProfiles([
    ...new Set(memberships.map((member) => member.user_id)),
  ]);
  return assembleConversations(
    conversations,
    memberships,
    profiles,
    myMemberships,
  );
}

export async function fetchMessages(conversationId, historyClearedAt = null) {
  let query = supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId);
  if (historyClearedAt) query = query.gt("created_at", historyClearedAt);
  const { data, error } = await query.order("created_at", { ascending: true });

  if (error) throw error;

  return data;
}

export async function sendMessage(conversationId, senderId, content) {
  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: senderId,
      content: content.trim(),
    })
    .select()
    .single();

  if (error) throw error;

  return data;
}

export function subscribeToMessages(conversationId, onMessageReceived) {
  const channel = supabase
    .channel(`messages-${conversationId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `conversation_id=eq.${conversationId}`,
      },
      (payload) => onMessageReceived(payload.new),
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

function laterTimestamp(first, second) {
  if (!first) return second || null;
  if (!second) return first;

  const firstTime = Date.parse(first);
  const secondTime = Date.parse(second);

  if (Number.isNaN(firstTime)) return second;
  if (Number.isNaN(secondTime)) return first;

  return firstTime >= secondTime ? first : second;
}

export async function fetchUnreadCounts(userId, readAtOverrides = {}) {
  if (!userId) return {};

  const { data: memberships, error: memberError } = await supabase
    .from("conversation_members")
    .select("conversation_id, last_read_at, joined_at")
    .eq("user_id", userId)
    .is("deleted_at", null);

  if (memberError) throw memberError;

  const counts = {};

  await Promise.all(
    (memberships ?? []).map(async (membership) => {
      let query = supabase
        .from("messages")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("conversation_id", membership.conversation_id)
        .neq("sender_id", userId);

      const since =
        laterTimestamp(
          membership.last_read_at,
          readAtOverrides[membership.conversation_id],
        ) || membership.joined_at;

      if (since) {
        query = query.gt("created_at", since);
      }

      const { count, error } = await query;

      if (error) throw error;

      counts[membership.conversation_id] = count || 0;
    }),
  );

  return counts;
}

export async function markConversationRead(conversationId) {
  const { error } = await supabase.rpc("mark_conversation_read", {
    p_conversation_id: conversationId,
  });

  if (error) throw error;
}

export async function deleteConversationForCurrentUser(conversationId) {
  const { error } = await supabase.rpc("delete_conversation_for_current_user", {
    p_conversation_id: conversationId,
  });

  if (error) throw error;
}

export function subscribeToUnreadMessages(conversationIds, onNewMessage) {
  if (!conversationIds.length) {
    return () => {};
  }

  const channels = conversationIds.map((conversationId) =>
    supabase
      .channel(`unread-${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        onNewMessage,
      )
      .subscribe(),
  );

  return () => {
    channels.forEach((channel) => {
      supabase.removeChannel(channel);
    });
  };
}
