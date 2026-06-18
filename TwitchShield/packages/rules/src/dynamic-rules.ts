/**
 * TwitchShield Declarative Matching Rules
 * Houses static regexes, parameters, and telemetry scripts to discard.
 */

export const AD_DOMAINS = [
  "*://*.doubleclick.net/*",
  "*://*.amazon-adsystem.com/*",
  "*://*.twitch.tv/api/video/ads*",
  "*://partner.googleadservices.com/*",
  "*://*.googlesyndication.com/*",
  "*://imasdk.googleapis.com/*",
  "*://*.amazon-adsystem.com/e/dtb/*",
  "*://ads.pubmatic.com/*",
  "*://*.fastclick.net/*",
  "*://*.scorecardresearch.com/*"
];

export const TELEMETRY_ENDPOINTS = [
  "https://stats.twitch.tv",
  "https://analytics.twitch.tv",
  "https://telemetry.twitch.tv",
  "https://kibana.twitch.tv",
  "https://logs.twitch.tv",
  "https://countess.twitch.tv",
  "https://vtb.twitch.tv",
  "https://api.twitch.tv/api/viewer/token"
];

export const ADVANCED_AD_PATTERNS = [
  {pattern: "ad_sign", description: "Cryptographic signature verifying ad delivery payload"},
  {pattern: "preroll", description: "Flag designating a pre-roll ad trigger sequence"},
  {pattern: "midroll", description: "Flag designating mid-stream commercial slot"},
  {pattern: "play_ad", description: "Direct command query to initiate client-side ad player rendering"},
  {pattern: "uuid=", description: "Unique client UUID tracked for personalized ad performance"},
  {pattern: "client_ads", description: "Marker payload containing client platform configurations for monetization"},
  {pattern: "ad_debug", description: "Query diagnostic flags to trace ad-server connection health"}
];

export const DOM_AD_SELECTORS = [
  "[data-a-target=\"video-ad-label\"]",
  "[data-a-target=\"video-ad-countdown\"]",
  ".video-ad-label",
  ".video-ad-countdown",
  "[data-a-target=\"player-overlay-ad\"]",
  "[data-a-target=\"companion-ad-container\"]"
];

export interface BlockRule {
  id: number;
  priority: number;
  urlFilter: string;
  resourceTypes: string[];
}

/**
 * Returns dynamic rules formulated for Manifest V3 declarativeNetRequest
 */
export function getDeclarativeRules(): BlockRule[] {
  return [
    {
      id: 1,
      priority: 1,
      urlFilter: "||amazon-adsystem.com^",
      resourceTypes: ["xmlhttprequest", "sub_frame"]
    },
    {
      id: 2,
      priority: 1,
      urlFilter: "||twitch.tv/api/video/ads*",
      resourceTypes: ["xmlhttprequest"]
    },
    {
      id: 3,
      priority: 1,
      urlFilter: "||telemetry.twitch.tv^",
      resourceTypes: ["xmlhttprequest"]
    },
    {
      id: 4,
      priority: 1,
      urlFilter: "||stats.twitch.tv^",
      resourceTypes: ["xmlhttprequest"]
    },
    {
      id: 5,
      priority: 2,
      urlFilter: "||doubleclick.net^",
      resourceTypes: ["xmlhttprequest", "sub_frame", "script"]
    },
    {
      id: 6,
      priority: 2,
      urlFilter: "||imasdk.googleapis.com^",
      resourceTypes: ["script"]
    },
    {
      id: 7,
      priority: 1,
      urlFilter: "||countess.twitch.tv^",
      resourceTypes: ["xmlhttprequest"]
    },
    {
      id: 8,
      priority: 1,
      urlFilter: "||googlesyndication.com^",
      resourceTypes: ["script", "sub_frame"]
    }
  ];
}

/**
 * Heuristics-based Advanced Ad Detection Engine
 * Evaluates network requests, stream playlist timing/structural anomalies,
 * and DOM/VBR observable behaviors to accurately flag SSAI ads.
 */
export class AdvancedAdDetectionEngine {
  /**
   * Analyzes an incoming network request URL for ad markers, tracking IDs, or blacked patterns.
   */
  public static analyzeNetworkRequest(url: string, headers?: Record<string, string>): {
    isAd: boolean;
    confidence: number;
    reason: string;
  } {
    const normalizedUrl = url.toLowerCase();

    // Check against standard ad domains
    for (const adDomain of AD_DOMAINS) {
      const sanitized = adDomain.replace(/\*/g, "").replace(/\?/g, "");
      if (sanitized && normalizedUrl.includes(sanitized)) {
        return {
          isAd: true,
          confidence: 0.95,
          reason: `Request matches blacklisted ad distribution network: ${adDomain}`
        };
      }
    }

    // Check against tracking endpoints
    for (const endpoint of TELEMETRY_ENDPOINTS) {
      if (normalizedUrl.includes(endpoint.toLowerCase())) {
        return {
          isAd: true,
          confidence: 0.90,
          reason: `Request targets active telemetry or metric aggregation endpoint: ${endpoint}`
        };
      }
    }

    // Query Parameter Signature Inspection (Timing & metadata leaks)
    for (const pattern of ADVANCED_AD_PATTERNS) {
      if (normalizedUrl.includes(pattern.pattern.toLowerCase())) {
        return {
          isAd: true,
          confidence: 0.85,
          reason: `Identified dynamic ad parameter signature: "${pattern.pattern}" (${pattern.description})`
        };
      }
    }

    // Check specialized custom headers indicative of ad servers
    if (headers) {
      const adHeaders = ["x-advertiser", "x-ad-block", "x-twitch-ad", "x-ima-version"];
      for (const header of adHeaders) {
        if (headers[header] || headers[header.toLowerCase()]) {
          return {
            isAd: true,
            confidence: 0.92,
            reason: `Found specialized ad server signaling header: "${header}"`
          };
        }
      }
    }

    return { isAd: false, confidence: 0, reason: "No ad attributes detected in network headers or path." };
  }

