import assert from "node:assert/strict";
import test from "node:test";
import { parseChromeStatus, runPublish, sanitizeText } from "./publish-stores.mjs";

const BASE_ENV = {
  RELEASE_TAG: "v1.0.5",
  PUBLISH_TARGET: "chromium",
  DRY_RUN: "true",
  CWS_PUBLISHER_ID: "pub-12345",
  CWS_EXTENSION_ID: "ibkcleanjahcmbnmhogeampmhoakejfd",
  CWS_ACCESS_TOKEN: "cws-test-token-value-1234567890-abcdef1234567890abcdef123456",
  AMO_SLUG: "blockmaxxing-ad-blocker",
  AMO_JWT_ISSUER: "amo-issuer-value",
  AMO_JWT_SECRET: "amo-secret-value-1234567890-abcdef1234567890abcdef123456"
};

function jsonRes(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" }
  });
}

function textRes(body, status = 400) {
  return new Response(body, { status, headers: { "content-type": "text/plain" } });
}

test("parseChromeStatus reads nested distributionChannels per CWS API v2 schema", () => {
  const parsed = parseChromeStatus({
    publishedItemRevisionStatus: {
      state: "PUBLISHED",
      distributionChannels: [{ deployPercentage: 100, crxVersion: "1.0.3" }]
    },
    submittedItemRevisionStatus: {
      state: "PENDING_REVIEW",
      distributionChannels: [{ deployPercentage: 100, crxVersion: "1.0.5" }]
    },
    lastAsyncUploadState: "SUCCEEDED"
  });
  assert.equal(parsed.publishedState, "PUBLISHED");
  assert.deepEqual(parsed.publishedVersions, ["1.0.3"]);
  assert.equal(parsed.publishedRev, "1.0.3");
  assert.equal(parsed.submittedState, "PENDING_REVIEW");
  assert.deepEqual(parsed.submittedVersions, ["1.0.5"]);
  assert.equal(parsed.submittedRev, "1.0.5");
  assert.equal(parsed.lastAsyncUploadState, "SUCCEEDED");
});

test("sanitizeText redacts Bearer/JWT headers and long opaque tokens", () => {
  const out = sanitizeText(`Authorization: Bearer secret_short error=JWT aaa.bbb.ccc tok=${"a".repeat(60)}`);
  assert.equal(out.includes("secret_short"), false);
  assert.equal(out.includes("aaa.bbb.ccc"), false);
  assert.equal(out.includes("a".repeat(48)), false);
  assert.equal(out.includes("[REDACTED]"), true);
});

test("CWS already_in_review is idempotent and never calls upload or publish", async () => {
  const calls = [];
  const summary = await runPublish({
    env: { ...BASE_ENV, DRY_RUN: "false" },
    log: () => {},
    readFileImpl: async () => Buffer.from("zip"),
    fetchImpl: async (url, init) => {
      calls.push(`${init?.method || "GET"} ${url}`);
      return jsonRes({
        publishedItemRevisionStatus: {
          state: "PUBLISHED",
          distributionChannels: [{ deployPercentage: 100, crxVersion: "1.0.3" }]
        },
        submittedItemRevisionStatus: {
          state: "PENDING_REVIEW",
          distributionChannels: [{ deployPercentage: 100, crxVersion: "1.0.5" }]
        }
      });
    }
  });
  assert.equal(summary.results[0].status, "already_in_review");
  assert.equal(calls.length, 1);
  assert.match(calls[0], /:fetchStatus$/);
});

test("CWS already_published and already_staged skip upload and publish", async () => {
  for (const [fixture, expected] of [
    [{ publishedItemRevisionStatus: { state: "PUBLISHED", distributionChannels: [{ crxVersion: "1.0.5" }] } }, "already_published"],
    [{ submittedItemRevisionStatus: { state: "STAGED", distributionChannels: [{ crxVersion: "1.0.5" }] } }, "already_staged"]
  ]) {
    let calls = 0;
    const summary = await runPublish({
      env: { ...BASE_ENV, DRY_RUN: "false" },
      log: () => {},
      readFileImpl: async () => Buffer.from("zip"),
      fetchImpl: async () => {
        calls++;
        return jsonRes(fixture);
      }
    });
    assert.equal(summary.results[0].status, expected);
    assert.equal(calls, 1);
  }
});

