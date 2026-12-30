/*
 * blockmaxxing — experimental proxy engine (opt-in).
 *
 * When the user enables the proxy mode and supplies a luminous-ttv-compatible HTTPS proxy
 * URL, this reroutes matching Twitch HLS channel-playlist requests through that proxy. It is
 * injected INSTEAD of the bundled client-side engine, and reads its URL from the script query.
 *
 * If the proxy responds with an error or the request fails, the original Twitch request is
 * retried; the built-in engine is NOT activated, so ads may not be blocked. Twitch's CSP may
 * also block proxy requests. A successful proxy fetch emits an indicative engine signal.
 */
(function () {
  "use strict";

  function isAllowedProxyUrl(value) {
    try {
      if (!value || /[?#]/.test(value)) return false;
      var url = new URL(value);
      if (!url.hostname || url.username || url.password || url.search || url.hash) return false;
      return url.protocol === "https:";
    } catch (e) {
      return false;
    }
  }

  var PROXY = "";
  try {
    PROXY = new URL(document.currentScript.src).searchParams.get("proxy") || "";
  } catch (e) { /* no-op */ }
  if (!isAllowedProxyUrl(PROXY)) return;
  PROXY = PROXY.replace(/\/+$/, "");

  // Worker-scope hook: stringified and injected into the Twitch player worker.
  function workerProxyHook(proxyUrl) {
    var realFetch = fetch;
    self.fetch = function (input, init) {
      var url = typeof input === "string" ? input : (input && input.url) || String(input);
      var m = /usher\.ttvnw\.net\/api\/channel\/hls\/([a-z0-9_]+)\.m3u8/i.exec(url);
      if (m) {
        var channel = m[1].toLowerCase();
        return realFetch(proxyUrl + "/live/" + channel)
          .then(function (res) {
            if (res && res.ok) {
              try { self.postMessage({ blockmaxxingProxyBlocked: true }); } catch (e) { /* no-op */ }
              return res;
            }
            return realFetch(input, init);
          })
          .catch(function () { return realFetch(input, init); });
      }
      return realFetch(input, init);
    };
  }

  var NativeWorker = self.Worker;
  function WrappedWorker(scriptURL, options) {
    var url = String(scriptURL);
    if (url.indexOf("blob:") === 0 || url.indexOf("twitch") !== -1) {
      try {
        var payload =
          "(" + workerProxyHook.toString() + ")(" + JSON.stringify(proxyUrl()) + ");" +
          "importScripts(" + JSON.stringify(url) + ");";
        var blobUrl = URL.createObjectURL(new Blob([payload], { type: "application/javascript" }));
        var w = new NativeWorker(blobUrl, options);
        w.addEventListener("message", function (e) {
          if (e && e.data && e.data.blockmaxxingProxyBlocked) {
            window.dispatchEvent(new CustomEvent("twitchshield:blocked"));
          }
        });
        return w;
      } catch (e) { /* fall through to native */ }
    }
    return new NativeWorker(scriptURL, options);
  }
  function proxyUrl() { return PROXY; }
  WrappedWorker.prototype = NativeWorker.prototype;
  Object.defineProperty(self, "Worker", { configurable: true, writable: true, value: WrappedWorker });
})();
