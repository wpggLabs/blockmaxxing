import { createHmac, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

/**
 * Official store publisher for Chrome Web Store API v2 and Mozilla AMO API v5.
 * Uses only Node.js built-ins (fetch, FormData, Blob, crypto) — zero extra dependencies.
 * Never logs tokens, JWTs, secrets, or credential payloads.
 */

const VALID_TARGETS = new Set(["both", "chromium", "firefox"]);
const IN_REVIEW_STATES = new Set(["PENDING_REVIEW", "IN_REVIEW"]);
const EXPECTED_FIREFOX_ID = "blockmaxxing@local.extension";

function b64url(input) {
  return Buffer.from(input).toString("base64url");
}

function createAmoJwt(issuer, secret) {
  const iat = Math.floor(Date.now() / 1000) - 30;
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = b64url(JSON.stringify({ iss: issuer, jti: randomUUID(), iat, exp: iat + 120 }));
  const sig = createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url");
  return `${header}.${payload}.${sig}`;
}

export function sanitizeText(txt) {
  return String(txt || "")
    .replace(/\b(Bearer|JWT)\s+[^\s"']+/gi, "$1 [REDACTED]")
    .replace(/[A-Za-z0-9_-]{48,}/g, "[REDACTED]")
    .slice(0, 600);
}

async function readSafeError(res) {
  try {
    const txt = await res.text();
    const cleaned = sanitizeText(txt);
    return cleaned || "(empty body)";
  } catch {
    return "(unreadable body)";
  }
}

export function extractVersions(revisionStatus) {
  if (!revisionStatus || typeof revisionStatus !== "object") return [];
  const channels = Array.isArray(revisionStatus.distributionChannels)
    ? revisionStatus.distributionChannels
    : [];
  const versions = channels
    .map((ch) => (ch && typeof ch.crxVersion === "string" ? ch.crxVersion.trim() : ""))
    .filter(Boolean);
  if (versions.length === 0 && typeof revisionStatus.crxVersion === "string" && revisionStatus.crxVersion.trim()) {
    versions.push(revisionStatus.crxVersion.trim());
  }
  return [...new Set(versions)];
}

export function parseChromeStatus(statusData) {
  const publishedStatus = statusData?.publishedItemRevisionStatus ?? null;
  const submittedStatus = statusData?.submittedItemRevisionStatus ?? null;
  const publishedVersions = extractVersions(publishedStatus);
  const submittedVersions = extractVersions(submittedStatus);
  return {
    publishedState: typeof publishedStatus?.state === "string" ? publishedStatus.state : null,
    publishedVersions,
    publishedRev: publishedVersions[0] ?? null,
    submittedState: typeof submittedStatus?.state === "string" ? submittedStatus.state : null,
    submittedVersions,
    submittedRev: submittedVersions[0] ?? null,
    lastAsyncUploadState: typeof statusData?.lastAsyncUploadState === "string" ? statusData.lastAsyncUploadState : null
  };
}

function isInReviewError(statusCode, errorBody) {
  return statusCode === 400 && (/NOT_UPDATEABLE/i.test(errorBody) || /in review/i.test(errorBody));
}

function defaultSleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchChromeStatus({ base, authHeaders, fetchImpl }) {
  const statusRes = await fetchImpl(`${base}:fetchStatus`, { headers: authHeaders });
  if (!statusRes.ok) {
    throw new Error(`CWS fetchStatus failed (HTTP ${statusRes.status}): ${await readSafeError(statusRes)}`);
  }
  return parseChromeStatus(await statusRes.json());
}

export async function publishChrome({
  version,
  dryRun,
  cwsPublisherId,
  cwsExtensionId,
  cwsAccessToken,
  chromiumZip,
  fetchImpl = fetch,
  readFileImpl = readFile,
  sleep = defaultSleep,
  log = console.log,
  uploadPollIntervalMs = 5000,
  maxUploadPolls = 24
}) {
  const missing = [];
  if (!cwsPublisherId) missing.push("CWS_PUBLISHER_ID");
  if (!cwsExtensionId) missing.push("CWS_EXTENSION_ID");
  if (!cwsAccessToken) missing.push("CWS_ACCESS_TOKEN");
  if (missing.length > 0) {
    throw new Error(`Missing required Chrome Web Store credential(s)/config: ${missing.join(", ")}`);
  }

  const base = `https://chromewebstore.googleapis.com/v2/publishers/${encodeURIComponent(cwsPublisherId)}/items/${encodeURIComponent(cwsExtensionId)}`;
  const authHeaders = { Authorization: `Bearer ${cwsAccessToken}` };

  const status = await fetchChromeStatus({ base, authHeaders, fetchImpl });
  log(
    `CWS status: published=${status.publishedVersions.join(",") || "unknown"} ` +
    `submitted=${status.submittedVersions.join(",") || "none"} ` +
    `submittedState=${status.submittedState ?? "none"} ` +
    `lastAsyncUploadState=${status.lastAsyncUploadState ?? "none"}`
  );

  if (status.publishedVersions.includes(version)) {
    return {
      store: "chrome",
      status: "already_published",
      publishedState: status.publishedState,
      publishedVersions: status.publishedVersions,
      submittedState: status.submittedState,
      submittedVersions: status.submittedVersions
    };
  }

  if (status.submittedState && IN_REVIEW_STATES.has(status.submittedState)) {
    if (status.submittedVersions.includes(version)) {
      return {
        store: "chrome",
        status: "already_in_review",
        publishedVersions: status.publishedVersions,
        submittedState: status.submittedState,
        submittedVersions: status.submittedVersions
      };
    }
    if (dryRun) {
      return {
        store: "chrome",
        status: status.submittedVersions.length > 0 ? "in_review_other_version" : "in_review_unknown_version",
        publishedVersions: status.publishedVersions,
        submittedState: status.submittedState,
        submittedVersions: status.submittedVersions
      };
    }
    const pendingDesc = status.submittedVersions.join(", ") || "unknown";
    throw new Error(
      `CWS item already has another submission in review (${pendingDesc}, state=${status.submittedState}); refusing to upload or publish ${version}.`
    );
  }

  if (status.submittedState === "STAGED" && status.submittedVersions.includes(version)) {
    return {
      store: "chrome",
      status: "already_staged",
      publishedVersions: status.publishedVersions,
      submittedState: status.submittedState,
      submittedVersions: status.submittedVersions
    };
  }

  if (dryRun) {
    return {
      store: "chrome",
      status: "dry_run_ok",
      publishedState: status.publishedState,
      publishedVersions: status.publishedVersions,
      submittedState: status.submittedState,
      submittedVersions: status.submittedVersions,
      lastAsyncUploadState: status.lastAsyncUploadState
    };
  }

  const zipBytes = await readFileImpl(chromiumZip);
  const uploadUrl = `https://chromewebstore.googleapis.com/upload/v2/publishers/${encodeURIComponent(cwsPublisherId)}/items/${encodeURIComponent(cwsExtensionId)}:upload`;
  const uploadRes = await fetchImpl(uploadUrl, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/zip" },
    body: zipBytes
  });
  if (!uploadRes.ok) {
    const errText = await readSafeError(uploadRes);
    if (isInReviewError(uploadRes.status, errText)) {
      const recheck = await fetchChromeStatus({ base, authHeaders, fetchImpl });
      if (
        recheck.submittedState &&
        IN_REVIEW_STATES.has(recheck.submittedState) &&
        (recheck.submittedVersions.includes(version) || recheck.submittedVersions.length === 0)
      ) {
        return {
          store: "chrome",
          status: "already_in_review",
          recoveredFromRace: true,
          publishedVersions: recheck.publishedVersions,
          submittedState: recheck.submittedState,
          submittedVersions: recheck.submittedVersions
        };
      }
    }
    throw new Error(`CWS upload failed (HTTP ${uploadRes.status}): ${errText}`);
  }

  const uploadData = await uploadRes.json();
  if (typeof uploadData?.crxVersion === "string" && uploadData.crxVersion.trim() && uploadData.crxVersion.trim() !== version) {
    throw new Error(`CWS upload crxVersion mismatch: got ${uploadData.crxVersion.trim()}, expected ${version}`);
  }

  let uploadState = typeof uploadData?.uploadState === "string" ? uploadData.uploadState : "UPLOAD_STATE_UNSPECIFIED";
  log(`CWS upload state: ${uploadState}`);

  if (uploadState === "IN_PROGRESS") {
    for (let i = 0; i < maxUploadPolls; i++) {
      await sleep(uploadPollIntervalMs);
      const pollStatus = await fetchChromeStatus({ base, authHeaders, fetchImpl });
      uploadState = pollStatus.lastAsyncUploadState ?? "UPLOAD_STATE_UNSPECIFIED";
      log(`CWS async upload poll ${i + 1}/${maxUploadPolls}: ${uploadState}`);
      if (uploadState !== "IN_PROGRESS") break;
    }
  }

  if (uploadState !== "SUCCEEDED") {
    throw new Error(`CWS upload did not succeed (state=${uploadState}); refusing to publish ${version}.`);
  }

  const pubRes = await fetchImpl(`${base}:publish`, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ publishType: "DEFAULT_PUBLISH" })
  });
  if (!pubRes.ok) {
    const errText = await readSafeError(pubRes);
    if (isInReviewError(pubRes.status, errText)) {
      const recheck = await fetchChromeStatus({ base, authHeaders, fetchImpl });
      if (recheck.submittedState && IN_REVIEW_STATES.has(recheck.submittedState) && recheck.submittedVersions.includes(version)) {
        return {
          store: "chrome",
          status: "already_in_review",
          recoveredFromRace: true,
          publishedVersions: recheck.publishedVersions,
          submittedState: recheck.submittedState,
          submittedVersions: recheck.submittedVersions
        };
      }
    }
    throw new Error(`CWS publish failed (HTTP ${pubRes.status}): ${errText}`);
  }

  const pubData = await pubRes.json();
  return {
    store: "chrome",
    status: "submitted",
    state: pubData.state ?? "submitted",
    crxVersion: version
  };
}

