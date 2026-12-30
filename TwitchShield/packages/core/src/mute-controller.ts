export interface MuteTarget {
  muted: boolean;
}

export interface MuteTimerApi {
  setTimeout: (cb: () => void, ms: number) => number;
  clearTimeout: (id: number) => void;
}

/**
 * Manages temporary mute-through-ad state without losing the user's original mute preference.
 *
 * Fixes BM-05: repeated ad-block signals within the mute window must NOT overwrite the saved
 * `previouslyMuted` flag with `true` (the extension's own mute), which previously left the
 * player permanently muted. Also respects manual user mute/unmute actions mid-window.
 */
export class MuteController {
  private target: MuteTarget | null = null;
  private previouslyMuted: boolean | null = null;
  private timerId: number | null = null;
  private extensionAppliedMute = false;
  private readonly durationMs: number;
  private readonly timers: MuteTimerApi;

  constructor(durationMs = 4000, timers?: MuteTimerApi) {
    this.durationMs = durationMs;
    this.timers = timers ?? {
      setTimeout: (cb, ms) => window.setTimeout(cb, ms),
      clearTimeout: (id) => window.clearTimeout(id)
    };
  }

  public bind(target: MuteTarget | null): void {
    if (target === this.target) return;
    this.restoreAndClear();
    this.target = target;
  }

  public trigger(enabled: boolean): void {
    if (!enabled || !this.target) return;

    if (this.timerId === null) {
      this.previouslyMuted = this.target.muted;
      this.target.muted = true;
      this.extensionAppliedMute = true;
    } else {
      this.timers.clearTimeout(this.timerId);
    }

    this.timerId = this.timers.setTimeout(() => {
      this.timerId = null;
      const wasMuted = this.previouslyMuted;
      this.previouslyMuted = null;
      this.extensionAppliedMute = false;
      if (this.target && wasMuted === false) {
        this.target.muted = false;
      }
    }, this.durationMs);
  }

  /**
   * Call when the video element emits `volumechange`. If the user manually unmuted or muted
   * while an extension mute window is active, stop fighting the user's explicit choice.
   */
  public onUserVolumeChange(): void {
    if (!this.target || this.timerId === null) return;
    if (this.extensionAppliedMute) {
      this.extensionAppliedMute = false;
      return;
    }
    // User toggled mute manually during the window: keep their new state and cancel auto-restore.
    this.timers.clearTimeout(this.timerId);
    this.timerId = null;
    this.previouslyMuted = null;
  }

  public restoreAndClear(): void {
    if (this.timerId !== null) {
      this.timers.clearTimeout(this.timerId);
      this.timerId = null;
    }
    const wasMuted = this.previouslyMuted;
    this.previouslyMuted = null;
    this.extensionAppliedMute = false;
    if (this.target && wasMuted === false) {
      this.target.muted = false;
    }
  }

  public isActive(): boolean {
    return this.timerId !== null;
  }
}
