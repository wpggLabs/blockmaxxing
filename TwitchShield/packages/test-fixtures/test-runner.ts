import { ProtectionMode, ExtensionSettings } from "../core/src/types";

export interface MockTwitchPlayerState {
  isPlaying: boolean;
  isAdPlaying: boolean;
  volume: number; // 0 to 1
  isMuted: boolean;
  quality: string; // "1080p", "720p", "360p"
  playbackStalled: boolean;
}

export class MockTwitchStream {
  public state: MockTwitchPlayerState;
  private settings: ExtensionSettings;
  private logs: string[] = [];

  constructor(settings: ExtensionSettings) {
    this.settings = settings;
    this.state = {
      isPlaying: true,
      isAdPlaying: false,
      volume: 0.8,
      isMuted: false,
      quality: "1080p",
      playbackStalled: false
    };
  }

  public enableAd(adDurationMs: number): Promise<void> {
    this.state.isAdPlaying = true;
    this.logs.push(`Ad triggered at ${new Date().toISOString()}`);

    // If protective action is enabled
    if (this.settings.enabled) {
      if (this.settings.muteDuringAds) {
        this.state.isMuted = true;
        this.logs.push("TwitchShield Action: Stream muted in response to ad");
      }
      if (this.settings.lowQualityDuringAds) {
        this.state.quality = "360p";
        this.logs.push("TwitchShield Action: Stream quality lowered to bypass network congestion");
      }
    }

    return new Promise((resolve) => {
      setTimeout(() => {
        this.disableAd();
        resolve();
      }, adDurationMs);
    });
  }

  public disableAd() {
    this.state.isAdPlaying = false;
    this.state.isMuted = false;
    this.state.quality = "1080p";
    this.logs.push(`Ad ended. Player state restored.`);
  }

  public triggerStall() {
    this.state.playbackStalled = true;
    this.logs.push("Player error 3000 / WebGL black screen");
    
    if (this.settings.enabled && this.settings.autoRecoveryEnabled) {
      this.state.playbackStalled = false; // recovery
      this.logs.push("TwitchShield Action: Stream reboot triggered automatically to clear error state");
    }
  }

  public getLogs(): string[] {
    return this.logs;
  }
}
