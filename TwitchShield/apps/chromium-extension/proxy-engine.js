/*
 * blockmaxxing — experimental proxy engine (opt-in).
 *
 * When the user enables the proxy fallback and supplies a luminous-ttv-compatible proxy
 * URL, this reroutes the Twitch HLS master-playlist request (usher.ttvnw.net) through the
 * proxy, which returns an ad-free playlist. It is injected INSTEAD of the bundled
 * client-side engine, and reads its proxy URL from its own <script src> query string.
 *
 * Fails safe: on any proxy error it falls back to Twitch's normal request, so enabling it
 * can never leave the player worse off than an unproxied fetch. It may be blocked by the
 * page's connect-src CSP on some Twitch pages — hence "experimental".
 */
(function () {
  "use strict";

  var PROXY = "";
  try {
    PROXY = (new URL(document.currentScript.src).searchParams.get("proxy") || "").replace(/\/+$/, "");
  } catch (e) { /* no-op */ }
  if (!PROXY) return;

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
