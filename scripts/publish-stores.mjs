import { createHmac, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

/**
 * Official store publisher for Chrome Web Store API v2 and Mozilla AMO API v5.
 * Uses only Node.js built-ins (fetch, FormData, Blob, crypto) — zero extra dependencies.
 * Never logs tokens, JWTs, secrets, or credential payloads.
 */

const TAG = process.env.RELEASE_TAG || "";
const VERSION = TAG.replace(/^v/, "");
const TARGET = process.env.PUBLISH_TARGET || "both"; // both | chromium | firefox
const DRY_RUN = process.env.DRY_RUN !== "false";

const CWS_PUBLISHER_ID = process.env.CWS_PUBLISHER_ID || "";
const CWS_EXTENSION_ID = process.env.CWS_EXTENSION_ID || "ibkcleanjahcmbnmhogeampmhoakejfd";
const CWS_ACCESS_TOKEN = process.env.CWS_ACCESS_TOKEN || "";

const AMO_SLUG = process.env.AMO_SLUG || "blockmaxxing-ad-blocker";
const AMO_JWT_ISSUER = process.env.AMO_JWT_ISSUER || "";
const AMO_JWT_SECRET = process.env.AMO_JWT_SECRET || "";

const CHROMIUM_ZIP = resolve(process.env.CHROMIUM_ZIP || "artifacts/blockmaxxing-chromium.zip");
const FIREFOX_ZIP = resolve(process.env.FIREFOX_ZIP || "artifacts/blockmaxxing-firefox.zip");
const SOURCE_ZIP = resolve(process.env.SOURCE_ZIP || `artifacts/blockmaxxing-source-${TAG}.zip`);

function b64url(input) {
  return Buffer.from(input).toString("base64url");
}

function createAmoJwt() {
  const iat = Math.floor(Date.now() / 1000) - 30;
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = b64url(JSON.stringify({ iss: AMO_JWT_ISSUER, jti: randomUUID(), iat, exp: iat + 120 }));
  const sig = createHmac("sha256", AMO_JWT_SECRET).update(`${header}.${payload}`).digest("base64url");
  return `${header}.${payload}.${sig}`;
}

async function readSafeError(res) {
  try {
    const txt = await res.text();
    const cleaned = txt.replace(/[A-Za-z0-9_-]{48,}/g, "[REDACTED]").slice(0, 600);
    return cleaned || "(empty body)";
  } catch {
    return "(unreadable body)";
  }
}

async function publishChrome() {
  if (!CWS_ACCESS_TOKEN || !CWS_PUBLISHER_ID) {
    return { store: "chrome", status: "skipped", reason: "Missing CWS_ACCESS_TOKEN or CWS_PUBLISHER_ID" };
  }
  const base = `https://chromewebstore.googleapis.com/v2/publishers/${encodeURIComponent(CWS_PUBLISHER_ID)}/items/${encodeURIComponent(CWS_EXTENSION_ID)}`;
  const authHeaders = { Authorization: `Bearer ${CWS_ACCESS_TOKEN}` };

  const statusRes = await fetch(`${base}:fetchStatus`, { headers: authHeaders });
  if (!statusRes.ok) {
    throw new Error(`CWS fetchStatus failed (HTTP ${statusRes.status}): ${await readSafeError(statusRes)}`);
  }
  const statusData = await statusRes.json();
  const publishedRev = statusData.publishedItemRevisionStatus?.distributionChannels?.[0]?.crxVersion || null;
  const submittedRev = statusData.submittedItemRevisionStatus?.crxVersion || null;
  console.log(`CWS status: published=${publishedRev ?? "unknown"} submitted=${submittedRev ?? "none"}`);

  if (publishedRev === VERSION || submittedRev === VERSION) {
    return { store: "chrome", status: "duplicate_skipped", publishedRev, submittedRev };
  }
  if (DRY_RUN) {
    return { store: "chrome", status: "dry_run_ok", publishedRev, submittedRev };
  }

  const zipBytes = await readFile(CHROMIUM_ZIP);
  const uploadUrl = `https://chromewebstore.googleapis.com/upload/v2/publishers/${encodeURIComponent(CWS_PUBLISHER_ID)}/items/${encodeURIComponent(CWS_EXTENSION_ID)}:upload`;
  const uploadRes = await fetch(uploadUrl, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/zip" },
    body: zipBytes
  });
  if (!uploadRes.ok) {
    throw new Error(`CWS upload failed (HTTP ${uploadRes.status}): ${await readSafeError(uploadRes)}`);
  }
  const uploadData = await uploadRes.json();
  console.log(`CWS upload state: ${uploadData.uploadState ?? "ok"}`);

  const pubRes = await fetch(`${base}:publish`, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ publishType: "DEFAULT_PUBLISH" })
  });
  if (!pubRes.ok) {
    throw new Error(`CWS publish failed (HTTP ${pubRes.status}): ${await readSafeError(pubRes)}`);
  }
  const pubData = await pubRes.json();
  return { store: "chrome", status: "submitted", state: pubData.state ?? "submitted", crxVersion: VERSION };
}

