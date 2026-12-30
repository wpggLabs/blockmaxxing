/**
 * Accept only HTTPS proxy endpoints without credentials, query strings, or fragments.
 */
export function isAllowedProxyUrl(value: string): boolean {
  if (typeof value !== "string") return false;
  const normalized = value.trim();
  if (!normalized || normalized.includes("?") || normalized.includes("#")) return false;

  try {
    const url = new URL(normalized);
    if (!url.hostname || url.username || url.password || url.search || url.hash) return false;
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

export function normalizeProxyUrl(value: string): string | null {
  if (!isAllowedProxyUrl(value)) return null;
  return value.trim().replace(/\/+$/, "");
}
