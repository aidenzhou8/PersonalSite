import React from "react";
import {
  ISLANDS,
  REALITIES,
  RELICS,
  PROFILE,
  EXPERIENCE,
  EDUCATION,
  WRITING,
  PAPERS,
} from "../world/data";

/** Compact Radar SVG showing all 6 islands + player position & heading */
function MiniRadar({ telemetry, onFlyTo }) {
  const px = 48 + (telemetry.x / 120) * 38;
  const pz = 48 + (telemetry.z / 120) * 38;
  const deg = (-telemetry.yaw * 180) / Math.PI;

  return (
    <div className="relative w-24 h-24 rounded-full bg-slate-950/65 border border-white/15 backdrop-blur-md shadow-lg overflow-hidden">
      <svg viewBox="0 0 96 96" className="w-full h-full">
        <circle cx="48" cy="48" r="36" fill="none" stroke="rgba(255,255,255,0.08)" strokeDasharray="2 3" />
        <line x1="48" y1="8" x2="48" y2="88" stroke="rgba(255,255,255,0.06)" />
        <line x1="8" y1="48" x2="88" y2="48" stroke="rgba(255,255,255,0.06)" />

        {ISLANDS.filter((i) => i.id !== "skylab").map((isl) => {
          const ix = 48 + (isl.pos[0] / 120) * 38;
          const iz = 48 + (isl.pos[2] / 120) * 38;
          const active = telemetry.activeIslandId === isl.id;
          return (
            <circle
              key={isl.id}
              cx={ix}
              cy={iz}
              r={active ? 4.4 : 3.2}
              fill={isl.accent}
              opacity={active ? 1 : 0.72}
              className="cursor-pointer"
              onClick={() => onFlyTo(isl.id)}
            />
          );
        })}

        {/* Glider directional arrow */}
        <g transform={`translate(${px.toFixed(1)}, ${pz.toFixed(1)}) rotate(${deg.toFixed(1)})`}>
          <polygon points="0,-5 3.6,4 0,2 -3.6,4" fill="#ffffff" />
        </g>
      </svg>
      <div className="absolute bottom-1 inset-x-0 text-center font-mono text-[9px] text-slate-300/80 pointer-events-none">
        ALT {telemetry.y}m
      </div>
    </div>
  );
}

