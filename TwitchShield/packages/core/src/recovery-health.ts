/**
 * Bounded recovery and reload-loop protection for page-world ad-block strategies.
 *
 * Tracks signal/reload frequency inside a sliding window so a broken strategy or Twitch
 * change cannot trigger unbounded UI overlays, mute churn, or recovery attempts.
 */
export interface RecoveryHealthOptions {
  maxEventsPerWindow?: number;
  windowMs?: number;
  cooldownMs?: number;
}

export interface SignalDecision {
  allowSideEffects: boolean;
  throttled: boolean;
  recentEvents: number;
}

export class RecoveryHealthMonitor {
  private readonly maxEventsPerWindow: number;
  private readonly windowMs: number;
  private readonly cooldownMs: number;
  private timestamps: number[] = [];
  private cooldownUntil = 0;

  constructor(options: RecoveryHealthOptions = {}) {
    this.maxEventsPerWindow = options.maxEventsPerWindow ?? 6;
    this.windowMs = options.windowMs ?? 60_000;
    this.cooldownMs = options.cooldownMs ?? 30_000;
  }

  public reset(): void {
    this.timestamps = [];
    this.cooldownUntil = 0;
  }

  public recordEngineSignal(now = Date.now()): SignalDecision {
    this.timestamps = this.timestamps.filter((ts) => now - ts <= this.windowMs);
    this.timestamps.push(now);

    if (now < this.cooldownUntil) {
      return {
        allowSideEffects: false,
        throttled: true,
        recentEvents: this.timestamps.length
      };
    }

    if (this.timestamps.length > this.maxEventsPerWindow) {
      this.cooldownUntil = now + this.cooldownMs;
      return {
        allowSideEffects: false,
        throttled: true,
        recentEvents: this.timestamps.length
      };
    }

    return {
      allowSideEffects: true,
      throttled: false,
      recentEvents: this.timestamps.length
    };
  }
}
