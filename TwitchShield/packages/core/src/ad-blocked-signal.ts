export interface RuntimeMessageSender {
  id?: string;
  frameId?: number;
  url?: string;
  tab?: { id?: number };
}

/**
 * Accept an "ad blocked" report only from this extension's own content script running
 * on a Twitch page.
 *
 * This is deliberately structural. It does NOT compare the report against page state:
 * Twitch is a single-page app, so the frame URL legitimately drifts from what the content
 * script saw at load, and the manifest uses all_frames, so embedded player frames
 * (player.twitch.tv) are real senders too. Rejecting either would silently stop the counter.
 *
 * It also cannot authenticate the page-world `twitchshield:blocked` DOM event that triggers
 * the report: any script running on the same Twitch page can dispatch it, in Chrome and in
 * Firefox. Treat the resulting counts as indicative, not authoritative.
 */
export function isTrustedAdBlockedSignal(sender: RuntimeMessageSender, extensionId: string | undefined): boolean {
  if (!extensionId || sender.id !== extensionId || typeof sender.tab?.id !== "number" || !sender.url) {
    return false;
  }

  try {
    const url = new URL(sender.url);
    const hostname = url.hostname.toLowerCase();
    return url.protocol === "https:" && (hostname === "twitch.tv" || hostname.endsWith(".twitch.tv"));
  } catch {
    return false;
  }
}