  /**
   * Analyzes dynamic HLS m3u8 playlist manifest structures for Timing Anomalies.
   * SSAI ads show segment duration drift and high discontinuity frequency.
   */
  public static analyzePlaylistManifest(m3u8Content: string, targetDuration: number = 4.0): {
    isAd: boolean;
    confidence: number;
    anomalies: string[];
  } {
    const anomalies: string[] = [];
    let isAd = false;
    let confidenceSum = 0;

    // 1. Scan for custom proprietary ad tags inserted by server-side compilers
    if (m3u8Content.includes("#EXT-X-TWITCH-PRE-ROLL") || m3u8Content.includes("#EXT-X-TWITCH-MID-ROLL")) {
      anomalies.push("Proprietary Twitch SSAI ad metadata metadata tag identified (#EXT-X-TWITCH-*-ROLL)");
      isAd = true;
      confidenceSum += 0.98;
    }

    if (m3u8Content.includes("#EXT-X-AD") || m3u8Content.includes("#EXT-X-AD-BEGIN")) {
      anomalies.push("Standard server-side ad injection token found (#EXT-X-AD)");
      isAd = true;
      confidenceSum += 0.95;
    }

    // 2. Timing Anomaly: Discontinuity Density
    // Frequent '#EXT-X-DISCONTINUITY' directives signal switches between the live broadcast and local ad pods.
    const discontinuities = (m3u8Content.match(/#EXT-X-DISCONTINUITY/g) || []).length;
    if (discountinutiesCountCheck(discontinuities)) {
      anomalies.push(`Excessive discontinuity switches found (${discontinuities} in single manifest window). High likelihood of ad pod splice.`);
      isAd = true;
      confidenceSum += 0.40;
    }

    // Helper to evaluate count
    function discountinutiesCountCheck(count: number): boolean {
      return count >= 2;
    }

    // 3. Timing Anomaly: Segment Duration Variance
    // Standard stream chunks possess highly uniform durations (e.g. exactly 4.000s or 6.000s).
    // SSAI ad segments are frequently spliced at odd duration intervals to pad exact spot limits (e.g. 1.000s, 2.333s).
    const extinfLines = m3u8Content.match(/#EXTINF:([0-9.]+)/g) || [];
    if (extinfLines.length > 0) {
      let abnormalDurations = 0;
      let nonUniformVariance = false;
      const durations: number[] = [];

      for (const line of extinfLines) {
        const match = line.match(/#EXTINF:([0-9.]+)/);
        if (match && match[1]) {
          const duration = parseFloat(match[1]);
          durations.push(duration);

          // Check for extremely short chunks or chunks deviating from expected container standard
          if (duration < 2.0 && duration !== targetDuration) {
            abnormalDurations++;
          }
        }
      }

      // Check for custom math distribution (non-uniform durations)
      if (durations.length > 1) {
        const uniqueDurations = new Set(durations);
        if (uniqueDurations.size > 2) {
          nonUniformVariance = true;
        }
      }

      if (abnormalDurations >= 2) {
        anomalies.push(`Timing Drift: Spliced segments detected with abnormal durations (< 2.0s). Count: ${abnormalDurations}`);
        isAd = true;
        confidenceSum += 0.35;
      }

      if (nonUniformVariance) {
        anomalies.push("Segment Duration Variance: Inconsistent chunk sizes found within the media playlist sequence.");
        isAd = true;
        confidenceSum += 0.25;
      }
    }

    return {
      isAd: isAd || confidenceSum >= 0.5,
      confidence: Math.min(0.99, confidenceSum),
      anomalies
    };
  }

  /**
   * Evaluates client-side state indicators like layout modifications, resolution downgrades,
   * and DOM status codes for ad signals.
   */
  public static detectObservableAnomalies(state: {
    resolution: string;
    isMuted: boolean;
    playbackRate: number;
    domSelectorsPresent: string[];
  }): {
    isAd: boolean;
    confidence: number;
    actionRecommended: string;
  } {
    let adDetected = false;
    let confidence = 0;
    let action = "monitor";

    // 1. Direct overlay indicators
    if (state.domSelectorsPresent.length > 0) {
      adDetected = true;
      confidence = 0.99;
      action = "mute_and_scale_down";
      return { isAd: adDetected, confidence, actionRecommended: action };
    }

    // 2. Structural/Anomalous Downgrade Checks
    // If the stream was set to 1080p, but suddenly shifts to 360p or 480p and is accompanied by unprompted mute state,
    // this mimics the ad-block defensive system feedback.
    if ((state.resolution === "360p" || state.resolution === "480p") && state.isMuted) {
      adDetected = true;
      confidence = 0.75;
      action = "verify_hls_manifest";
    }

    return {
      isAd: adDetected,
      confidence,
      actionRecommended: action
    };
  }
}
