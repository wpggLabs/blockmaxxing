/**
 * Self-contained page-world proxy injector executed via `scripting.executeScript({ world: "MAIN" })`.
 *
 * Security invariants (BM-06, BM-14, BM-23):
 * - NEVER loaded from `web_accessible_resources` or a page-controlled URL query parameter.
 * - Background service worker authorizes and passes `proxyUrl` directly from extension storage.
 * - Uses plain `function` declarations (never `const fn = function()`) so bundlers like esbuild/tsx
 *   do not inject `__name()` helpers that would break `scripting.executeScript({ func })` serialization.
 */
export function installProxyEngine(rawProxyUrl: string): boolean {
  const win = window as unknown as { __blockmaxxingProxyInstalled?: boolean };
  if (win.__blockmaxxingProxyInstalled) return false;

  let proxy = "";
  try {
    if (typeof rawProxyUrl !== "string") return false;
    const trimmed = rawProxyUrl.trim();
    if (!trimmed || trimmed.includes("?") || trimmed.includes("#")) return false;
    const parsed = new URL(trimmed);
    if (!parsed.hostname || parsed.username || parsed.password || parsed.search || parsed.hash) return false;
    if (parsed.protocol !== "https:") return false;
    proxy = trimmed.replace(/\/+$/, "");
  } catch {
    return false;
  }

  win.__blockmaxxingProxyInstalled = true;

  function workerProxyHook(proxyBaseUrl: string): void {
    const realFetch = fetch;
    self.fetch = function (input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
      const url = typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : (input && typeof input.url === "string" ? input.url : String(input));
      const match = /usher\.ttvnw\.net\/api\/(?:v2\/)?channel\/hls\/([a-z0-9_]+)\.m3u8/i.exec(url);
      if (match) {
        const channel = match[1].toLowerCase();
        return realFetch(proxyBaseUrl + "/live/" + channel, {
          credentials: "omit",
          referrerPolicy: "no-referrer"
        })
          .then(function (res) {
            if (res && res.ok) {
              try { self.postMessage({ blockmaxxingProxyBlocked: true }); } catch { /* ignore */ }
              return res;
            }
            return realFetch(input, init);
          })
          .catch(function () {
            return realFetch(input, init);
          });
      }
      return realFetch(input, init);
    };
  }

  const NativeWorker = self.Worker;
  function WrappedWorker(this: Worker, scriptURL: string | URL, options?: WorkerOptions): Worker {
    const url = String(scriptURL);
    const isModule = options && options.type === "module";
    if (!isModule && (url.indexOf("blob:") === 0 || url.indexOf("twitch") !== -1)) {
      let blobUrl = "";
      try {
        const payload =
          "(" + workerProxyHook.toString() + ")(" + JSON.stringify(proxy) + ");" +
          "importScripts(" + JSON.stringify(url) + ");";
        blobUrl = URL.createObjectURL(new Blob([payload], { type: "application/javascript" }));
        const worker = new NativeWorker(blobUrl, options);
        worker.addEventListener("message", function (event: MessageEvent) {
          if (event && event.data && event.data.blockmaxxingProxyBlocked === true) {
            event.stopImmediatePropagation();
            window.dispatchEvent(new CustomEvent("twitchshield:blocked"));
          }
        });
        setTimeout(() => {
          try { URL.revokeObjectURL(blobUrl); } catch { /* ignore */ }
        }, 10_000);
        return worker;
      } catch {
        if (blobUrl) {
          try { URL.revokeObjectURL(blobUrl); } catch { /* ignore */ }
        }
      }
    }
    return new NativeWorker(scriptURL, options);
  }

  WrappedWorker.prototype = NativeWorker.prototype;
  Object.defineProperty(self, "Worker", { configurable: true, writable: true, value: WrappedWorker });
  return true;
}