export async function publishFirefox({
  tag,
  version,
  dryRun,
  amoSlug,
  amoJwtIssuer,
  amoJwtSecret,
  firefoxZip,
  sourceZip,
  fetchImpl = fetch,
  readFileImpl = readFile,
  sleep = defaultSleep,
  log = console.log,
  warn = console.warn,
  amoPollIntervalMs = 5000,
  maxAmoPolls = 36
}) {
  const missing = [];
  if (!amoJwtIssuer) missing.push("AMO_JWT_ISSUER");
  if (!amoJwtSecret) missing.push("AMO_JWT_SECRET");
  if (missing.length > 0) {
    throw new Error(`Missing required Mozilla AMO credential(s): ${missing.join(", ")}`);
  }

  const listRes = await fetchImpl(
    `https://addons.mozilla.org/api/v5/addons/addon/${encodeURIComponent(amoSlug)}/versions/?filter=all_with_unlisted`,
    { headers: { Authorization: `JWT ${createAmoJwt(amoJwtIssuer, amoJwtSecret)}` } }
  );
  if (!listRes.ok) {
    throw new Error(`AMO version list failed (HTTP ${listRes.status}): ${await readSafeError(listRes)}`);
  }
  const listData = await listRes.json();
  const existing = (listData.results || []).find((v) => v.version === version);
  const latest = listData.results?.[0]?.version || null;
  log(`AMO status: latest=${latest ?? "unknown"} existsForTarget=${Boolean(existing)}`);

  if (existing) {
    const fileStatuses = Array.isArray(existing.files)
      ? existing.files.map((f) => f?.status).filter(Boolean)
      : [];
    const status = fileStatuses.includes("public")
      ? "already_published"
      : fileStatuses.includes("awaiting_review")
        ? "already_in_review"
        : "duplicate_skipped";
    return { store: "firefox", status, existingId: existing.id, version, fileStatuses };
  }
  if (dryRun) {
    return { store: "firefox", status: "dry_run_ok", latest };
  }

  // Step 1: Upload and validate XPI/ZIP package (channel=listed).
  const uploadForm = new FormData();
  uploadForm.append("upload", new Blob([await readFileImpl(firefoxZip)], { type: "application/zip" }), `blockmaxxing-firefox-${version}.zip`);
  uploadForm.append("channel", "listed");
  const upRes = await fetchImpl("https://addons.mozilla.org/api/v5/addons/upload/", {
    method: "POST",
    headers: { Authorization: `JWT ${createAmoJwt(amoJwtIssuer, amoJwtSecret)}` },
    body: uploadForm
  });
  if (!upRes.ok) {
    throw new Error(`AMO upload failed (HTTP ${upRes.status}): ${await readSafeError(upRes)}`);
  }
  let upData = await upRes.json();
  const uuid = upData.uuid;
  if (!uuid) throw new Error("AMO upload response missing uuid");

  // Step 2: Poll validation until processed (max 180s by default).
  for (let i = 0; i < maxAmoPolls && !upData.processed; i++) {
    await sleep(amoPollIntervalMs);
    const pollRes = await fetchImpl(`https://addons.mozilla.org/api/v5/addons/upload/${encodeURIComponent(uuid)}/`, {
      headers: { Authorization: `JWT ${createAmoJwt(amoJwtIssuer, amoJwtSecret)}` }
    });
    if (!pollRes.ok) {
      throw new Error(`AMO upload poll failed (HTTP ${pollRes.status}): ${await readSafeError(pollRes)}`);
    }
    upData = await pollRes.json();
  }
  if (!upData.processed || !upData.valid) {
    const errors = upData.validation?.errors ?? "validation_incomplete";
    throw new Error(`AMO validation failed (processed=${upData.processed}, valid=${upData.valid}, errors=${errors})`);
  }

  // Step 3: Attach source archive + approval notes in multipart/form-data (official AMO v5 rule).
  const verForm = new FormData();
  verForm.append("upload", uuid);
  verForm.append("source", new Blob([await readFileImpl(sourceZip)], { type: "application/zip" }), `blockmaxxing-source-${tag}.zip`);
  verForm.append("approval_notes", `Build: Node 20+. Run \`npm ci && npm run build:firefox\`. Output: build/firefox/. Add-on ID: ${EXPECTED_FIREFOX_ID}. Engine provenance in TwitchShield/docs/engine-provenance.json (remote update check disabled).`);
  const verRes = await fetchImpl(`https://addons.mozilla.org/api/v5/addons/addon/${encodeURIComponent(amoSlug)}/versions/`, {
    method: "POST",
    headers: { Authorization: `JWT ${createAmoJwt(amoJwtIssuer, amoJwtSecret)}` },
    body: verForm
  });
  if (!verRes.ok) {
    throw new Error(`AMO version creation failed (HTTP ${verRes.status}): ${await readSafeError(verRes)}`);
  }
  const verData = await verRes.json();

  // Step 4: Nested release_notes cannot be parsed inside multipart; send separate JSON PATCH.
  const patchRes = await fetchImpl(`https://addons.mozilla.org/api/v5/addons/addon/${encodeURIComponent(amoSlug)}/versions/${verData.id}/`, {
    method: "PATCH",
    headers: { Authorization: `JWT ${createAmoJwt(amoJwtIssuer, amoJwtSecret)}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      release_notes: {
        "en-US": `Release ${tag}. See https://github.com/wpggLabs/blockmaxxing/releases/tag/${tag} for full notes and checksums.`
      }
    })
  });
  if (!patchRes.ok) {
    warn(`AMO release_notes PATCH returned HTTP ${patchRes.status} (version was still created)`);
  }
  return { store: "firefox", status: "submitted", versionId: verData.id, version: verData.version };
}

