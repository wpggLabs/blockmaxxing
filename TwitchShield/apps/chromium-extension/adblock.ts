import { AD_BLOCK_CONSTANTS, adBlockWorkerMain } from "../../packages/core/src/adblock-worker.js";

/**
 * MAIN-world entry point.
 *
 * Runs in the page's own JavaScript context (not the isolated content-script world)
 * so it can replace the global `Worker` constructor before the Twitch player spins up
 * its HLS worker. Every worker Twitch creates is wrapped with our fetch hook, which
 * detects and removes server-side-inserted ads from the media playlist.
 */

declare const __BROWSER_TARGET__: string;

const FLAG = "__twitchShieldActive__";
const globalScope = self as unknown as Record<string, unknown>;

function buildWorkerBlob(originalUrl: string): string {
  const constantsLiteral = JSON.stringify(AD_BLOCK_CONSTANTS);
  const hookSource = adBlockWorkerMain.toString();
  const payload = [
    `const __twitchShieldConstants = ${constantsLiteral};`,
    `(${hookSource})(__twitchShieldConstants);`,
    `importScripts(${JSON.stringify(originalUrl)});`
  ].join("\n");
  return URL.createObjectURL(new Blob([payload], { type: "application/javascript" }));
}

function installWorkerHook(): void {
  if (globalScope[FLAG]) return;
  globalScope[FLAG] = true;

  const NativeWorker = self.Worker;

  const blockingEnabled = (): boolean =>
    document.documentElement.getAttribute("data-twitchshield-block") !== "off";

  class ShieldedWorker extends NativeWorker {
    constructor(scriptURL: string | URL, options?: WorkerOptions) {
      const url = scriptURL.toString();
      const isTwitchWorker = url.includes("twitch") || url.startsWith("blob:");
      if (isTwitchWorker && !url.includes("twitchShield") && blockingEnabled()) {
        try {
          super(buildWorkerBlob(url), options);
          this.addEventListener("message", (event: MessageEvent) => {
            const data = event.data as { twitchShield?: boolean; type?: string; channel?: string } | null;
            if (data?.twitchShield) {
              window.dispatchEvent(new CustomEvent("twitchshield:ad", { detail: data }));
            }
          });
          return;
        } catch {
          // Fall through to a native worker if blob construction is blocked.
        }
      }
      super(scriptURL, options);
    }
  }

  Object.defineProperty(self, "Worker", {
    configurable: true,
    writable: true,
    value: ShieldedWorker
  });
}

function boot(): void {
  if (typeof self.Worker !== "function") return;
  installWorkerHook();
  void __BROWSER_TARGET__;
}

boot();