test("CWS fails closed when a different version is in review on publish run", async () => {
  let calls = 0;
  await assert.rejects(
    () => runPublish({
      env: { ...BASE_ENV, RELEASE_TAG: "v1.0.6", DRY_RUN: "false" },
      log: () => {},
      readFileImpl: async () => Buffer.from("zip"),
      fetchImpl: async () => {
        calls++;
        return jsonRes({
          publishedItemRevisionStatus: { state: "PUBLISHED", distributionChannels: [{ crxVersion: "1.0.3" }] },
          submittedItemRevisionStatus: { state: "PENDING_REVIEW", distributionChannels: [{ crxVersion: "1.0.5" }] }
        });
      }
    }),
    /another submission in review.*1\.0\.5/i
  );
  assert.equal(calls, 1);

  const drySummary = await runPublish({
    env: { ...BASE_ENV, RELEASE_TAG: "v1.0.6", DRY_RUN: "true" },
    log: () => {},
    fetchImpl: async () => jsonRes({
      publishedItemRevisionStatus: { state: "PUBLISHED", distributionChannels: [{ crxVersion: "1.0.3" }] },
      submittedItemRevisionStatus: { state: "PENDING_REVIEW", distributionChannels: [{ crxVersion: "1.0.5" }] }
    })
  });
  assert.equal(drySummary.results[0].status, "in_review_other_version");
});

test("CWS polls IN_PROGRESS async upload until SUCCEEDED before calling publish", async () => {
  const calls = [];
  let statusCalls = 0;
  const summary = await runPublish({
    env: { ...BASE_ENV, DRY_RUN: "false" },
    log: () => {},
    sleep: async () => {},
    readFileImpl: async () => Buffer.from("zip"),
    uploadPollIntervalMs: 1,
    fetchImpl: async (url, init) => {
      calls.push(`${init?.method || "GET"} ${url}`);
      if (url.endsWith(":fetchStatus")) {
        statusCalls++;
        if (statusCalls === 1) {
          return jsonRes({ publishedItemRevisionStatus: { state: "PUBLISHED", distributionChannels: [{ crxVersion: "1.0.3" }] } });
        }
        return jsonRes({
          publishedItemRevisionStatus: { state: "PUBLISHED", distributionChannels: [{ crxVersion: "1.0.3" }] },
          lastAsyncUploadState: statusCalls === 2 ? "IN_PROGRESS" : "SUCCEEDED"
        });
      }
      if (url.endsWith(":upload")) {
        return jsonRes({ uploadState: "IN_PROGRESS", crxVersion: "1.0.5" });
      }
      if (url.endsWith(":publish")) {
        return jsonRes({ state: "PENDING_REVIEW" });
      }
      throw new Error(`Unexpected URL: ${url}`);
    }
  });
  assert.equal(summary.results[0].status, "submitted");
  assert.equal(statusCalls, 3);
  assert.equal(calls.filter((c) => c.endsWith(":publish")).length, 1);
});

test("CWS refuses to call publish when upload FAILS, times out, or mismatches version", async () => {
  for (const uploadBody of [
    { uploadState: "FAILED", crxVersion: "1.0.5" },
    { uploadState: "IN_PROGRESS", crxVersion: "1.0.5" },
    { uploadState: "SUCCEEDED", crxVersion: "1.0.4" }
  ]) {
    const calls = [];
    await assert.rejects(() => runPublish({
      env: { ...BASE_ENV, DRY_RUN: "false" },
      log: () => {},
      sleep: async () => {},
      maxUploadPolls: 2,
      uploadPollIntervalMs: 1,
      readFileImpl: async () => Buffer.from("zip"),
      fetchImpl: async (url) => {
        calls.push(url);
        if (url.endsWith(":fetchStatus")) {
          return jsonRes({
            publishedItemRevisionStatus: { state: "PUBLISHED", distributionChannels: [{ crxVersion: "1.0.3" }] },
            lastAsyncUploadState: "IN_PROGRESS"
          });
        }
        if (url.endsWith(":upload")) return jsonRes(uploadBody);
        if (url.endsWith(":publish")) throw new Error("publish must not be called");
        throw new Error(`Unexpected URL: ${url}`);
      }
    }));
    assert.equal(calls.some((u) => u.endsWith(":publish")), false);
  }
});

