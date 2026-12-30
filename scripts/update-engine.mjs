import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { ADAPTER_CONTRACTS, PINNED_UPSTREAM, adaptEngineSource, normalizeLf, sha256Hex } from "./engine-adapter.mjs";

/**
 * Check or update the vendored TwitchAdSolutions engine using pinned commit SHAs.
 *
 * Modes:
 *   node scripts/update-engine.mjs --check [--strategy video-swap-new|vaft]
 *     Read-only: queries upstream default branch head commit, verifies adapter contract,
 *     and prints JSON metadata (never modifies repository files).
 *
 *   node scripts/update-engine.mjs --commit <40-hex-sha> [--strategy video-swap-new|vaft]
 *     Fetches the explicitly pinned commit SHA, verifies contract + syntax + host allowlist,
 *     writes both browser targets and TwitchShield/docs/engine-provenance.json.
 *
 * Mutable branch pulls without an explicit SHA or review are disallowed.
 */

const TARGETS = [
  "TwitchShield/apps/chromium-extension/vendor/twitch-adblock-engine.js",
  "TwitchShield/apps/firefox-extension/vendor/twitch-adblock-engine.js"
];
const PROVENANCE_PATH = "TwitchShield/docs/engine-provenance.json";

function parseArgs(argv) {
  const args = { check: false, commit: null, strategy: PINNED_UPSTREAM.defaultStrategy };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--check") args.check = true;
    else if (argv[i] === "--commit" && argv[i + 1]) args.commit = argv[++i];
    else if (argv[i] === "--strategy" && argv[i + 1]) args.strategy = argv[++i];
  }
  return args;
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { Accept: "application/vnd.github+json", "User-Agent": "blockmaxxing-updater" } });
  if (!res.ok) throw new Error(`GitHub API fetch failed (${res.status}): ${url}`);
  return res.json();
}

async function fetchRaw(repo, commitSha, repoPath) {
  const url = `https://raw.githubusercontent.com/${repo}/${commitSha}/${repoPath}`;
  const res = await fetch(url, { headers: { "User-Agent": "blockmaxxing-updater" } });
  if (!res.ok) throw new Error(`Raw upstream fetch failed (${res.status}): ${url}`);
  return res.text();
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const contract = ADAPTER_CONTRACTS[args.strategy];
  if (!contract) throw new Error(`Unknown strategy: ${args.strategy}`);

  const repo = contract.repo || PINNED_UPSTREAM.repo;
  if (args.check) {
    const repoInfo = await fetchJson(`https://api.github.com/repos/${repo}`);
    const head = await fetchJson(`https://api.github.com/repos/${repo}/commits/${repoInfo.default_branch}`);
    const commitSha = head.sha;
    const rawSource = await fetchRaw(repo, commitSha, contract.repoPath);
    const adapted = adaptEngineSource({ rawSource, strategy: args.strategy, repo, commitSha });

    let current = {};
    try {
      current = JSON.parse(await readFile(resolve(PROVENANCE_PATH), "utf8"));
    } catch { /* no provenance file yet */ }

    const report = {
      repo,
      archived: Boolean(repoInfo.archived),
      strategy: args.strategy,
      upstreamCommit: adapted.commitSha,
      upstreamDate: head.commit?.author?.date ?? null,
      upstreamVersion: adapted.version,
      rawSha256: adapted.rawSha256,
      patchedSha256: adapted.patchedSha256,
      currentCommit: current.commitSha ?? null,
      currentVersion: current.version ?? null,
      currentPatchedSha256: current.patchedSha256 ?? null,
      updateAvailable: current.commitSha !== adapted.commitSha || current.patchedSha256 !== adapted.patchedSha256,
      contractOk: true
    };
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  const commitSha = args.commit;
  if (!commitSha || !/^[0-9a-f]{40}$/i.test(commitSha)) {
    throw new Error("Refusing unpinned update. Pass --check (read-only) or --commit <40-hex-sha>.");
  }

  const rawSource = await fetchRaw(repo, commitSha, contract.repoPath);
  const adapted = adaptEngineSource({ rawSource, strategy: args.strategy, repo, commitSha });

  let changed = false;
  for (const target of TARGETS) {
    const abs = resolve(target);
    const prev = await readFile(abs, "utf8").then(normalizeLf).catch(() => "");
    if (prev !== adapted.output) {
      await writeFile(abs, adapted.output, "utf8");
      changed = true;
    }
  }

  const provenance = {
    strategy: adapted.strategy,
    version: adapted.version,
    upstreamRepo: `https://github.com/${repo}`,
    upstreamPath: contract.repoPath,
    commitSha: adapted.commitSha,
    license: "MIT",
    rawSha256: adapted.rawSha256,
    patchedSha256: adapted.patchedSha256,
    adapter: "scripts/engine-adapter.mjs",
    verifiedTargetsSha256: sha256Hex(adapted.output)
  };
  await writeFile(resolve(PROVENANCE_PATH), JSON.stringify(provenance, null, 2) + "\n", "utf8");

  console.log(`${adapted.strategy} v${adapted.version} @ ${adapted.commitSha}`);
  console.log(changed ? "engine updated" : "engine already matches pinned commit");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
