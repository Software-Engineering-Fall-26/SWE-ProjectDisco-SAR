export const SESSION_LIFETIME_MS = 60 * 60 * 1000;
const DEADLINE_KEY = "disco-session-deadline";

export function getSessionDeadline(storage, userId, now = Date.now()) {
  let saved;
  try {
    saved = JSON.parse(storage.getItem(DEADLINE_KEY) || "null");
  } catch {
    saved = null;
  }
  if (saved?.userId === userId && Number.isFinite(saved.deadline))
    return saved.deadline;
  const deadline = now + SESSION_LIFETIME_MS;
  storage.setItem(DEADLINE_KEY, JSON.stringify({ userId, deadline }));
  return deadline;
}

export function clearSessionDeadline(storage) {
  storage.removeItem(DEADLINE_KEY);
}
