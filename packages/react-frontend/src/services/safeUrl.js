export function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    if (
      (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username &&
      !url.password
    ) {
      return url.href;
    }
  } catch {
    return "";
  }
  return "";
}

export function safeLinkedInUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return "";
  const url = new URL(safe);
  return url.protocol === "https:" &&
    (url.hostname === "linkedin.com" || url.hostname.endsWith(".linkedin.com"))
    ? url.href
    : "";
}