export async function runPublish({
  env = process.env,
  fetchImpl = fetch,
  readFileImpl = readFile,
  sleep = defaultSleep,
  log = console.log,
  warn = console.warn,
  uploadPollIntervalMs = 5000,
  maxUploadPolls = 24,
  amoPollIntervalMs = 5000,
  maxAmoPolls = 36
} = {}) {
  const tag = env.RELEASE_TAG || "";
  if (!/^v[0-9]+\.[0-9]+\.[0-9]+$/.test(tag)) {
    throw new Error(`Invalid RELEASE_TAG: ${tag}`);
  }
  const target = env.PUBLISH_TARGET || "both";
  if (!VALID_TARGETS.has(target)) {
    throw new Error(`Invalid PUBLISH_TARGET: ${target} (expected both, chromium, or firefox)`);
  }
  const version = tag.slice(1);
  const dryRun = env.DRY_RUN !== "false";

  const results = [];
  if (target === "both" || target === "chromium") {
    results.push(await publishChrome({
      version,
      dryRun,
      cwsPublisherId: env.CWS_PUBLISHER_ID || "",
      cwsExtensionId: env.CWS_EXTENSION_ID || "ibkcleanjahcmbnmhogeampmhoakejfd",
      cwsAccessToken: env.CWS_ACCESS_TOKEN || "",
      chromiumZip: resolve(env.CHROMIUM_ZIP || "artifacts/blockmaxxing-chromium.zip"),
      fetchImpl,
      readFileImpl,
      sleep,
      log,
      uploadPollIntervalMs,
      maxUploadPolls
    }));
  }
  if (target === "both" || target === "firefox") {
    results.push(await publishFirefox({
      tag,
      version,
      dryRun,
      amoSlug: env.AMO_SLUG || "blockmaxxing-ad-blocker",
      amoJwtIssuer: env.AMO_JWT_ISSUER || "",
      amoJwtSecret: env.AMO_JWT_SECRET || "",
      firefoxZip: resolve(env.FIREFOX_ZIP || "artifacts/blockmaxxing-firefox.zip"),
      sourceZip: resolve(env.SOURCE_ZIP || `artifacts/blockmaxxing-source-${tag}.zip`),
      fetchImpl,
      readFileImpl,
      sleep,
      log,
      warn,
      amoPollIntervalMs,
      maxAmoPolls
    }));
  }

  const summary = { tag, dryRun, results };
  log(JSON.stringify(summary, null, 2));
  return summary;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  runPublish().catch((err) => {
    console.error(String(err?.message || err));
    process.exit(1);
  });
}
