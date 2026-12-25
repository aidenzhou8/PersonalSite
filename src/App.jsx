import React, { useCallback, useEffect, useRef, useState } from "react";
import { WorldEngine } from "./world/WorldEngine";
import { soundscape } from "./world/audio";
import { ISLANDS, RELICS } from "./world/data";
import WorldHud, { DossierModal } from "./components/WorldHud";
import ResearchLabs from "./components/ResearchLabs";
import ChessOverlay from "./components/ChessOverlay";
import TerminalOverlay from "./components/TerminalOverlay";

const RELICS_STORAGE_KEY = "archipelago-relics-v1";

export default function App() {
  const mountRef = useRef(null);
  const engineRef = useRef(null);
  const toastTimerRef = useRef(null);

  const [realityId, setRealityId] = useState("twilight");
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [photoMode, setPhotoMode] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [overlay, setOverlay] = useState(null); // null | { type: 'paper', paperId } | { type: 'chess' } | { type: 'dossier', tab }
  const [toast, setToast] = useState(null);
  const [sweeperState, setSweeperState] = useState(null);
  const [telemetry, setTelemetry] = useState({
    x: 0,
    y: 3,
    z: 14,
    yaw: 0,
    speed: 0,
    activeIslandId: "citadel",
    prompt: null,
    clearedRings: 0,
    totalRings: 3,
    portalUnlocked: false,
    tourActive: false,
  });

  const [relics, setRelics] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RELICS_STORAGE_KEY) || "[]");
      return new Set(Array.isArray(saved) ? saved : []);
    } catch {
      return new Set();
    }
  });

  const showToast = useCallback((msg) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4400);
  }, []);

  const unlockRelic = useCallback(
    (relicId) => {
      setRelics((prev) => {
        if (prev.has(relicId)) return prev;
        const next = new Set(prev);
        next.add(relicId);
        try {
          localStorage.setItem(RELICS_STORAGE_KEY, JSON.stringify([...next]));
        } catch {
          // ignore storage errors
        }
        const meta = RELICS.find((r) => r.id === relicId);
        soundscape.playRelicUnlock();
        if (next.size >= 5) {
          engineRef.current?.unlockPortal();
          showToast("ALL 5 RELICS FOUND! EVENT HORIZON PORTAL IGNITED ABOVE SKY LAB!");
        } else if (meta) {
          showToast(`Relic Unlocked (${next.size}/5): ${meta.name}`);
        }
        return next;
      });
    },
    [showToast]
  );

  // Mount Three.js 3D Archipelago Engine
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const engine = new WorldEngine(container, {
      onTelemetry: (t) => setTelemetry(t),
      onRealityChange: (id) => setRealityId(id),
      onSweeperChange: (s) => setSweeperState(s),
      onUnlockRelic: (id) => unlockRelic(id),
      onSonarHint: (tier) => {
        const msgMap = {
          cold: "Sonar: cold — search another region of Hat Citadel",
          warmer: "Sonar: warmer — getting closer to the hidden reflected hat",
          warm: "Sonar: warm — look for the subtle golden shimmer nearby",
          burning: "Sonar: BURNING HOT — the hidden reflected monotile is right next to you!",
        };
        showToast(msgMap[tier] || "Sonar pulse emitted");
      },
      onOpenOverlay: (ov) => {
        if (ov.type === "elsewhere") {
          setOverlay({ type: "dossier", tab: "elsewhere" });
        } else if (ov.type === "skylab") {
          showToast("Click 3D tiles directly to reveal · Right-click to flag · Drag slider above to morph!");
        } else {
          setOverlay(ov);
        }
      },
    });
    engineRef.current = engine;

    if (relics.size >= 5) {
      engine.unlockPortal(true);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Global hotkeys (` for terminal, C for tour, P for photo mode, 1-6 to fly to islands, Esc to close)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (e.key === "`" || e.code === "Backquote") {
        e.preventDefault();
        setTerminalOpen((open) => {
          const next = !open;
          if (next) unlockRelic("terminal");
          return next;
        });
        return;
      }
      if (e.key === "Escape") {
        setTerminalOpen(false);
        setOverlay(null);
        setPhotoMode(false);
        return;
      }
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.key === "c" || e.key === "C") {
        const active = engineRef.current?.toggleTour();
        showToast(active ? "Cinematic Autopilot Tour Engaged" : "Manual Glider Flight Resumed");
      } else if (e.key === "p" || e.key === "P") {
        setPhotoMode((p) => !p);
      } else if (e.key >= "1" && e.key <= "6" && !overlay && !terminalOpen) {
        const idx = parseInt(e.key, 10) - 1;
        if (ISLANDS[idx]) {
          engineRef.current?.flyToIsland(ISLANDS[idx].id);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [overlay, terminalOpen, unlockRelic, showToast]);

  const handleToggleAudio = () => {
    const next = !audioEnabled;
    soundscape.setEnabled(next);
    if (next) {
      soundscape.setIsland(telemetry.activeIslandId);
    }
    setAudioEnabled(next);
  };

  const handleTerminalCommand = (cmd, arg) => {
    const eng = engineRef.current;
    if (!eng) return false;
    if (cmd === "tp") eng.flyToIsland(arg);
    else if (cmd === "reality") eng.setReality(arg);
    else if (cmd === "morph") eng.setMorph(arg);
    else if (cmd === "gravity") eng.setGravity(arg);
    else if (cmd === "hyperdrive") {
      const next = !eng.hyperdrive;
      eng.setHyperdrive(next);
      return next;
    } else if (cmd === "explode") {
      eng.flyToIsland("skylab");
      setTimeout(() => eng.triggerSweeperExplosion(), 900);
    } else if (cmd === "elsewhere") {
      eng.unlockPortal();
      eng.setReality("elsewhere");
      showToast("Event Horizon Portal Ignited above Sky Lab!");
    } else if (cmd === "tour") {
      return eng.toggleTour();
    }
    return true;
  };

  const handleTakeSnapshot = () => {
    const url = engineRef.current?.captureScreenshot();
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = `aperiodic-archipelago-${realityId}.png`;
    a.click();
    showToast("Snapshot saved!");
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#050816] text-slate-100 font-sans">
      {/* Full-Viewport Interactive Three.js 3D Archipelago Canvas */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Diegetic Translucent World HUD */}
      <WorldHud
        telemetry={telemetry}
        realityId={realityId}
        audioEnabled={audioEnabled}
        photoMode={photoMode}
        relics={relics}
        sweeperState={sweeperState}
        toast={toast}
        onFlyTo={(id) => engineRef.current?.flyToIsland(id)}
        onSelectReality={(id) => engineRef.current?.setReality(id)}
        onToggleAudio={handleToggleAudio}
        onToggleTour={() => engineRef.current?.toggleTour()}
        onTogglePhoto={() => setPhotoMode((p) => !p)}
        onTakeSnapshot={handleTakeSnapshot}
        onOpenTerminal={() => {
          setTerminalOpen(true);
          unlockRelic("terminal");
        }}
        onOpenDossier={(tab) => setOverlay({ type: "dossier", tab })}
        onTriggerPrompt={() => engineRef.current?.triggerNearbyAction()}
        onMorphChange={(v) => engineRef.current?.setMorph(v)}
        onResetSweeper={() => engineRef.current?.resetSweeper3D("small")}
        onExplodeSweeper={() => engineRef.current?.triggerSweeperExplosion()}
      />

      {/* Interactive Research Paper Labs Overlay */}
      {overlay?.type === "paper" && (
        <ResearchLabs
          initialPaperId={overlay.paperId}
          onClose={() => setOverlay(null)}
        />
      )}

      {/* Interactive 3D-Synced Chess Mate-in-2 Overlay */}
      {overlay?.type === "chess" && (
        <ChessOverlay
          onChessStep={(step) => engineRef.current?.animateChessStep(step)}
          onSolveRelic={() => unlockRelic("chess")}
          onClose={() => setOverlay(null)}
        />
      )}

      {/* Sleek Archipelago Dossier Modal */}
      {overlay?.type === "dossier" && (
        <DossierModal
          tab={overlay.tab}
          onChangeTab={(tab) => setOverlay({ type: "dossier", tab })}
          onClose={() => setOverlay(null)}
          onOpenPaper={(paperId) => setOverlay({ type: "paper", paperId })}
          onOpenChess={() => setOverlay({ type: "chess" })}
          onFlyTo={(id) => engineRef.current?.flyToIsland(id)}
          relics={relics}
        />
      )}

      {/* Secret Root Terminal (`) */}
      {terminalOpen && (
        <TerminalOverlay
          relicsCount={relics.size}
          onCommand={handleTerminalCommand}
          onClose={() => setTerminalOpen(false)}
        />
      )}
    </div>
  );
}
