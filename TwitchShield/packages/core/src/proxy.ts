/**
 * Accept only HTTPS proxy endpoints. Even localhost HTTP is rejected because the
 * proxy engine is a web-accessible resource that a Twitch page can try to inject.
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
