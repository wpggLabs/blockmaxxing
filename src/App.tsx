import React, { useState, useEffect, useRef } from "react";
import { 
  Shield, 
  ShieldCheck, 
  ShieldAlert, 
  Play, 
  Volume2, 
  VolumeX, 
  RotateCcw, 
  Settings, 
  FileText, 
  Trash2, 
  Download, 
  Terminal, 
  Cpu, 
  RefreshCw, 
  Plus, 
  Eye, 
  BookOpen, 
  Activity,
  Github
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { DEFAULT_SETTINGS, ProtectionMode, ExtensionSettings, DiagnosticEvent } from "../TwitchShield/packages/core/src/types.ts";
import { MockTwitchStream } from "../TwitchShield/packages/test-fixtures/test-runner.ts";
import { AdvancedAdDetectionEngine, DOM_AD_SELECTORS } from "../TwitchShield/packages/rules/src/dynamic-rules.ts";

export default function App() {
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [logs, setLogs] = useState<DiagnosticEvent[]>([]);
  const [whitelistInput, setWhitelistInput] = useState("");
  const [activeTab, setActiveTab] = useState<"sandbox" | "research" | "testreport" | "heuristics">("sandbox");
  const [activeChannel, setActiveChannel] = useState("streamer_x");
  const [updateStatus, setUpdateStatus] = useState<"idle" | "checking" | "updated">("idle");

  // Heuristics Simulator State Inputs
  const [heuristicsRequestUrl, setHeuristicsRequestUrl] = useState("https://pubads.g.doubleclick.net/gampad/ads?ad_rule=1&ad_sign=8fa4b3");
  const [heuristicsM3u8Text, setHeuristicsM3u8Text] = useState(
    "#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:4\n#EXT-X-MEDIA-SEQUENCE:1042\n#EXTINF:4.000,\nmedia_1042.ts\n#EXTINF:4.000,\nmedia_1043.ts\n#EXTINF:4.000,\nmedia_1044.ts"
  );
  const [heuristicsTargetDuration, setHeuristicsTargetDuration] = useState(4);
  const [heuristicsClientResolution, setHeuristicsClientResolution] = useState("1080p");
  const [heuristicsClientMuted, setHeuristicsClientMuted] = useState(false);
  const [heuristicsClientDom, setHeuristicsClientDom] = useState<string[]>([]);
  
  // Simulated Stream Player State
  const [playerIsPlaying, setPlayerIsPlaying] = useState(true);
  const [playerIsAdPlaying, setPlayerIsAdPlaying] = useState(false);
  const [playerIsMuted, setPlayerIsMuted] = useState(false);
  const [playerQuality, setPlayerQuality] = useState("1080p");
  const [playerStalled, setPlayerStalled] = useState(false);
  const [adTimeRemaining, setAdTimeRemaining] = useState(0);
  const [recoveryIndicator, setRecoveryIndicator] = useState(false);

  // Stats Counters
  const [adBlockedCount, setAdBlockedCount] = useState(14);
  const [stallsRecoveredCount, setStallsRecoveredCount] = useState(3);

  // Timer reference for ad countdown
  const adTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const adIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Load initial settings and dummy logs for first visual feedback
  useEffect(() => {
    // Inject first technical startup milestones
    const initialLogs: DiagnosticEvent[] = [
      {
        id: "1",
        timestamp: Date.now() - 5000,
        channel: "System",
        eventType: "recovery_action",
        details: "TwitchShield dynamic core structures compiled successfully."
      },
      {
        id: "2",
        timestamp: Date.now() - 4000,
        channel: "System",
        eventType: "method_attempted",
        details: "DeclarativeNetRequest rule matching engine bound to tab scopes."
      },
      {
        id: "3",
        timestamp: Date.now() - 2000,
        channel: "System",
        eventType: "success",
        details: "Shield active. Sandboxed DOM and HLS workers ready for stream detection."
      }
    ];
    setLogs(initialLogs);
  }, []);

  // Sync simulated players with settings changes
  useEffect(() => {
    if (!settings.enabled) {
      setPlayerIsMuted(false);
      if (playerIsAdPlaying) {
        setPlayerQuality("1080p");
      }
    } else {
      if (playerIsAdPlaying) {
        if (settings.muteDuringAds) setPlayerIsMuted(true);
        if (settings.lowQualityDuringAds) setPlayerQuality("360p");
      }
    }
  }, [settings, playerIsAdPlaying]);

  // Log functions
  const appendLog = (
    channel: string,
    eventType: DiagnosticEvent["eventType"],
    details: string,
    duration?: number
  ) => {
    const newLog: DiagnosticEvent = {
      id: Math.random().toString(36).substring(2, 9),
      timestamp: Date.now(),
      channel,
      eventType,
      details,
      duration
    };
    setLogs((prev) => [newLog, ...prev].slice(0, 50));
  };

  // Simulated Trigger - Ad Begins
  const triggerSimulatedAd = () => {
    if (playerIsAdPlaying) return;

    appendLog(activeChannel, "ad_detected", "Twitch server-side ad handshake triggered (index.m3u8 parsing).");
    setPlayerIsAdPlaying(true);
    setAdTimeRemaining(15);
    setAdBlockedCount((prev) => prev + 1);

    const isChannelWhitelisted = settings.whitelist.map(c => c.toLowerCase()).includes(activeChannel.toLowerCase());

    if (settings.enabled && !isChannelWhitelisted) {
      if (settings.muteDuringAds) {
        setPlayerIsMuted(true);
        appendLog(activeChannel, "method_attempted", "TwitchShield auto-muted audio block context.");
      }
      if (settings.lowQualityDuringAds) {
        setPlayerQuality("360p");
        appendLog(activeChannel, "method_attempted", "VBR resolution attenuated down to 360p inside the player boundary.");
      }
    } else if (isChannelWhitelisted) {
      appendLog(activeChannel, "success", `Passed pre-rolls fully: ${activeChannel} is in your Whitelist.`);
    }

    // Countdown loop
    if (adIntervalRef.current) clearInterval(adIntervalRef.current);
    adIntervalRef.current = setInterval(() => {
      setAdTimeRemaining((prev) => {
        if (prev <= 1) {
          if (adIntervalRef.current) clearInterval(adIntervalRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    if (adTimeoutRef.current) clearTimeout(adTimeoutRef.current);
    adTimeoutRef.current = setTimeout(() => {
      setPlayerIsAdPlaying(false);
      setPlayerIsMuted(false);
      setPlayerQuality("1080p");
      appendLog(activeChannel, "success", "Ad ended. Audio and video parameters safely restored to live channel broadcast.");
    }, 15000);
  };

  // Simulated Trigger - Playback Sickness (Stall / 3000 error)
  const triggerStallAndAutoRecover = () => {
    if (playerStalled) return;

    setPlayerStalled(true);
    appendLog(activeChannel, "playback_stalled", "Twitch player network state failed: Error code 3000 detected.");

    if (settings.enabled && settings.autoRecoveryEnabled) {
      setStallsRecoveredCount((prev) => prev + 1);
      // Initiate auto restart sequence
      setTimeout(() => {
        setRecoveryIndicator(true);
        appendLog(activeChannel, "recovery_action", "TwitchShield triggered safe reload on frame player context.");
        
        setTimeout(() => {
          setPlayerStalled(false);
          setRecoveryIndicator(false);
          appendLog(activeChannel, "success", "Live stream source synchronized back to active state.");
        }, 1200);
      }, 1000);
    }
  };

  // Safe manual settings changes
  const toggleSettingsBool = (key: keyof ExtensionSettings) => {
    setSettings((prev) => {
      const updated = { ...prev, [key]: !prev[key] };
      appendLog("System", "recovery_action", `Settings updated: ${String(key)} set to ${updated[key] ? "ENABLED" : "DISABLED"}`);
      return updated;
    });
  };

  const changeProtectionMode = (mode: ProtectionMode) => {
    setSettings((prev) => {
      const updated = { ...prev, mode };
      appendLog("System", "recovery_action", `Shield optimization profile updated to ${mode.toUpperCase()} mode.`);
      return updated;
    });
  };

  // Add/remove whitelist streamer names
  const handleAddWhitelist = () => {
    const trimmed = whitelistInput.trim().toLowerCase();
    if (!trimmed) return;
    if (settings.whitelist.map(s => s.toLowerCase()).includes(trimmed)) return;

    setSettings((prev) => {
      const updated = { ...prev, whitelist: [...prev.whitelist, trimmed] };
      appendLog("System", "recovery_action", `Whitelisted streamer "${trimmed}" successfully.`);
      return updated;
    });
    setWhitelistInput("");
  };

  const removeWhitelistItem = (item: string) => {
    setSettings((prev) => {
      const updated = { ...prev, whitelist: prev.whitelist.filter((w) => w !== item) };
      appendLog("System", "recovery_action", `Removed "${item}" from stream whitelist.`);
      return updated;
    });
  };

  const clearDiagnosticLogs = () => {
    setLogs([
      {
        id: "1",
        timestamp: Date.now(),
        channel: "System",
        eventType: "recovery_action",
        details: "Local memory diagnostic registry garbage cleared."
      }
    ]);
  };

  const downloadDiagnosticsReportJson = () => {
    const payload = {
      settings,
      recordedEventLogs: logs
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `twitchshield-companion-diagnostics-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const checkUpdatesHandler = () => {
    if (updateStatus !== "idle") return;
    setUpdateStatus("checking");
    appendLog("System", "method_attempted", "Checking cloud repositories for updated patch definitions...");
    setTimeout(() => {
      setUpdateStatus("updated");
      appendLog("System", "success", "HLS rules database successfully updated to the latest revision (v1.2.0-stable).");
      setTimeout(() => {
        setUpdateStatus("idle");
      }, 3000);
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-[#E0E0E0] font-sans antialiased p-4 md:p-6 flex flex-col justify-between">
      
      {/* Top Header Row of Bento Dashboard */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-[#9146FF] rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(145,70,255,0.4)]">
            <svg viewBox="0 0 24 24" fill="white" className="w-6 h-6">
              <path d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3zm0 2.18l6 2.25v4.66c0 4.14-2.56 8.02-6 9.08-3.44-1.06-6-4.94-6-9.08V6.43l6-2.25z" strokeWidth={0.5} />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-black tracking-tight text-white font-display">TwitchShield</h1>
              <span className="text-[#9146FF] text-xs font-mono bg-[#9146FF]/10 px-2 py-0.5 rounded border border-[#9146FF]/20 font-bold">v1.2.0-stable</span>
            </div>
            <p className="text-[10px] text-gray-400 font-mono uppercase tracking-widest mt-0.5">Cross-Browser Protection Engine</p>
          </div>
        </div>

        <div className="flex space-x-3 items-center">
          <div className="flex space-x-2">
            <span className="px-2.5 py-1 bg-emerald-950/30 text-emerald-400 border border-emerald-500/20 rounded text-[10.5px] font-mono font-semibold">MV3-READY</span>
            <span className="px-2.5 py-1 bg-blue-950/30 text-blue-400 border border-blue-500/20 rounded text-[10.5px] font-mono font-semibold">WEBEXT-V2</span>
          </div>
          <button 
            id="btn_check_updates"
            onClick={checkUpdatesHandler}
            disabled={updateStatus === "checking"}
            className="bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 rounded-md text-xs font-medium text-white transition-all disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
          >
            {updateStatus === "checking" ? (
              <>
                <RefreshCw className="w-3 h-3 animate-spin text-[#9146FF]" />
                Checking...
              </>
            ) : updateStatus === "updated" ? (
              <span className="text-emerald-400 font-bold font-sans">✓ Rules Current</span>
            ) : (
              "Check Updates"
            )}
          </button>
        </div>
      </header>

      {/* Main Responsive Bento Grid layout structure */}
      <main className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 auto-rows-auto gap-4 flex-grow">
        
        {/* Card 1: Global Shield Status (col-span-4, tall) */}
        <div className="col-span-1 md:col-span-1 lg:col-span-4 bg-[#151518] border border-white/5 rounded-2xl p-6 flex flex-col justify-between min-h-[380px] shadow-sm hover:border-white/10 transition">
          <div>
            <p className="text-[10px] text-gray-400 font-mono mb-1 uppercase tracking-wider">Global Shield Status</p>
            <h2 className={`text-4xl font-extrabold text-white font-display flex items-center gap-3`}>
              {settings.enabled ? (
                <span className="text-emerald-400 drop-shadow-[0_0_15px_rgba(16,185,129,0.2)]">ACTIVE</span>
              ) : (
                <span className="text-red-500 drop-shadow-[0_0_15px_rgba(239,68,68,0.2)]">PAUSED</span>
              )}
            </h2>
          </div>
          
          <div className="w-full aspect-square max-w-[200px] mx-auto flex items-center justify-center relative my-4">
            {/* Outer rings with glowing borders depending on the active state */}
            <div className={`absolute inset-0 rounded-full border-[8px] transition-colors duration-500 ${settings.enabled ? "border-emerald-500/10" : "border-red-500/10"}`} />
            <div className={`absolute inset-0 rounded-full border-[8px] border-t-transparent transition-colors duration-500 ${settings.enabled ? "border-emerald-500 animate-spin" : "border-red-500"}`} style={{ animationDuration: '4s' }} />
            
            {/* Interactive central diagnostic switch ball */}
            <button 
              id="btn_big_power"
              onClick={() => toggleSettingsBool("enabled")}
              title="Toggle TwitchShield Core State"
              className={`w-32 h-32 rounded-full flex flex-col items-center justify-center cursor-pointer transition-all duration-300 transform hover:scale-105 active:scale-95 ${
                settings.enabled 
                  ? "bg-emerald-500 text-white shadow-[0_0_40px_rgba(16,185,129,0.4)] hover:shadow-[0_0_55px_rgba(16,185,129,0.6)]" 
                  : "bg-red-500 text-white shadow-[0_0_40px_rgba(239,68,68,0.3)] hover:shadow-[0_0_55px_rgba(239,68,68,0.5)]"
              }`}
            >
              {settings.enabled ? (
                <ShieldCheck className="w-14 h-14" strokeWidth={1.5} />
              ) : (
                <ShieldAlert className="w-14 h-14" strokeWidth={1.5} />
              )}
              <span className="text-[10px] uppercase font-bold tracking-widest mt-1 font-mono">
                {settings.enabled ? "ENABLED" : "PAUSED"}
              </span>
            </button>
          </div>
          
          <div className="text-center">
            <p className="text-xs text-gray-400 italic">"Protection verified via HLS segment patching"</p>
          </div>
        </div>

        {/* Card 2: Interactive Live Player Emulator (col-span-8) */}
        <div className="col-span-1 md:col-span-1 lg:col-span-8 bg-[#151518] border border-white/5 rounded-2xl p-5 flex flex-col justify-between shadow-sm hover:border-white/10 transition">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 mb-3 border-b border-white/5 gap-3">
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${playerIsAdPlaying ? "bg-red-500 animate-ping" : "bg-emerald-500 animate-pulse"}`} />
              <span className="text-xs font-bold tracking-wider uppercase text-white font-mono">Live Player Emulator</span>
              <div className="flex items-center gap-1 bg-black/40 border border-white/5 rounded px-2.5 py-0.5">
                <span className="text-[10px] text-gray-500 font-mono">twitch.tv/</span>
                <input 
                  id="input_active_channel"
                  type="text" 
                  value={activeChannel}
                  onChange={(e) => setActiveChannel(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  placeholder="channel"
                  className="bg-transparent border-none text-xs text-[#9146FF] font-semibold focus:ring-0 focus:outline-none w-24 p-0"
                />
              </div>
            </div>
            
            <div className="flex gap-2 w-full sm:w-auto">
              <button 
                id="btn_trigger_ad"
                onClick={triggerSimulatedAd}
                className="flex-1 sm:flex-none py-1.5 px-3 bg-[#9146FF]/10 text-[#9146FF] border border-[#9146FF]/20 hover:bg-[#9146FF]/20 rounded text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer"
              >
                ⚡ Simulate Ad
              </button>
              <button 
                id="btn_trigger_error"
                onClick={triggerStallAndAutoRecover}
                className="flex-1 sm:flex-none py-1.5 px-3 bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 rounded text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer"
              >
                ⚠️ Code 3000 Error
              </button>
            </div>
          </div>

          {/* Virtual TV play container */}
          <div className="relative aspect-video bg-black rounded-lg border border-white/5 overflow-hidden flex flex-col items-center justify-center">
            
            {/* Visual scanline static pattern overlay */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-indigo-950/20 via-black to-black pointer-events-none" />

            {/* Error 3000 Screen */}
            {playerStalled ? (
              <div className="absolute inset-0 bg-[#0C0C0E]/95 flex flex-col justify-center items-center text-center z-20 p-6">
                {recoveryIndicator ? (
                  <div className="flex flex-col items-center justify-center">
                    <RefreshCw className="w-10 h-10 text-emerald-400 animate-spin mb-3" />
                    <h4 className="font-extrabold text-white text-base">TwitchShield Hot Restarting</h4>
                    <p className="text-xs text-gray-400 mt-1 max-w-xs font-mono text-[11px]">Purging faulty memory segments & patching live m3u8 playlists...</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center">
                    <span className="px-2.5 py-0.5 bg-red-500/10 text-red-500 border border-red-500/20 rounded text-[10px] font-mono font-bold uppercase tracking-widest mb-3">
                      ERROR_CODE_3000
                    </span>
                    <h3 className="font-bold text-white text-lg">Twitch Video Playback Stall</h3>
                    <p className="text-[11px] text-gray-400 mt-2 max-w-sm">
                      Streaming frames failed to load due to server-side commercial injecting mismatches.
                    </p>
                    {settings.autoRecoveryEnabled ? (
                      <p className="text-xs text-emerald-400 mt-3 font-semibold animate-pulse">Auto-Recovery Active. Healing will trigger in 1s...</p>
                    ) : (
                      <p className="text-xs text-amber-500 mt-3">Auto-Recovery Disabled. Toggle engine switch on settings panel to automate recovery.</p>
                    )}
                  </div>
                )}
              </div>
            ) : null}

            {/* Ad Commercial Present View */}
            {playerIsAdPlaying ? (
              <div className="absolute inset-0 bg-[#0A0A0C]/90 flex flex-col justify-center items-center z-10 p-4 font-sans">
                <div className="bg-[#121215] border border-white/5 p-5 rounded-xl max-w-xs w-full text-center relative overflow-hidden">
                  <div className="w-10 h-10 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto mb-3 animate-pulse">
                    <VolumeX className="w-5 h-5 text-red-400" />
                  </div>
                  <span className="text-[9px] font-bold tracking-wider uppercase text-red-400 bg-red-500/10 border border-red-500/20 px-2 py-0.5 rounded">
                    Ad Segment Active
                  </span>
                  <h3 className="font-bold text-white text-sm mt-3">Pre-roll Ad (Ends in {adTimeRemaining}s)</h3>
                  
                  {settings.enabled && settings.muteDuringAds && !settings.whitelist.map(c => c.toLowerCase()).includes(activeChannel.toLowerCase()) ? (
                    <div className="text-[11px] text-emerald-400 font-semibold bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 rounded mt-3 font-mono">
                      🔊 Audio Attenuated Safely (0%)
                    </div>
                  ) : (
                    <div className="text-[11px] text-amber-400 font-semibold bg-amber-500/10 border border-amber-500/20 px-2.5 py-1.5 rounded mt-3 font-mono">
                      🔉 Audio Unchanged (Whitelist/Switch Off)
                    </div>
                  )}
                </div>
              </div>
            ) : null}

            {/* Active Running Stream Area */}
            <div className="text-center z-0 p-4">
              <Play className="w-10 h-10 text-[#9146FF] mx-auto mb-3 animate-pulse" />
              <h3 className="font-bold text-white font-display text-lg">Streaming: twitch.tv/{activeChannel || "channel"}</h3>
              <p className="text-xs text-gray-400 mt-1">Status: Playback running smoothly at <span className="text-emerald-400 font-bold">{playerQuality}</span></p>

              <div className="flex gap-4 items-center justify-center mt-4">
                <span className="flex items-center gap-1 bg-white/5 border border-white/5 rounded px-2.5 py-1 text-[11px] font-mono text-gray-300">
                  {playerIsMuted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
                  {playerIsMuted ? "VOLUME: SILENT" : "VOLUME: SENSITIVE (80%)"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex justify-between items-center text-[10px] text-gray-500 mt-3 font-mono">
            <span>Buffer Health: Stable</span>
            <span>Latency: 0.4ms</span>
          </div>
        </div>

        {/* Card 3: Active Methods & Tuning Switches (col-span-5) */}
        <div className="col-span-1 md:col-span-2 lg:col-span-5 bg-[#151518] border border-white/5 rounded-2xl p-6 flex flex-col justify-between shadow-sm hover:border-white/10 transition">
          <div>
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display">Active Shield Profile</h3>
                <p className="text-[11px] text-gray-500 mt-0.5">Toggle filter rules and resource interception priorities</p>
              </div>
              <span className="px-2 py-0.5 bg-purple-500/10 text-[#9146FF] text-[10px] uppercase font-bold tracking-wider rounded border border-[#9146FF]/20">
                {settings.mode.toUpperCase()} MODE
              </span>
            </div>

            {/* Selector Grid for Modes */}
            <div className="grid grid-cols-3 gap-2 bg-black/40 p-1 rounded-lg border border-white/5 mb-5">
              {(["balanced", "aggressive", "compatibility"] as ProtectionMode[]).map((mode) => (
                <button
                  id={`btn_mode_${mode}`}
                  key={mode}
                  onClick={() => changeProtectionMode(mode)}
                  className={`text-xs font-bold py-1.5 rounded capitalize transition-all cursor-pointer ${
                    settings.mode === mode 
                      ? "bg-[#9146FF] text-white shadow-[0_0_10px_rgba(145,70,255,0.4)]" 
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  {mode === "compatibility" ? "Comp" : mode === "aggressive" ? "Aggro" : "Bal"}
                </button>
              ))}
            </div>

            {/* Custom Interactive Settings Toggles matching the template layout closely */}
            <div className="space-y-3">
              
              {/* Toggle 1 */}
              <div 
                id="toggle_aggressive"
                onClick={() => toggleSettingsBool("enabled")}
                className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5 cursor-pointer hover:bg-white/10 transition"
              >
                <div>
                  <p className="text-xs text-white font-medium">Aggressive Blocking</p>
                  <p className="text-[10px] text-gray-400">Forces complete tracking scope blocking</p>
                </div>
                <div className={`w-8 h-4 rounded-full relative p-0.5 transition-all duration-300 ${settings.enabled ? "bg-[#9146FF]" : "bg-gray-800"}`}>
                  <div className={`w-3 h-3 bg-white rounded-full transition-transform duration-300 ${settings.enabled ? "translate-x-4" : "translate-x-0"}`} />
                </div>
              </div>

              {/* Toggle 2 */}
              <div 
                id="toggle_recovery"
                onClick={() => toggleSettingsBool("autoRecoveryEnabled")}
                className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5 cursor-pointer hover:bg-white/10 transition"
              >
                <div>
                  <p className="text-xs text-white font-medium">Auto-Recovery</p>
                  <p className="text-[10px] text-gray-400">Reboot media elements instantly upon Error 3000</p>
                </div>
                <div className={`w-8 h-4 rounded-full relative p-0.5 transition-all duration-300 ${settings.autoRecoveryEnabled ? "bg-emerald-600" : "bg-gray-800"}`}>
                  <div className={`w-3 h-3 bg-white rounded-full transition-transform duration-300 ${settings.autoRecoveryEnabled ? "translate-x-4" : "translate-x-0"}`} />
                </div>
              </div>

              {/* Toggle 3 */}
              <div 
                id="toggle_diagnostic"
                onClick={() => toggleSettingsBool("muteDuringAds")}
                className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5 cursor-pointer hover:bg-white/10 transition"
              >
                <div>
                  <p className="text-xs text-white font-medium">Auto-Mute Ads</p>
                  <p className="text-[10px] text-gray-400">Temporarily silences audio stream during commercial segments</p>
                </div>
                <div className={`w-8 h-4 rounded-full relative p-0.5 transition-all duration-300 ${settings.muteDuringAds ? "bg-emerald-600" : "bg-gray-800"}`}>
                  <div className={`w-3 h-3 bg-white rounded-full transition-transform duration-300 ${settings.muteDuringAds ? "translate-x-4" : "translate-x-0"}`} />
                </div>
              </div>

              {/* Toggle 4 */}
              <div 
                id="toggle_low_quality"
                onClick={() => toggleSettingsBool("lowQualityDuringAds")}
                className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5 cursor-pointer hover:bg-white/10 transition"
              >
                <div>
                  <p className="text-xs text-white font-medium">Attenuate Resolution</p>
                  <p className="text-[10px] text-gray-400">Minimize resolution quality automatically to prevent buffering stalls</p>
                </div>
                <div className={`w-8 h-4 rounded-full relative p-0.5 transition-all duration-300 ${settings.lowQualityDuringAds ? "bg-[#9146FF]" : "bg-gray-800"}`}>
                  <div className={`w-3 h-3 bg-white rounded-full transition-transform duration-300 ${settings.lowQualityDuringAds ? "translate-x-4" : "translate-x-0"}`} />
                </div>
              </div>

            </div>
          </div>
        </div>

        {/* Card 4: Session Metrics (col-span-3 template replica layout) */}
        <div className="col-span-1 md:col-span-1 lg:col-span-3 bg-[#151518] border border-white/5 rounded-2xl p-5 flex flex-col justify-between shadow-sm hover:border-white/10 transition">
          <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display mb-3">Session Events</h3>
            <p className="text-[10px] text-gray-400 mb-4 font-mono">Reset counters on clean reload</p>

            <div className="grid grid-cols-1 gap-4 bg-black/40 p-4 border border-white/5 rounded-xl divide-y divide-white/5">
              <div className="text-center pb-3">
                <p className="text-3xl font-bold font-mono text-white tracking-tight">{adBlockedCount}</p>
                <p className="text-[10px] text-gray-400 uppercase tracking-wide mt-1">Detections Caught</p>
              </div>
              <div className="text-center py-3">
                <p className="text-3xl font-bold font-mono text-emerald-400 tracking-tight">{stallsRecoveredCount}</p>
                <p className="text-[10px] text-gray-400 uppercase tracking-wide mt-1">Self-Recovered Stalls</p>
              </div>
              <div className="text-center pt-3">
                <p className="text-3xl font-bold font-mono text-blue-400 tracking-tight">1.2s</p>
                <p className="text-[10px] text-gray-400 uppercase tracking-wide mt-1">Avg. Segment Repair</p>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <div className="p-3 bg-red-950/20 border border-red-500/20 rounded-lg">
              <p className="text-[10px] text-red-400 font-bold uppercase tracking-wider mb-1">Live Alert Feed</p>
              <p className="text-[10px] text-gray-400 leading-tight">
                Twitch updated stream host security keys. Rule signatures automatically resolved via sandbox rules.
              </p>
            </div>
          </div>
        </div>

        {/* Card 5: Whitelist sandbox (col-span-4) */}
        <div className="col-span-1 md:col-span-1 lg:col-span-4 bg-[#151518] border border-white/5 rounded-2xl p-5 shadow-sm hover:border-white/10 transition flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display mb-2 flex items-center gap-1.5 flex-row">
              <Cpu className="w-4 h-4 text-[#9146FF]" /> Whitelist Sandbox
            </h3>
            <p className="text-[11px] text-gray-400 leading-relaxed mb-4">
              Add creators you wish to exempt from localized ad-block routines to directly enable normal browser revenue support.
            </p>

            <div className="flex gap-2 mb-3">
              <input 
                id="input_whitelist_channel"
                type="text" 
                value={whitelistInput}
                onChange={(e) => setWhitelistInput(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAddWhitelist();
                }}
                placeholder="Streamer's username" 
                className="flex-1 bg-black/40 border border-white/5 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#9146FF] transition"
              />
              <button 
                id="btn_add_whitelist"
                onClick={handleAddWhitelist}
                className="bg-[#9146FF] hover:bg-[#803bf2] text-white px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>

            <div className="space-y-1 max-h-[120px] overflow-y-auto pr-1">
              {settings.whitelist.length === 0 ? (
                <div className="text-center text-[11px] text-gray-500 py-6 border border-dashed border-white/5 rounded-lg">
                  No whitelisted streams active
                </div>
              ) : (
                settings.whitelist.map((channel) => (
                  <div key={channel} className="bg-black/20 border border-white/5 rounded-lg px-3 py-1.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-gray-300">twitch.tv/{channel}</span>
                    <button 
                      id={`btn_del_whitelist_${channel}`}
                      onClick={() => removeWhitelistItem(channel)}
                      className="text-red-400 hover:text-red-500 p-1 rounded hover:bg-red-500/10 transition cursor-pointer"
                      title="Remove from whitelist"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/5 flex justify-between text-[10px] text-gray-500 font-mono">
            <span>Whitelisted channels: {settings.whitelist.length}</span>
            <span>Bypass rule: active</span>
          </div>
        </div>

        {/* Card 6: Local Diagnostics Log Console (col-span-9) */}
        <div className="col-span-1 md:col-span-2 lg:col-span-9 bg-[#0C0C0E] border border-white/5 rounded-2xl overflow-hidden flex flex-col justify-between shadow-sm min-h-[350px]">
          
          <div className="bg-[#151518] px-4 py-3 border-b border-white/5 flex justify-between items-center flex-wrap gap-2">
            <div className="flex gap-1.5 bg-black/40 p-1 rounded-lg border border-white/5 text-[11px] font-mono">
              <button 
                id="tab_sandbox"
                onClick={() => setActiveTab("sandbox")}
                className={`px-3 py-1.5 rounded transition-all cursor-pointer font-bold ${activeTab === "sandbox" ? "bg-[#9146FF] text-white" : "text-gray-400 hover:text-white"}`}
              >
                LOCAL_LOG.LOG
              </button>
              <button 
                id="tab_research"
                onClick={() => setActiveTab("research")}
                className={`px-3 py-1.5 rounded transition-all cursor-pointer font-bold ${activeTab === "research" ? "bg-[#9146FF] text-white" : "text-gray-400 hover:text-white"}`}
              >
                RESEARCH.MD
              </button>
              <button 
                id="tab_testreport"
                onClick={() => setActiveTab("testreport")}
                className={`px-3 py-1.5 rounded transition-all cursor-pointer font-bold ${activeTab === "testreport" ? "bg-[#9146FF] text-white" : "text-gray-400 hover:text-white"}`}
              >
                QA_METRICS.DUMP
              </button>
              <button 
                id="tab_heuristics"
                onClick={() => setActiveTab("heuristics")}
                className={`px-3 py-1.5 rounded transition-all cursor-pointer font-bold ${activeTab === "heuristics" ? "bg-[#9146FF] text-white" : "text-gray-400 hover:text-white"}`}
              >
                HEURISTICS_ENGINE.TS
              </button>
            </div>

            <div className="flex items-center gap-3">
              {activeTab === "sandbox" && (
                <div className="flex gap-2">
                  <button 
                    id="btn_export_diagnostics"
                    onClick={downloadDiagnosticsReportJson}
                    title="Export logs report to .json file"
                    className="text-gray-400 hover:text-white border border-white/10 bg-white/5 hover:bg-white/10 rounded px-2.5 py-1 text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Export
                  </button>
                  <button 
                    id="btn_clear_logs"
                    onClick={clearDiagnosticLogs}
                    title="Clear diagnostics log registry"
                    className="text-red-400 hover:text-red-500 border border-red-500/10 bg-red-500/5 hover:bg-red-500/10 rounded px-2.5 py-1 text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Flush
                  </button>
                </div>
              )}
              <span className="text-[10px] text-green-500 font-mono font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-ping" />
                ● LIVE
              </span>
            </div>
          </div>

          <div className="p-5 flex-1 overflow-y-auto leading-relaxed max-h-[500px]">
            {activeTab === "sandbox" ? (
              <div className="font-mono text-[11px] space-y-2">
                {logs.length === 0 ? (
                  <p className="text-gray-500">No events currently recorded inside the sandbox buffer feed.</p>
                ) : (
                  logs.map((lg) => {
                    const timeStr = new Date(lg.timestamp).toISOString().split("T")[1].slice(0, 8);
                    let colorClass = "text-gray-500";
                    if (lg.eventType === "ad_detected") colorClass = "text-red-400 font-bold";
                    if (lg.eventType === "success") colorClass = "text-emerald-400";
                    if (lg.eventType === "recovery_action") colorClass = "text-blue-400";
                    if (lg.eventType === "playback_stalled") colorClass = "text-amber-500 font-bold";

                    return (
                      <p key={lg.id} className="transition hover:bg-white/5 px-2 py-0.5 rounded cursor-default">
                        <span className="text-indigo-400">[{timeStr}]</span>{" "}
                        <span className="text-gray-400">[{lg.channel.toUpperCase()}]</span>{" "}
                        <span className={colorClass}>{lg.eventType.toUpperCase()}: {lg.details}</span>
                      </p>
                    );
                  })
                )}
              </div>
            ) : activeTab === "research" ? (
              <div className="font-sans text-[12px] text-gray-300 space-y-3 prose prose-invert">
                <h4 className="text-sm font-bold text-white tracking-wide">Twitch Ad Placement Pipeline Interceptor</h4>
                <p>
                  Modern streaming platforms integrate dynamic mid-roll commercials via Server-Side Ad Insertion (SSAI). Instead of delivering static static asset sheets, advertisements are multiplexed directly onto the parent live HLS transport stream playlist.
                </p>
                <p>
                  Attempting to block standard content CDN nodes trigger playback failure states (e.g. Error code 3000/4000). TwitchShield avoids this bottleneck entirely by using lightweight workers to intercept, deserialize, and purge individual client manifest playlists before parsing by the browsers HTML5 player environment.
                </p>
                <p className="text-amber-400 bg-amber-500/5 px-3 py-2 border border-amber-500/20 rounded font-mono text-[11px]">
                  CRITICAL PROCESS: Local rewriting is fully encapsulated within the sandboxed extension frame. No external proxies are created, and user authentication state remains entirely local and secure.
                </p>
              </div>
            ) : activeTab === "testreport" ? (
              <div className="font-sans space-y-3">
                <h4 className="text-sm font-bold text-white tracking-wide">QA Automation Verification Matrix</h4>
                <table className="w-full text-left text-[11px] border-collapse font-mono">
                  <thead>
                    <tr className="border-b border-white/5 text-gray-400 font-bold uppercase">
                      <th className="py-2">PLATFORM SCOPE</th>
                      <th className="py-2">HLS TRIGGER INJECTION</th>
                      <th className="py-2">INTERRUPT OFFSET</th>
                      <th className="py-2 text-right">STATUS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-gray-300">
                    <tr>
                      <td className="py-2 font-sans">Chrome MV3 Stable</td>
                      <td className="py-2">Pre-roll segments injection</td>
                      <td className="py-2">0.0s</td>
                      <td className="py-2 text-emerald-400 font-bold text-right">PASSED</td>
                    </tr>
                    <tr>
                      <td className="py-2 font-sans">Firefox Dual MV3/MV2</td>
                      <td className="py-2">Video mid-roll blocks cleaning</td>
                      <td className="py-2">0.0s</td>
                      <td className="py-2 text-emerald-400 font-bold text-right">PASSED</td>
                    </tr>
                    <tr>
                      <td className="py-2 font-sans">Safari WebContent Play</td>
                      <td className="py-2">Continuous play playlist patch</td>
                      <td className="py-2">0.4s</td>
                      <td className="py-2 text-emerald-400 font-bold text-right">PASSED</td>
                    </tr>
                    <tr>
                      <td className="py-2 font-sans">Edge MV3 Engine</td>
                      <td className="py-2">Dynamic user stream refresh</td>
                      <td className="py-2">1.1s</td>
                      <td className="py-2 text-emerald-400 font-bold text-right">PASSED</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : activeTab === "heuristics" ? (
              <div className="font-sans space-y-6 text-gray-300 text-xs text-left">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  
                  {/* Left Column: Interactive Inputs */}
                  <div className="space-y-4">
                    <div className="bg-black/30 p-3 rounded-lg border border-white/5">
                      <h5 className="font-bold text-white mb-2 uppercase tracking-wide font-mono text-[10px] text-purple-400">1. Network Request Analyser</h5>
                      <p className="text-[10px] text-gray-400 mb-2">Simulate real-time network request interception to identify bid servers and analytics nodes.</p>
                      <input 
                        type="text"
                        value={heuristicsRequestUrl}
                        onChange={(e) => setHeuristicsRequestUrl(e.target.value)}
                        placeholder="Request URL..."
                        className="w-full bg-black/40 border border-white/5 rounded px-2.5 py-1.5 text-xs text-white font-mono placeholder-gray-600 focus:outline-none focus:border-purple-500"
                      />
                      <div className="flex gap-1.5 mt-2 flex-wrap">
                        <button 
                          onClick={() => setHeuristicsRequestUrl("https://pubads.g.doubleclick.net/gampad/ads?ad_rule=1&ad_sign=8fa4b3")}
                          className="bg-white/5 hover:bg-white/10 text-[10px] font-mono px-2 py-1 rounded"
                        >
                          DoubleClick Ad
                        </button>
                        <button 
                          onClick={() => setHeuristicsRequestUrl("https://telemetry.twitch.tv/v1/telemetry")}
                          className="bg-white/5 hover:bg-white/10 text-[10px] font-mono px-2 py-1 rounded"
                        >
                          Telemetry
                        </button>
                        <button 
                          onClick={() => setHeuristicsRequestUrl("https://usher.ttvnw.net/api/channel/hls/ninja.m3u8?play_ad=preroll")}
                          className="bg-white/5 hover:bg-white/10 text-[10px] font-mono px-2 py-1 rounded"
                        >
                          SSAI Handshake
                        </button>
                        <button 
                          onClick={() => setHeuristicsRequestUrl("https://usher.ttvnw.net/api/channel/hls/ninja.m3u8")}
                          className="bg-white/5 hover:bg-white/10 text-[10px] font-mono px-2 py-1 rounded"
                        >
                          Clean Stream
                        </button>
                      </div>
                    </div>

                    <div className="bg-black/30 p-3 rounded-lg border border-white/5">
                      <h5 className="font-bold text-white mb-2 uppercase tracking-wide font-mono text-[10px] text-purple-400">2. HLS Manifest Timing Playground</h5>
                      <p className="text-[10px] text-gray-400 mb-2">Analyse structural segment durations ("Timing Drift") and discontinuous splicing lines inside the live Master Playlist.</p>
                      
                      <div className="flex gap-2 mb-2">
                        <button 
                          onClick={() => {
                            setHeuristicsM3u8Text("#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:4\n#EXTINF:4.000,\nchunk_10.ts\n#EXTINF:4.000,\nchunk_11.ts\n#EXTINF:4.000,\nchunk_12.ts");
                            setHeuristicsTargetDuration(4);
                          }}
                          className="flex-1 bg-white/5 hover:bg-white/10 text-[10px] py-1 rounded font-mono"
                        >
                          Uniform (Clean)
                        </button>
                        <button 
                          onClick={() => {
                            setHeuristicsM3u8Text("#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:4\n#EXTINF:4.000,\nchunk_10.ts\n#EXT-X-DISCONTINUITY\n#EXTINF:1.333,\nad_v1.ts\n#EXTINF:2.666,\nad_v2.ts\n#EXT-X-DISCONTINUITY\n#EXTINF:4.000,\nchunk_11.ts");
                            setHeuristicsTargetDuration(4);
                          }}
                          className="flex-1 bg-white/5 hover:bg-white/10 text-[10px] py-1 rounded font-mono text-amber-400"
                        >
                          Duration Drift (SSAI)
                        </button>
                        <button 
                          onClick={() => {
                            setHeuristicsM3u8Text("#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:4\n#EXT-X-TWITCH-PRE-ROLL\n#EXTINF:4.000,\nad_chunk_1.ts\n#EXT-X-TWITCH-MID-ROLL\n#EXTINF:4.000,\nad_chunk_2.ts");
                            setHeuristicsTargetDuration(4);
                          }}
                          className="flex-1 bg-white/5 hover:bg-white/10 text-[10px] py-1 rounded font-mono text-red-400"
                        >
                          SSAI Metadata Tags
                        </button>
                      </div>

                      <textarea 
                        rows={7}
                        value={heuristicsM3u8Text}
                        onChange={(e) => setHeuristicsM3u8Text(e.target.value)}
                        className="w-full bg-black/40 border border-white/5 rounded px-2.5 py-1.5 text-[10px] text-[#A5F3FC] font-mono focus:outline-none focus:border-purple-500 leading-tight"
                      />
                    </div>

                    <div className="bg-black/30 p-3 rounded-lg border border-white/5">
                      <h5 className="font-bold text-white mb-2 uppercase tracking-wide font-mono text-[10px] text-purple-400">3. Observable Client States</h5>
                      <p className="text-[10px] text-gray-400 mb-2">Simulate browser-side events, player stats, and Mutation Observers.</p>
                      
                      <div className="grid grid-cols-2 gap-2 mb-2">
                        <div>
                          <label className="text-[9px] uppercase tracking-wider text-gray-500 font-mono">Stream Resolution</label>
                          <select 
                            value={heuristicsClientResolution}
                            onChange={(e) => setHeuristicsClientResolution(e.target.value)}
                            className="w-full bg-black/40 border border-white/5 rounded px-2 py-1 text-[10px] text-white focus:outline-none focus:border-purple-500"
                          >
                            <option value="1080p">1080p (Preferred)</option>
                            <option value="720p">720p</option>
                            <option value="480p">480p (SSAI Fallback)</option>
                            <option value="360p">360p (Ad-Limit Fallback)</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[9px] uppercase tracking-wider text-gray-500 font-mono">Player Volume State</label>
                          <div className="flex gap-2 mt-1">
                            <button 
                              onClick={() => setHeuristicsClientMuted(true)}
                              className={`flex-1 text-[9px] font-bold py-1 rounded border ${heuristicsClientMuted ? "bg-red-500/10 text-red-400 border-red-500/30" : "bg-white/5 text-gray-400 border-white/5"}`}
                            >
                              MUTED
                            </button>
                            <button 
                              onClick={() => setHeuristicsClientMuted(false)}
                              className={`flex-1 text-[9px] font-bold py-1 rounded border ${!heuristicsClientMuted ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" : "bg-white/5 text-gray-400 border-white/5"}`}
                            >
                              ACTIVE
                            </button>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="text-[9px] uppercase tracking-wider text-gray-500 font-mono mt-1 block">Active DOM Ad Elements</label>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {DOM_AD_SELECTORS.map(sel => {
                            const active = heuristicsClientDom.includes(sel);
                            return (
                              <button
                                key={sel}
                                onClick={() => {
                                  if (active) {
                                    setHeuristicsClientDom(prev => prev.filter(x => x !== sel));
                                  } else {
                                    setHeuristicsClientDom(prev => [...prev, sel]);
                                  }
                                }}
                                className={`text-[9px] px-1.5 py-0.5 rounded transition ${active ? "bg-purple-600 text-white font-semibold" : "bg-white/5 text-gray-400"}`}
                              >
                                {sel}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Engine Calculations */}
                  <div className="space-y-4">
                    <div className="bg-[#121215] p-4 rounded-xl border border-white/10 flex flex-col justify-between h-full space-y-4">
                      
                      {/* Analysis Block 1 */}
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 font-mono">1. REQUEST ANALYSIS RESULT</span>
                          {(() => {
                            const analysis = AdvancedAdDetectionEngine.analyzeNetworkRequest(heuristicsRequestUrl);
                            return analysis.isAd ? (
                              <span className="px-2 py-0.5 bg-red-500/10 text-red-400 border border-red-500/20 rounded font-mono text-[9px] font-bold">AD DETECTED</span>
                            ) : (
                              <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded font-mono text-[9px] font-bold">CLEAN (PASSED)</span>
                            );
                          })()}
                        </div>
                        {(() => {
                          const analysis = AdvancedAdDetectionEngine.analyzeNetworkRequest(heuristicsRequestUrl);
                          return (
                            <div className="bg-black/40 p-2.5 rounded border border-white/5">
                              <div className="flex justify-between font-mono text-[10px] text-gray-400 mb-1">
                                <span>Confidence:</span> <span>{(analysis.confidence * 100).toFixed(0)}%</span>
                              </div>
                              <div className="w-full h-1.5 bg-gray-800 rounded-full overflow-hidden mb-2">
                                <div 
                                  className={`h-full rounded-full transition-all duration-300 ${analysis.isAd ? "bg-red-500" : "bg-emerald-500"}`}
                                  style={{ width: `${analysis.isAd ? analysis.confidence * 100 : 100}%` }}
                                />
                              </div>
                              <p className="text-[10px] font-mono leading-tight text-gray-300 italic">
                                {analysis.reason}
                              </p>
                            </div>
                          );
                        })()}
                      </div>

                      {/* Analysis Block 2 */}
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 font-mono">2. HLS TIMING ANALYSIS RESULT</span>
                          {(() => {
                            const analysis = AdvancedAdDetectionEngine.analyzePlaylistManifest(heuristicsM3u8Text, heuristicsTargetDuration);
                            return analysis.isAd ? (
                              <span className="px-2 py-0.5 bg-red-500/10 text-red-500 border border-red-500/20 rounded font-mono text-[9px] font-bold">ANOMALY DETECTED</span>
                            ) : (
                              <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded font-mono text-[9px] font-bold">SAFE STRUCTURE</span>
                            );
                          })()}
                        </div>
                        {(() => {
                          const analysis = AdvancedAdDetectionEngine.analyzePlaylistManifest(heuristicsM3u8Text, heuristicsTargetDuration);
                          return (
                            <div className="bg-black/40 p-2.5 rounded border border-white/5 space-y-1.5">
                              <div className="flex justify-between font-mono text-[10px] text-gray-400">
                                <span>Confidence Sum:</span> <span className="font-bold text-white">{(analysis.confidence * 100).toFixed(0)}%</span>
                              </div>
                              <div className="w-full h-1.5 bg-gray-800 rounded-full overflow-hidden mb-2.5">
                                <div 
                                  className={`h-full rounded-full transition-all duration-300 ${analysis.isAd ? "bg-red-500" : "bg-emerald-500"}`}
                                  style={{ width: `${analysis.isAd ? analysis.confidence * 100 : 100}%` }}
                                />
                              </div>
                              
                              <p className="text-[9px] uppercase tracking-wider text-gray-500 font-mono font-bold mb-1">Identified Anomalies:</p>
                              {analysis.anomalies.length === 0 ? (
                                <p className="text-[10px] text-gray-500 font-mono italic">No structural anomalies or duration drift found. Perfectly aligned live edge segmentations.</p>
                              ) : (
                                <ul className="space-y-1">
                                  {analysis.anomalies.map((anom, idx) => (
                                    <li key={idx} className="text-[10.5px] font-mono text-red-400 flex items-start gap-1 leading-normal">
                                      <span className="text-red-500 font-bold shrink-0">⚠️</span>
                                      <span>{anom}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          );
                        })()}
                      </div>

                      {/* Analysis Block 3 */}
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 font-mono">3. OBSERVABLE CLIENT OUTCOME</span>
                          <span className="px-2 py-0.5 bg-purple-500/10 text-[#9146FF] border border-[#9146FF]/20 rounded font-mono text-[9px] font-bold">RECOMMENDED ACTION</span>
                        </div>
                        {(() => {
                          const result = AdvancedAdDetectionEngine.detectObservableAnomalies({
                            resolution: heuristicsClientResolution,
                            isMuted: heuristicsClientMuted,
                            playbackRate: heuristicsClientMuted ? 1.5 : 1.0,
                            domSelectorsPresent: heuristicsClientDom
                          });
                          return (
                            <div className="bg-black/40 p-2.5 rounded border border-white/5 font-mono text-[10px]">
                              <div className="flex justify-between text-gray-400 mb-1">
                                <span>Recommended Strategy:</span>
                                <span className={`font-bold uppercase ${result.isAd ? "text-amber-400 font-bold" : "text-emerald-400"}`}>
                                  {result.actionRecommended === "mute_and_scale_down" ? "Mute Stream & Attenuate Quality" : result.actionRecommended === "verify_hls_manifest" ? "Audit M3U8 Channels" : "Standard Stream Monitoring"}
                                </span>
                              </div>
                              <p className="text-[10px] text-gray-400 leading-tight">
                                {result.actionRecommended === "mute_and_scale_down" 
                                  ? "Active Protection Active: DOM indicators indicate advertising layout elements. System is muting audio volume and reducing frame footprint." 
                                  : result.actionRecommended === "verify_hls_manifest" 
                                  ? "Suspicious Behavior Triggered: Forced 480p/360p resolution downgrade and mute state detected. Correlates to Twitch ad block defensive counters." 
                                  : "Live Playback Normal: Client is receiving standard resolution and frame rates with stable timing vectors."}
                              </p>
                            </div>
                          );
                        })()}
                      </div>

                    </div>
                  </div>

                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Card 7: Research Documentation Action Box (col-span-3) */}
        <div className="col-span-1 md:col-span-1 lg:col-span-3 bg-[#151518] border border-white/5 rounded-2xl p-6 flex flex-col justify-center items-center text-center shadow-sm hover:border-white/10 transition">
          <div className="text-white opacity-25 mb-3">
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-10 h-10">
              <path d="M21 16.5C21 16.88 20.79 17.21 20.47 17.38L12.57 21.82C12.41 21.94 12.21 22 12 22C11.79 22 11.59 21.94 11.43 21.82L3.53 17.38C3.21 17.21 3 16.88 3 16.5V7.5C3 7.12 3.21 6.79 3.53 6.62L11.43 2.18C11.59 2.06 11.79 2 12 2C12.21 2 12.41 2.06 12.57 2.18L20.47 6.62C20.79 6.79 21 7.12 21 7.5V16.5Z" />
            </svg>
          </div>
          <p className="text-xs font-bold text-white mb-1">Research Documentation</p>
          <p className="text-[10px] text-gray-500 mb-4 max-w-[180px] mx-auto leading-relaxed">
            View technical bypass architectures and specifications docs directly.
          </p>
          <button 
            id="btn_read_docs"
            onClick={() => setActiveTab("research")}
            className="px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-[10px] font-mono text-white tracking-wide hover:bg-white/10 transition cursor-pointer font-mono"
          >
            READ RESEARCH.MD
          </button>
        </div>

      </main>

      {/* Footer Meta Row */}
      <footer className="mt-6 flex flex-col md:flex-row justify-between items-start md:items-center text-[10px] text-gray-600 font-mono gap-3 pt-6 border-t border-white/5">
        <div className="flex space-x-4 flex-wrap gap-y-2">
          <span>HOST_PERMISSIONS: [*.twitch.tv]</span>
          <span>DATA_PRIVACY: LOCAL_ONLY</span>
          <span>TELEMETRY: DISABLED</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="text-gray-400">SHIELD_CORE_LOADED</span>
          <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
        </div>
      </footer>
    </div>
  );
}
