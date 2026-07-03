import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "TwitchShield/tests",
  testMatch: ["browser-smoke.test.ts", "live-adblock.test.ts"],
  timeout: 30_000,
  workers: 1,
  reporter: "line"
});
