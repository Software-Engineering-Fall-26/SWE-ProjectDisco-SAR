import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  fetchMessages,
  sendMessage,
  subscribeToMessages,
} from "../services/messagesAPI";

function mergeMessages(...lists) {
  const unique = new Map();
  for (const message of lists.flat()) unique.set(message.id, message);
  return [...unique.values()].sort(
    (a, b) => new Date(a.created_at) - new Date(b.created_at),
  );
}

export function useConversationMessages({
  conversationId,
  historyClearedAt,
  userId,
  onIncoming,
}) {
  const key = conversationId
    ? `${conversationId}|${historyClearedAt || ""}`
    : null;
  const currentKey = useRef(key);
  const incomingRef = useRef(onIncoming);
  useLayoutEffect(() => {
    currentKey.current = key;
    incomingRef.current = onIncoming;
  }, [key, onIncoming]);
  const [state, setState] = useState({ key: null, messages: [], error: "" });
  const [sendingKey, setSendingKey] = useState(null);
  const pendingSend = useRef(new Set());
  const pendingLoad = useRef(null);

  useEffect(() => {
    if (!conversationId) return undefined;
    let active = true;
    let pending = [];
    pendingLoad.current = { key, messages: pending };
    const accept = (message) =>
      (!message.conversation_id ||
        message.conversation_id === conversationId) &&
      (!historyClearedAt ||
        new Date(message.created_at) > new Date(historyClearedAt));
    const unsubscribe = subscribeToMessages(conversationId, (message) => {
      if (!active || currentKey.current !== key || !accept(message)) return;
      if (pending !== null) pending.push(message);
      else {
        setState((current) =>
          current.key === key
            ? {
                ...current,
                messages: mergeMessages(current.messages, [message]),
              }
            : current,
        );
        if (message.sender_id !== userId) incomingRef.current?.(conversationId);
      }
    });
    async function load() {
      try {
        const fetched = await fetchMessages(conversationId, historyClearedAt);
        if (!active || currentKey.current !== key) return;
        const arrived = pending;
        pending = null;
        if (pendingLoad.current?.key === key) pendingLoad.current = null;
        setState({
          key,
          messages: mergeMessages((fetched || []).filter(accept), arrived),
          error: "",
        });
      } catch {
        if (!active || currentKey.current !== key) return;
        const arrived = pending;
        pending = null;
        if (pendingLoad.current?.key === key) pendingLoad.current = null;
        setState({
          key,
          messages: mergeMessages(arrived),
          error: "Unable to load messages.",
        });
      }
    }
    load();
    return () => {
      active = false;
      if (pendingLoad.current?.key === key) pendingLoad.current = null;
      unsubscribe();
    };
  }, [conversationId, historyClearedAt, key, userId]);

  const send = useCallback(
    async (content) => {
      const text = content.trim();
      if (!text || !conversationId || !userId || pendingSend.current.has(key))
        return false;
      pendingSend.current.add(key);
      setSendingKey(key);
      try {
        const message = await sendMessage(conversationId, userId, text);
        if (currentKey.current !== key) return false;
        if (message && pendingLoad.current?.key === key)
          pendingLoad.current.messages.push(message);
        else if (message)
          setState((current) =>
            current.key === key
              ? {
                  ...current,
                  messages: mergeMessages(current.messages, [message]),
                  error: "",
                }
              : current,
          );
        return true;
      } catch {
        if (currentKey.current === key)
          setState((current) =>
            current.key === key
              ? { ...current, error: "Could not send your message." }
              : { key, messages: [], error: "Could not send your message." },
          );
        return false;
      } finally {
        pendingSend.current.delete(key);
        setSendingKey((current) => (current === key ? null : current));
      }
    },
    [conversationId, key, userId],
  );

  return {
    messages: state.key === key ? state.messages : [],
    loadingMessages: Boolean(key && state.key !== key),
    messageError: state.key === key ? state.error : "",
    sending: sendingKey === key && Boolean(key),
    send,
  };
}
