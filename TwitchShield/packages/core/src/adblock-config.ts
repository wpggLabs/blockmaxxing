/**
 * Ad-block signature configuration — the single place to patch when Twitch changes.
 *
 * Twitch periodically rotates the values that ad blockers depend on (the persisted
 * GraphQL query hash, the player types that avoid mid-rolls, the ad marker string).
 * Keeping them all here means a fix is a one-file, one-commit change with no logic
 * edits. We deliberately do NOT fetch this config from a remote server: that would
 * add a backend, a tracking vector, and a supply-chain risk, all of which violate the
 * project's local-only, no-telemetry guarantees. Updating ships as a normal release.
 */

export interface AdBlockConfig {
  /** Bump when any value below changes, so diagnostics can record which ruleset ran. */
  signatureVersion: number;
  /** Public Twitch web client id sent with every player request. */
  clientId: string;
  /** Substring Twitch stitches into the playlist around inserted ads. */
  adSignifier: string;
  /** Additional markers that indicate a stitched ad segment. */
  adMarkers: string[];
  /** Player types requested for a clean stream, tried in order. */
  playerTypes: string[];
  /** Persisted-query hash for the PlaybackAccessToken GraphQL operation. */
  accessTokenHash: string;
  /** GraphQL endpoint. */
  gqlUrl: string;
  /** Usher (playlist) host. */
  usherHost: string;
}

export const AD_BLOCK_CONFIG: AdBlockConfig = {
  signatureVersion: 1,
  clientId: "kimne78kx3ncx6brgo4mv6wki5h1ko",
  adSignifier: "stitched",
  adMarkers: ["stitched-ad", "twitch-stitched-ad", "Amazon", "midroll"],
  playerTypes: ["picture-by-picture", "autoplay"],
  accessTokenHash: "0828119ded1c13477966434e15800ff57ddacf13ba1911c129dc2200705b0712",
  gqlUrl: "https://gql.twitch.tv/gql",
  usherHost: "usher.ttvnw.net"
};