test("CWS upload NOT_UPDATEABLE race rechecks fetchStatus and returns already_in_review", async () => {
  let statusCalls = 0;
  const summary = await runPublish({
    env: { ...BASE_ENV, DRY_RUN: "false" },
    log: () => {},
    readFileImpl: async () => Buffer.from("zip"),
    fetchImpl: async (url) => {
      if (url.endsWith(":fetchStatus")) {
        statusCalls++;
        if (statusCalls === 1) {
          return jsonRes({ publishedItemRevisionStatus: { state: "PUBLISHED", distributionChannels: [{ crxVersion: "1.0.3" }] } });
        }
        return jsonRes({
          publishedItemRevisionStatus: { state: "PUBLISHED", distributionChannels: [{ crxVersion: "1.0.3" }] },
          submittedItemRevisionStatus: { state: "PENDING_REVIEW", distributionChannels: [{ crxVersion: "1.0.5" }] }
        });
      }
      if (url.endsWith(":upload")) {
        return jsonRes({ error: { status: "FAILED_PRECONDITION", details: [{ reason: "NOT_UPDATEABLE" }], message: "You may not edit or publish an item that is in review." } }, 400);
      }
      throw new Error(`Unexpected URL: ${url}`);
    }
  });
  assert.equal(summary.results[0].status, "already_in_review");
  assert.equal(summary.results[0].recoveredFromRace, true);
});

test("missing credentials, invalid tag, and invalid target fail explicitly", async () => {
  await assert.rejects(
    () => runPublish({ env: { ...BASE_ENV, CWS_ACCESS_TOKEN: "" }, log: () => {} }),
    /Missing required Chrome Web Store.*CWS_ACCESS_TOKEN/
  );
  await assert.rejects(
    () => runPublish({ env: { ...BASE_ENV, PUBLISH_TARGET: "firefox", AMO_JWT_SECRET: "" }, log: () => {} }),
    /Missing required Mozilla AMO.*AMO_JWT_SECRET/
  );
  await assert.rejects(
    () => runPublish({ env: { ...BASE_ENV, RELEASE_TAG: "main" }, log: () => {} }),
    /Invalid RELEASE_TAG/
  );
  await assert.rejects(
    () => runPublish({ env: { ...BASE_ENV, PUBLISH_TARGET: "edge" }, log: () => {} }),
    /Invalid PUBLISH_TARGET/
  );
});

test("AMO handles already_published, dry_run_ok, full upload+PATCH, and redacts errors", async () => {
  // Existing public version -> already_published without upload.
  const pubSummary = await runPublish({
    env: { ...BASE_ENV, PUBLISH_TARGET: "firefox", DRY_RUN: "false" },
    log: () => {},
    fetchImpl: async () => jsonRes({ results: [{ id: 6956383, version: "1.0.5", files: [{ status: "public" }] }] })
  });
  assert.equal(pubSummary.results[0].status, "already_published");
  assert.equal(pubSummary.results[0].existingId, 6956383);

  // Full publish path verifies multipart POST + separate release_notes PATCH.
  const steps = [];
  const subSummary = await runPublish({
    env: { ...BASE_ENV, PUBLISH_TARGET: "firefox", RELEASE_TAG: "v1.0.6", DRY_RUN: "false" },
    log: () => {},
    sleep: async () => {},
    amoPollIntervalMs: 1,
    readFileImpl: async () => Buffer.from("zip"),
    fetchImpl: async (url, init) => {
      steps.push(`${init?.method || "GET"} ${url}`);
      if (url.includes("/versions/?filter=")) return jsonRes({ results: [{ id: 6956383, version: "1.0.5", files: [{ status: "public" }] }] });
      if (url.endsWith("/addons/upload/")) return jsonRes({ uuid: "up-uuid-1", processed: false });
      if (url.endsWith("/addons/upload/up-uuid-1/")) return jsonRes({ uuid: "up-uuid-1", processed: true, valid: true });
      if (url.endsWith("/versions/")) return jsonRes({ id: 7000001, version: "1.0.6" });
      if (url.endsWith("/versions/7000001/") && init?.method === "PATCH") return jsonRes({ id: 7000001 });
      throw new Error(`Unexpected URL: ${url}`);
    }
  });
  assert.equal(subSummary.results[0].status, "submitted");
  assert.equal(steps.length, 5);

  // Error redaction ensures JWT secret/header is never leaked in thrown message.
  await assert.rejects(
    () => runPublish({
      env: { ...BASE_ENV, PUBLISH_TARGET: "firefox", DRY_RUN: "true" },
      log: () => {},
      fetchImpl: async () => textRes(`bad JWT ${"x".repeat(64)}`, 401)
    }),
    (err) => {
      assert.match(err.message, /HTTP 401/);
      assert.equal(err.message.includes("x".repeat(48)), false);
      assert.equal(err.message.includes(BASE_ENV.AMO_JWT_SECRET), false);
      return true;
    }
  );
});