async function publishFirefox() {
  if (!AMO_JWT_ISSUER || !AMO_JWT_SECRET) {
    return { store: "firefox", status: "skipped", reason: "Missing AMO_JWT_ISSUER or AMO_JWT_SECRET" };
  }
  const listRes = await fetch(`https://addons.mozilla.org/api/v5/addons/addon/${encodeURIComponent(AMO_SLUG)}/versions/?filter=all_with_unlisted`, {
    headers: { Authorization: `JWT ${createAmoJwt()}` }
  });
  if (!listRes.ok) {
    throw new Error(`AMO version list failed (HTTP ${listRes.status})`);
  }
  const listData = await listRes.json();
  const existing = (listData.results || []).find((v) => v.version === VERSION);
  const latest = listData.results?.[0]?.version || null;
  console.log(`AMO status: latest=${latest ?? "unknown"} existsForTarget=${Boolean(existing)}`);

  if (existing) {
    return { store: "firefox", status: "duplicate_skipped", existingId: existing.id, version: VERSION };
  }
  if (DRY_RUN) {
    return { store: "firefox", status: "dry_run_ok", latest };
  }

  // Step 1: Upload and validate XPI/ZIP package (channel=listed).
  const uploadForm = new FormData();
  uploadForm.append("upload", new Blob([await readFile(FIREFOX_ZIP)], { type: "application/zip" }), `blockmaxxing-firefox-${VERSION}.zip`);
  uploadForm.append("channel", "listed");
  const upRes = await fetch("https://addons.mozilla.org/api/v5/addons/upload/", {
    method: "POST",
    headers: { Authorization: `JWT ${createAmoJwt()}` },
    body: uploadForm
  });
  if (!upRes.ok) {
    throw new Error(`AMO upload failed (HTTP ${upRes.status})`);
  }
  let upData = await upRes.json();
  const uuid = upData.uuid;
  if (!uuid) throw new Error("AMO upload response missing uuid");

  // Step 2: Poll validation until processed (max 180s).
  for (let i = 0; i < 36 && !upData.processed; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    const pollRes = await fetch(`https://addons.mozilla.org/api/v5/addons/upload/${encodeURIComponent(uuid)}/`, {
      headers: { Authorization: `JWT ${createAmoJwt()}` }
    });
    if (!pollRes.ok) throw new Error(`AMO upload poll failed (HTTP ${pollRes.status})`);
    upData = await pollRes.json();
  }
  if (!upData.processed || !upData.valid) {
    const errors = upData.validation?.errors ?? "validation_incomplete";
    throw new Error(`AMO validation failed (processed=${upData.processed}, valid=${upData.valid}, errors=${errors})`);
  }

  // Step 3: Attach source archive + approval notes in multipart/form-data (official AMO v5 rule).
  const verForm = new FormData();
  verForm.append("upload", uuid);
  verForm.append("source", new Blob([await readFile(SOURCE_ZIP)], { type: "application/zip" }), `blockmaxxing-source-${TAG}.zip`);
  verForm.append("approval_notes", "Build: Node 20+. Run `npm ci && npm run build:firefox`. Output: build/firefox/. Engine provenance in TwitchShield/docs/engine-provenance.json (remote update check disabled).");
  const verRes = await fetch(`https://addons.mozilla.org/api/v5/addons/addon/${encodeURIComponent(AMO_SLUG)}/versions/`, {
    method: "POST",
    headers: { Authorization: `JWT ${createAmoJwt()}` },
    body: verForm
  });
  if (!verRes.ok) {
    throw new Error(`AMO version creation failed (HTTP ${verRes.status}): ${await readSafeError(verRes)}`);
  }
  const verData = await verRes.json();

  // Step 4: Nested release_notes cannot be parsed inside multipart; send separate JSON PATCH.
  const patchRes = await fetch(`https://addons.mozilla.org/api/v5/addons/addon/${encodeURIComponent(AMO_SLUG)}/versions/${verData.id}/`, {
    method: "PATCH",
    headers: { Authorization: `JWT ${createAmoJwt()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      release_notes: {
        "en-US": `Release ${TAG}. See https://github.com/wpggLabs/blockmaxxing/releases/tag/${TAG} for full notes and checksums.`
      }
    })
  });
  if (!patchRes.ok) {
    console.warn(`AMO release_notes PATCH returned HTTP ${patchRes.status} (version was still created)`);
  }
  return { store: "firefox", status: "submitted", versionId: verData.id, version: verData.version };
}

async function main() {
  if (!/^v[0-9]+\.[0-9]+\.[0-9]+$/.test(TAG)) {
    throw new Error(`Invalid RELEASE_TAG: ${TAG}`);
  }
  const results = [];
  if (TARGET === "both" || TARGET === "chromium") results.push(await publishChrome());
  if (TARGET === "both" || TARGET === "firefox") results.push(await publishFirefox());
  console.log(JSON.stringify({ tag: TAG, dryRun: DRY_RUN, results }, null, 2));
}

main().catch((err) => {
  console.error(String(err.message || err));
  process.exit(1);
});
