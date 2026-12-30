import { createHash } from "node:crypto";

/**
 * Contract-driven adapter for vendoring TwitchAdSolutions scripts into BlockMaxxing.
 *
 * Replaces brittle single-line string patching with explicit named contracts that
 * validate required anchors, strip userscript headers, verify no unexpected external
 * origins were introduced, and attach an indicative `twitchshield:blocked` signal.
 */

export const PINNED_UPSTREAM = {
  repo: "Helli24/TwitchAdSolutions",
  branch: "master",
  defaultCommit: "14537d11ef6c47e1527e1ac54057a5586ab8e30b",
  defaultStrategy: "helli24-vaft"
};

const ALLOWED_NON_TWITCH_HOSTS = new Set([
  "github.com",
  "dev.twitch.tv",
  "blocked-vod-ad.invalid",
  "video-edge-...net", // Comment-only example placeholder in Helli24 vaft (v68.24.2)
  "example.com",
  "url"
]);

export const ADAPTER_CONTRACTS = {
  "helli24-vaft": {
    repo: "Helli24/TwitchAdSolutions",
    repoPath: "vaft/vaft.user.js",
    versionPattern: /@version\s+([0-9.]+)/,
    requiredPatterns: [
      /ourTwitchAdSolutionsVersion\s*=\s*\d+/,
      /window\.Worker/,
      /ReloadPlayer/,
      /PauseResumePlayer/,
      /UpdateAdBlockBanner/,
      /scope\.LiveRecordingBackup\s*=\s*false;/
    ],
    // Enable live DVR recording fallback and strip remote GitHub update checks (no non-Twitch traffic).
    postProcess: (body) => {
      let out = body.replace("scope.LiveRecordingBackup = false;", "scope.LiveRecordingBackup = true;");
      out = out.replace(
        /const UpdateCheckUrl\s*=\s*'https:\/\/raw\.githubusercontent\.com\/[^']+';/,
        "const UpdateCheckUrl = '';"
      );
      out = out.replace(/\n\s*checkForUpdate\(\);/, "\n    // remote update check disabled by blockmaxxing");
      const activeRawGh = out
        .split("\n")
        .filter((line) => line.includes("raw.githubusercontent.com") && !line.trimStart().startsWith("//") && !line.trimStart().startsWith("*"));
      if (activeRawGh.length > 0) {
        throw new Error(`Unexpected active raw.githubusercontent.com reference(s): ${activeRawGh.length}`);
      }
      return out;
    },
    allowedCommentOnlyHosts: new Set(["raw.githubusercontent.com"]),
    reloadHookPattern: /(\}\s*else\s*if\s*\(\s*e\.data\.key\s*==\s*'ReloadPlayer'\s*\)\s*\{[\s\S]{0,400}?doTwitchPlayerTask\(false,\s*true,\s*e\.data\.kind\);)/,
    buildHookReplacement: (match) =>
      `${match}\n                        try { window.dispatchEvent(new CustomEvent('twitchshield:blocked', { detail: { strategy: 'helli24-vaft', kind: e.data.kind || 'reload' } })); } catch (err) {}`
  },
  "video-swap-new": {
    repo: "ryanbr/TwitchAdSolutions",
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
    repo: "ryanbr/TwitchAdSolutions",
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

export function extractExternalHosts(source, extraAllowed = null) {
  const hosts = new Set();
  for (const match of source.matchAll(/https?:\/\/([a-zA-Z0-9._-]+)/g)) {
    const host = match[1].toLowerCase();
    const isTwitch = host === "twitch.tv" || host.endsWith(".twitch.tv") || host === "ttvnw.net" || host.endsWith(".ttvnw.net") || host === "jtvnw.net" || host.endsWith(".jtvnw.net");
    if (!isTwitch && !ALLOWED_NON_TWITCH_HOSTS.has(host) && !(extraAllowed && extraAllowed.has(host))) {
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

  let body = normalized.replace(/^[\s\S]*?\/\/ ==\/UserScript==\n/, "");
  if (body === normalized) {
    throw new Error(`Userscript header end marker not found for ${strategy}`);
  }

  for (const pattern of contract.requiredPatterns) {
    if (!pattern.test(body)) {
      throw new Error(`Contract check failed for ${strategy}: missing pattern ${pattern}`);
    }
  }

  if (typeof contract.postProcess === "function") {
    body = contract.postProcess(body);
  }

  const unexpectedHosts = extractExternalHosts(body);
  if (unexpectedHosts.length > 0) {
    throw new Error(`Unexpected non-Twitch host(s) in upstream candidate: ${unexpectedHosts.join(", ")}`);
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