/** Sleek Translucent Dossier Modal (About, Experience, Writing, Elsewhere) */
export function DossierModal({ tab = "about", onChangeTab, onClose, onOpenPaper, onOpenChess, onFlyTo, relics }) {
  const tabs = [
    { id: "about", label: "About & Links" },
    { id: "experience", label: "Experience" },
    { id: "writing", label: "Writing & Data" },
    { id: "elsewhere", label: "Elsewhere ✦" },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 backdrop-blur-md p-4">
      <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl bg-slate-900/95 border border-white/15 shadow-2xl text-slate-100">
        {/* Header Tabs */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 sticky top-0 bg-slate-900/95 backdrop-blur z-10">
          <div className="flex items-center gap-1.5 flex-wrap">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => onChangeTab(t.id)}
                className={`px-3 py-1 rounded-lg text-xs font-mono transition ${
                  tab === t.id
                    ? "bg-white/15 text-white border border-white/25"
                    : "text-slate-400 hover:text-white hover:bg-white/5"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 flex items-center justify-center text-sm"
          >
            ✕
          </button>
        </div>

        <div className="p-6 space-y-5">
          {tab === "about" && (
            <>
              <div>
                <div className="text-xs font-mono uppercase tracking-wider text-sky-300 mb-1">
                  {PROFILE.tagline}
                </div>
                <h2 className="text-2xl font-semibold text-white">{PROFILE.name}</h2>
                <div className="space-y-2.5 mt-3">
                  {PROFILE.bio.map((para, i) => (
                    <p key={i} className="text-sm text-slate-300 leading-relaxed">
                      {para}
                    </p>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {PROFILE.links.map((l) => (
                  <a
                    key={l.label}
                    href={l.href}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white border border-white/10 transition"
                  >
                    {l.label} ↗
                  </a>
                ))}
              </div>

              <div className="rounded-xl bg-white/5 border border-white/10 p-4 space-y-2">
                <div className="text-xs font-mono uppercase text-slate-400">Quick-Jump Interactive Exhibits</div>
                <div className="grid sm:grid-cols-2 gap-2">
                  {PAPERS.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => onOpenPaper(p.id)}
                      className="text-left rounded-lg bg-slate-950/60 hover:bg-slate-950 border border-white/10 p-2.5 transition"
                    >
                      <div className="text-[10px] font-mono text-teal-300">{p.venueTag}</div>
                      <div className="text-xs font-medium text-white mt-0.5">{p.shortTitle} Interactive Lab →</div>
                    </button>
                  ))}
                  <button
                    onClick={onOpenChess}
                    className="text-left rounded-lg bg-slate-950/60 hover:bg-slate-950 border border-amber-400/20 p-2.5 transition"
                  >
                    <div className="text-[10px] font-mono text-amber-300">USCF National Master</div>
                    <div className="text-xs font-medium text-white mt-0.5">Play 3D Smothered Mate-in-2 →</div>
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === "experience" && (
            <div className="space-y-4">
              {EXPERIENCE.map((item) => (
                <div
                  key={item.org}
                  className="rounded-xl bg-white/5 border border-white/10 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm font-semibold text-white hover:text-violet-300 transition"
                    >
                      {item.org} ↗
                    </a>
                    <span className="text-[11px] font-mono text-slate-400">
                      {item.period} · {item.elevation}
                    </span>
                  </div>
                  <div className="space-y-2.5 border-l border-white/10 pl-3.5">
                    {item.roles.map((r) => (
                      <div key={r.role} className="space-y-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="text-xs font-medium text-violet-300">{r.role}</span>
                          <span className="text-[10px] font-mono text-slate-400">{r.period}</span>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">{r.summary}</p>
                        {r.href && (
                          <a
                            href={r.href}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block text-[11px] text-sky-300 hover:underline"
                          >
                            Read Proposal PDF ↗
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <div className="rounded-xl bg-sky-500/10 border border-sky-400/25 p-4 space-y-1">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-white">{EDUCATION.institution}</span>
                  <span className="text-[11px] font-mono text-sky-300">{EDUCATION.years}</span>
                </div>
                <div className="text-xs text-sky-200">{EDUCATION.degree}</div>
                <p className="text-xs text-slate-300 pt-1">{EDUCATION.coursework}</p>
                <p className="text-[11px] text-slate-400">{EDUCATION.directedStudies}</p>
              </div>
            </div>
          )}

          {tab === "writing" && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Data Editor at the Yale Daily News, Features Editor at Yale Scientific Magazine, essays &amp; poetry.
              </p>
              {WRITING.map((w) => (
                <a
                  key={w.title}
                  href={w.href}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 p-4 transition"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="text-sm font-semibold text-white">{w.title} ↗</div>
                    <span className="text-[11px] font-mono text-rose-300 shrink-0">{w.outlet}</span>
                  </div>
                </a>
              ))}
            </div>
          )}

          {tab === "elsewhere" && (
            <div className="space-y-4">
              <div className="rounded-xl bg-fuchsia-500/10 border border-fuchsia-400/30 p-4 space-y-2">
                <div className="text-xs font-mono uppercase tracking-wider text-fuchsia-300">
                  Secret Reality · Relics Collected ({relics.size}/5)
                </div>
                <h3 className="text-lg font-semibold text-white">The Aperiodic Event Horizon</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Hidden across this archipelago are 5 mathematical &amp; personal relics. Discovering all 5 — or
                  typing <code className="text-fuchsia-300">elsewhere</code> in the hidden root terminal (press{" "}
                  <kbd className="px-1.5 py-0.5 rounded bg-white/10">`</kbd>) — ignites the swirling black-hole
                  portal floating at altitude 74m above the Aperiodic Sky Lab.
                </p>
              </div>

              <div className="space-y-2">
                {RELICS.map((r) => {
                  const found = relics.has(r.id);
                  return (
                    <div
                      key={r.id}
                      className={`flex items-center justify-between rounded-xl px-4 py-2.5 border ${
                        found
                          ? "bg-emerald-500/10 border-emerald-400/35 text-emerald-100"
                          : "bg-white/5 border-white/10 text-slate-300"
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold flex items-center gap-2">
                          <span>{found ? "✦" : "○"}</span>
                          <span>{r.name}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{r.hint}</div>
                      </div>
                      <button
                        onClick={() => {
                          onClose();
                          onFlyTo(r.islandId);
                        }}
                        className="text-[11px] font-mono px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white shrink-0"
                      >
                        Fly →
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function WorldHud({
  telemetry,
  realityId,
  audioEnabled,
  photoMode,
  relics,
  sweeperState,
  toast,
  onFlyTo,
  onSelectReality,
  onToggleAudio,
  onToggleTour,
  onTogglePhoto,
  onTakeSnapshot,
  onOpenTerminal,
  onOpenDossier,
  onTriggerPrompt,
  onMorphChange,
  onResetSweeper,
  onExplodeSweeper,
}) {
  if (photoMode) {
    return (
      <div className="fixed bottom-5 right-5 z-30 flex items-center gap-2">
        <button
          onClick={onTakeSnapshot}
          className="px-3.5 py-2 rounded-xl bg-white text-slate-950 text-xs font-semibold shadow-lg hover:bg-slate-200 transition"
        >
          Save PNG Snapshot
        </button>
        <button
          onClick={onTogglePhoto}
          className="px-3.5 py-2 rounded-xl bg-slate-950/75 text-white border border-white/20 text-xs font-mono backdrop-blur-md hover:bg-slate-900"
        >
          Exit Photo Mode (P)
        </button>
      </div>
    );
  }

  const visibleRealities = REALITIES.filter(
    (r) => r.id !== "elsewhere" || telemetry.portalUnlocked || realityId === "elsewhere"
  );

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* TOP BAR: Brand + Island Click-to-Fly Compass + Relics & Mini-Radar */}
      <div className="flex items-start justify-between p-4 gap-3">
        {/* Left: Compact Identity & Quick Dossier Button */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={() => onOpenDossier("about")}
            className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-slate-950/65 hover:bg-slate-900/85 border border-white/15 backdrop-blur-md text-left transition shadow-lg"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-sky-400 shadow-[0_0_10px_#38bdf8]" />
            <div>
              <div className="text-xs font-semibold text-white leading-none">AIDEN ZHOU</div>
              <div className="text-[10px] font-mono text-slate-400 mt-0.5">Dossier & Resume</div>
            </div>
          </button>
        </div>

        {/* Center: Click-to-Fly Island Compass Bar */}
        <div className="pointer-events-auto flex items-center gap-1 px-2 py-1.5 rounded-2xl bg-slate-950/65 border border-white/15 backdrop-blur-md shadow-lg max-w-[55vw] overflow-x-auto">
          {ISLANDS.map((isl) => {
            const active = telemetry.activeIslandId === isl.id;
            return (
              <button
                key={isl.id}
                onClick={() => onFlyTo(isl.id)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-medium transition flex items-center gap-1.5 ${
                  active
                    ? "bg-white/15 text-white shadow-sm"
                    : "text-slate-300 hover:text-white hover:bg-white/5"
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: isl.accent }}
                />
                <span>{isl.shortName}</span>
              </button>
            );
          })}
        </div>

        {/* Right: 5-Relic Constellation Bar + Mini-Radar */}
        <div className="pointer-events-auto flex items-start gap-2.5">
          <button
            onClick={() => onOpenDossier("elsewhere")}
            className="px-3 py-2 rounded-xl bg-slate-950/65 hover:bg-slate-900/85 border border-white/15 backdrop-blur-md text-right transition shadow-lg"
            title="View hidden relics & secret portal"
          >
            <div className="text-[10px] font-mono text-slate-400 uppercase">Relics</div>
            <div className="flex items-center gap-1 mt-1">
              {RELICS.map((r) => (
                <span
                  key={r.id}
                  className={`w-2.5 h-2.5 rounded-full transition-all ${
                    relics.has(r.id)
                      ? "bg-amber-400 shadow-[0_0_8px_#fbbf24]"
                      : "bg-white/15 border border-white/25"
                  }`}
                />
              ))}
              <span className="text-[11px] font-mono text-amber-300 ml-1">
                {relics.size}/5
              </span>
            </div>
            {telemetry.clearedRings > 0 && telemetry.clearedRings < 3 && (
              <div className="text-[9px] font-mono text-sky-300 mt-1">
                Rings {telemetry.clearedRings}/3
              </div>
            )}
          </button>

          <MiniRadar telemetry={telemetry} onFlyTo={onFlyTo} />
        </div>
      </div>

      {/* FLOATING TOAST (Relic Unlock / Achievement) */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 px-5 py-2.5 rounded-2xl bg-slate-950/88 border border-amber-400/50 text-amber-200 shadow-[0_0_30px_rgba(251,191,36,0.28)] backdrop-blur-md text-xs font-mono tracking-wide animate-pulse">
          ✦ {toast}
        </div>
      )}

      {/* SKY LAB 3D SWEEPER LIVE CONTROL BAR (shows automatically when visiting Sky Lab!) */}
      {telemetry.activeIslandId === "skylab" && sweeperState && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 pointer-events-auto flex flex-wrap items-center gap-3 px-4 py-2 rounded-2xl bg-slate-950/80 border border-amber-400/35 backdrop-blur-md shadow-xl text-xs">
          <div className="font-mono text-amber-300 font-semibold">
            3D SWEEPER · {sweeperState.status === "won" ? "CLEARED!" : sweeperState.status === "lost" ? "MINE HIT!" : `MINES ${sweeperState.minesTotal - sweeperState.flagged}`}
          </div>
          <label className="flex items-center gap-2 font-mono text-[11px] text-slate-300">
            <span>Tile(a,b) Morph</span>
            <input
              type="range"
              min="0.06"
              max="0.94"
              step="0.02"
              value={sweeperState.morphT}
              onChange={(e) => onMorphChange(parseFloat(e.target.value))}
              className="w-24 accent-amber-400"
            />
          </label>
          <button
            onClick={onResetSweeper}
            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-mono text-[11px]"
          >
            New Board
          </button>
          <button
            onClick={onExplodeSweeper}
            className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border border-amber-400/40 font-mono text-[11px]"
          >
            Explode 3D ✦
          </button>
        </div>
      )}

      {/* BOTTOM-CENTER CONTEXTUAL [E] INTERACTION PILL */}
      {telemetry.prompt && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            onClick={onTriggerPrompt}
            className="group flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-950/80 hover:bg-slate-900/95 border border-white/20 backdrop-blur-md shadow-2xl transition"
          >
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold text-slate-950"
              style={{ backgroundColor: telemetry.prompt.accent }}
            >
              E
            </span>
            <div className="text-left">
              <div className="text-xs font-semibold text-white">{telemetry.prompt.title}</div>
              <div className="text-[11px] text-slate-300">{telemetry.prompt.subtitle}</div>
            </div>
          </button>
        </div>
      )}

      {/* BOTTOM BAR: Reality Switcher + Tools + Flight Controls Hint */}
      <div className="fixed bottom-4 inset-x-4 flex flex-wrap items-end justify-between gap-3">
        {/* Bottom-Left: Reality Switcher */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 px-2 py-1.5 rounded-2xl bg-slate-950/65 border border-white/15 backdrop-blur-md shadow-lg">
          <span className="text-[10px] font-mono uppercase text-slate-400 px-1.5">Reality</span>
          {visibleRealities.map((r) => (
            <button
              key={r.id}
              onClick={() => onSelectReality(r.id)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-mono transition ${
                realityId === r.id
                  ? "bg-white text-slate-950 font-semibold"
                  : "text-slate-300 hover:text-white hover:bg-white/10"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        {/* Bottom-Right: Controls Hint + Audio, Tour, Photo, Secret Terminal */}
        <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap">
          <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/55 border border-white/10 backdrop-blur-md text-[10px] font-mono text-slate-300">
            <span>WASD Fly</span>
            <span>·</span>
            <span>SPACE/SHIFT Alt</span>
            <span>·</span>
            <span>F Boost</span>
            <span>·</span>
            <span>Drag Orbit</span>
          </div>

          <button
            onClick={onToggleAudio}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-mono border backdrop-blur-md transition ${
              audioEnabled
                ? "bg-sky-500/25 border-sky-400/50 text-sky-200"
                : "bg-slate-950/65 border-white/15 text-slate-300 hover:text-white"
            }`}
            title="Toggle Generative Web Audio Soundscape"
          >
            {audioEnabled ? "♪ Audio ON" : "♪ Audio"}
          </button>

          <button
            onClick={onToggleTour}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-mono border backdrop-blur-md transition ${
              telemetry.tourActive
                ? "bg-amber-500/25 border-amber-400/50 text-amber-200"
                : "bg-slate-950/65 border-white/15 text-slate-300 hover:text-white"
            }`}
            title="Cinematic Autopilot Tour (C)"
          >
            {telemetry.tourActive ? "Tour ON" : "Tour (C)"}
          </button>

          <button
            onClick={onTogglePhoto}
            className="px-2.5 py-1.5 rounded-xl text-[11px] font-mono bg-slate-950/65 border border-white/15 text-slate-300 hover:text-white backdrop-blur-md transition"
            title="Photo Mode (P)"
          >
            Photo (P)
          </button>

          <button
            onClick={onOpenTerminal}
            className="px-2.5 py-1.5 rounded-xl text-[11px] font-mono bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 hover:bg-emerald-500/25 backdrop-blur-md transition"
            title="Open Root Shell (`)"
          >
            &gt;_ (`)
          </button>
        </div>
      </div>
    </div>
  );
}
