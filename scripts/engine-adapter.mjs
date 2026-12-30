import { createHash } from "node:crypto";

/**
 * Contract-driven adapter for vendoring TwitchAdSolutions scripts into BlockMaxxing.
 *
 * Replaces brittle single-line string patching with explicit named contracts that
 * validate required anchors, strip userscript headers, verify no unexpected external
 * origins were introduced, and attach an indicative `twitchshield:blocked` signal.
 */

export const PINNED_UPSTREAM = {
  repo: "ryanbr/TwitchAdSolutions",
  branch: "master",
  defaultCommit: "93d5c2ba1f1a1ae07373693746cb8da65987aba0",
  defaultStrategy: "video-swap-new"
};

const ALLOWED_NON_TWITCH_HOSTS = new Set([
  "github.com",
  "dev.twitch.tv",
  "blocked-vod-ad.invalid",
  "example.com",
  "url"
]);

export const ADAPTER_CONTRACTS = {
  "video-swap-new": {
    repoPath: "video-swap-new/video-swap-new.user.js",
    versionPattern: /@version\s+([0-9.]+)/,
    requiredPatterns: [
      /ourTwitchAdSolutionsVersion\s*=\s*\d+/,
      /window\.Worker/,
      /UboReloadPlayer/,
      /UboPauseResumePlayer/,
      /UboUpdateAdBanner/
    ],
    // Handles both `reloadTwitchPlayer(false);` (v1.55) and `reloadTwitchPlayer(false, e.data.kind);` (v1.116+)
    reloadHookPattern: /(if\s*\(\s*e\.data\.key\s*==\s*'UboReloadPlayer'\s*\)\s*\{\s*\r?\n\s*reloadTwitchPlayer\(false(?:,\s*e\.data\.kind)?\);)/,
    buildHookReplacement: (match) =>
      `${match}\n                        try { window.dispatchEvent(new CustomEvent('twitchshield:blocked', { detail: { strategy: 'video-swap-new', kind: e.data.kind || 'reload' } })); } catch (err) {}`
  },
  vaft: {
    repoPath: "vaft/vaft.user.js",
    versionPattern: /@version\s+([0-9.]+)/,
    requiredPatterns: [
      /ourTwitchAdSolutionsVersion\s*=\s*\d+/,
      /window\.Worker/,
      /ReloadPlayer/,
      /PauseResumePlayer/,
      /UpdateAdBlockBanner/
    ],
    reloadHookPattern: /(\}\s*else\s*if\s*\(\s*e\.data\.key\s*==\s*'ReloadPlayer'\s*\)\s*\{\s*\r?\n\s*doTwitchPlayerTask\(false,\s*true,\s*e\.data\.kind\);)/,
    buildHookReplacement: (match) =>
      `${match}\n                        try { window.dispatchEvent(new CustomEvent('twitchshield:blocked', { detail: { strategy: 'vaft', kind: e.data.kind || 'reload' } })); } catch (err) {}`
  }
};

export function normalizeLf(text) {
  return text.replace(/\r\n/g, "\n");
}

export function sha256Hex(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

export function extractExternalHosts(source) {
  const hosts = new Set();
  for (const match of source.matchAll(/https?:\/\/([a-zA-Z0-9._-]+)/g)) {
    const host = match[1].toLowerCase();
    const isTwitch = host === "twitch.tv" || host.endsWith(".twitch.tv") || host === "ttvnw.net" || host.endsWith(".ttvnw.net") || host === "jtvnw.net" || host.endsWith(".jtvnw.net");
    if (!isTwitch && !ALLOWED_NON_TWITCH_HOSTS.has(host)) {
      hosts.add(host);
    }
  }
  return [...hosts].sort();
}

function buildBanner({ strategy, version, repo, commitSha, rawSha256 }) {
  return `/*
 * blockmaxxing ad-block engine.
 *
 * Strategy: ${strategy} (v${version})
 * Upstream: https://github.com/${repo} (commit ${commitSha})
 * Raw LF SHA-256: ${rawSha256}
 * License: MIT — see vendor/NOTICE for TwitchAdSolutions Contributors & fork attribution.
 *
 * Local modifications:
 *   1. Userscript metadata header removed.
 *   2. Dispatches an indicative 'twitchshield:blocked' window event when the engine
 *      triggers a player reload to switch streams. This is an engine reload signal,
 *      not an exact count of individual ads.
 */
`;
}

export function adaptEngineSource({ rawSource, strategy, repo = PINNED_UPSTREAM.repo, commitSha }) {
  const contract = ADAPTER_CONTRACTS[strategy];
  if (!contract) throw new Error(`Unknown engine strategy: ${strategy}`);
  if (!commitSha || !/^[0-9a-f]{40}$/i.test(commitSha)) {
    throw new Error(`A pinned 40-character commit SHA is required (received: ${commitSha})`);
  }

  const normalized = normalizeLf(rawSource);
  const rawSha256 = sha256Hex(normalized);
  const version = (normalized.match(contract.versionPattern) || [])[1] || "unknown";
  const unexpectedHosts = extractExternalHosts(normalized);
  if (unexpectedHosts.length > 0) {
    throw new Error(`Unexpected non-Twitch host(s) in upstream candidate: ${unexpectedHosts.join(", ")}`);
  }

  let body = normalized.replace(/^[\s\S]*?\/\/ ==\/UserScript==\n/, "");
  if (body === normalized) {
    throw new Error(`Userscript header end marker not found for ${strategy}`);
  }

  for (const pattern of contract.requiredPatterns) {
    if (!pattern.test(body)) {
      throw new Error(`Contract check failed for ${strategy}: missing pattern ${pattern}`);
    }
  }

  const hookMatch = body.match(contract.reloadHookPattern);
  if (!hookMatch) {
    throw new Error(`Reload hook contract anchor not found for ${strategy}`);
  }
  const patched = body.replace(contract.reloadHookPattern, contract.buildHookReplacement(hookMatch[1]));
  if (patched === body) {
    throw new Error(`Reload hook patch produced no change for ${strategy}`);
  }

  // Validate syntax cleanly without executing upstream code.
  new Function(patched);

  const output = buildBanner({ strategy, version, repo, commitSha: commitSha.toLowerCase(), rawSha256 }) + patched;
  return {
    strategy,
    version,
    repo,
    commitSha: commitSha.toLowerCase(),
    rawSha256,
    patchedSha256: sha256Hex(output),
    unexpectedHosts,
    output
  };
}
