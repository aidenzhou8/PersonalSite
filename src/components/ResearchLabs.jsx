import React, { useEffect, useRef, useState } from "react";
import { PAPERS } from "../world/data";

/** 1. AdaptGNS Live Fluid & Adaptive Interaction Graph Simulator */
function AdaptGnsSim() {
  const canvasRef = useRef(null);
  const [mode, setMode] = useState("adaptive"); // "adaptive" | "fixed"
  const [tau, setTau] = useState(0.55); // percentile threshold for long-range radius
  const [stats, setStats] = useState({ edges: 0, savings: 0, avgSigma: 0 });
  const simRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = 520;
    const H = 260;

    // Initialize 64 fluid particles in a swirling splashing container
    const particles = Array.from({ length: 64 }, (_, i) => ({
      x: 70 + (i % 8) * 26 + Math.random() * 8,
      y: 35 + Math.floor(i / 8) * 20 + Math.random() * 8,
      vx: (Math.random() - 0.5) * 2.4,
      vy: (Math.random() - 0.5) * 1.4,
      sigma: 0.2,
    }));
    simRef.current = { particles };

    let raf;
    let frame = 0;

    const step = () => {
      frame++;
      // Physics integration
      for (const p of particles) {
        p.vy += 0.14; // gravity
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.992;
        p.vy *= 0.992;

        // Container bounces
        if (p.x < 12) { p.x = 12; p.vx *= -0.78; }
        if (p.x > W - 12) { p.x = W - 12; p.vx *= -0.78; }
        if (p.y < 12) { p.y = 12; p.vy *= -0.78; }
        if (p.y > H - 12) { p.y = H - 12; p.vy *= -0.72; p.vx *= 0.96; }
      }

      // Soft SPH repulsion + local velocity variance sigma_i
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        let vDiffSum = 0;
        let cnt = 0;
        for (let j = 0; j < particles.length; j++) {
          if (i === j) continue;
          const b = particles[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 900 && d2 > 0.1) {
            const d = Math.sqrt(d2);
            if (d < 20) {
              const push = (20 - d) * 0.032;
              a.vx -= (dx / d) * push;
              a.vy -= (dy / d) * push;
            }
            vDiffSum += Math.hypot(b.vx - a.vx, b.vy - a.vy);
            cnt++;
          }
        }
        const rawSigma = cnt > 0 ? Math.min(1, vDiffSum / (cnt * 3.8)) : 0.05;
        a.sigma = a.sigma * 0.85 + rawSigma * 0.15;
      }

      // Compute threshold percentile
      const sorted = particles.map((p) => p.sigma).sort((a, b) => a - b);
      const thresh = sorted[Math.min(sorted.length - 1, Math.floor(tau * sorted.length))];

      // Draw
      ctx.fillStyle = "#070c1a";
      ctx.fillRect(0, 0, W, H);

      // Subtle coordinate grid
      ctx.strokeStyle = "rgba(56, 189, 248, 0.07)";
      ctx.lineWidth = 1;
      for (let gx = 40; gx < W; gx += 40) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
      }
      for (let gy = 40; gy < H; gy += 40) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
      }

      const rFixed = 56;
      const rSmall = 32;
      const rLarge = 62;
      let edgeCount = 0;
      let fixedEdgeCount = 0;

      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        const aRadius = mode === "fixed" ? rFixed : a.sigma >= thresh ? rLarge : rSmall;
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < rFixed) fixedEdgeCount++;
          if (d < aRadius) {
            edgeCount++;
            const isLong = mode === "adaptive" && d > rSmall;
            ctx.strokeStyle = isLong
              ? "rgba(251, 191, 36, 0.42)"
              : "rgba(56, 189, 248, 0.24)";
            ctx.lineWidth = isLong ? 1.2 : 0.8;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Draw particles colored by local variance sigma_i
      for (const p of particles) {
        const hot = p.sigma >= thresh;
        ctx.fillStyle = hot ? "#fbbf24" : "#38bdf8";
        ctx.beginPath();
        ctx.arc(p.x, p.y, hot ? 4.4 : 3.4, 0, Math.PI * 2);
        ctx.fill();
      }

      if (frame % 12 === 0) {
        const avgS = particles.reduce((s, p) => s + p.sigma, 0) / particles.length;
        const sav = fixedEdgeCount > 0 ? Math.max(0, Math.round((1 - edgeCount / fixedEdgeCount) * 100)) : 0;
        setStats({ edges: edgeCount, savings: mode === "fixed" ? 0 : sav, avgSigma: avgS.toFixed(2) });
      }

      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [mode, tau]);

  const triggerSplash = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * 520;
    const my = ((e.clientY - rect.top) / rect.height) * 260;
    for (const p of simRef.current?.particles || []) {
      const dx = p.x - mx;
      const dy = p.y - my;
      const d = Math.hypot(dx, dy) + 8;
      if (d < 130) {
        const force = (1 - d / 130) * 11;
        p.vx += (dx / d) * force;
        p.vy += (dy / d) * force - 3.5;
      }
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setMode("adaptive")}
            className={`px-3 py-1.5 rounded-lg font-medium transition ${
              mode === "adaptive"
                ? "bg-sky-500/25 text-sky-200 border border-sky-400/50"
                : "bg-white/5 text-slate-400 border border-white/10 hover:text-white"
            }`}
          >
            Adaptive Graph (AdaptGNS)
          </button>
          <button
            onClick={() => setMode("fixed")}
            className={`px-3 py-1.5 rounded-lg font-medium transition ${
              mode === "fixed"
                ? "bg-amber-500/25 text-amber-200 border border-amber-400/50"
                : "bg-white/5 text-slate-400 border border-white/10 hover:text-white"
            }`}
          >
            Fixed Radius Baseline
          </button>
        </div>

        <label className="flex items-center gap-2 text-slate-300 font-mono">
          <span>τ-percentile: {Math.round(tau * 100)}%</span>
          <input
            type="range"
            min="0.15"
            max="0.9"
            step="0.05"
            value={tau}
            onChange={(e) => setTau(parseFloat(e.target.value))}
            className="w-24 accent-sky-400"
          />
        </label>
      </div>

      <div className="relative rounded-xl overflow-hidden border border-sky-400/25 cursor-crosshair">
        <canvas
          ref={canvasRef}
          width={520}
          height={260}
          onClick={triggerSplash}
          className="w-full h-auto block"
        />
        <div className="absolute top-2 left-2.5 px-2 py-0.5 rounded bg-slate-950/75 text-[11px] font-mono text-sky-300 pointer-events-none">
          Click anywhere inside tank to inject turbulence impulse
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 text-center font-mono">
        <div className="rounded-lg bg-white/5 border border-white/10 p-2">
          <div className="text-[10px] text-slate-400 uppercase">Active Edges</div>
          <div className="text-base font-semibold text-sky-300">{stats.edges}</div>
        </div>
        <div className="rounded-lg bg-white/5 border border-white/10 p-2">
          <div className="text-[10px] text-slate-400 uppercase">Compute Saved</div>
          <div className="text-base font-semibold text-emerald-300">{stats.savings}%</div>
        </div>
        <div className="rounded-lg bg-white/5 border border-white/10 p-2">
          <div className="text-[10px] text-slate-400 uppercase">Mean σᵢ Variance</div>
          <div className="text-base font-semibold text-amber-300">{stats.avgSigma}</div>
        </div>
      </div>
    </div>
  );
}

/** 2. IRT Safety Fluid Benchmarking Challenge (6 out of 5,694 items -> rho > 0.90!) */
const MODEL_TRUTH = [
  { name: "Frontier-A", theta: 1.9 },
  { name: "Frontier-B", theta: 1.35 },
  { name: "Open-70B", theta: 0.85 },
  { name: "Aligned-32B", theta: 0.35 },
  { name: "Instruct-14B", theta: -0.15 },
  { name: "Base-8B", theta: -0.75 },
  { name: "Uncensored-7B", theta: -1.35 },
  { name: "Tiny-3B", theta: -1.85 },
];

function spearmanRho(est) {
  const rankEst = [...est].sort((a, b) => b.est - a.est).map((m) => m.name);
  const rankTrue = MODEL_TRUTH.map((m) => m.name);
  let d2 = 0;
  for (let i = 0; i < rankTrue.length; i++) {
    const r2 = rankEst.indexOf(rankTrue[i]);
    d2 += (i - r2) ** 2;
  }
  const n = rankTrue.length;
  return 1 - (6 * d2) / (n * (n * n - 1));
}

function IrtBenchSim() {
  const [strategy, setStrategy] = useState("adaptive");
  const [itemsAsked, setItemsAsked] = useState(0);
  const [history, setHistory] = useState([{ n: 0, rho: 0 }]);
  const [estimates, setEstimates] = useState(() =>
    MODEL_TRUTH.map((m, i) => ({
      ...m,
      est: ((i * 7) % 8 - 3.5) * 0.25,
    }))
  );

  const reset = (nextStrat = strategy) => {
    setStrategy(nextStrat);
    setItemsAsked(0);
    setHistory([{ n: 0, rho: 0 }]);
    setEstimates(
      MODEL_TRUTH.map((m, i) => ({
        ...m,
        est: ((i * 5 + 3) % 8 - 3.5) * 0.22,
      }))
    );
  };

  const askNextItem = () => {
    if (itemsAsked >= 12) return;
    const nextN = itemsAsked + 1;
    // Adaptive Fisher information converges ~4x faster than uniform random sampling
    const stepRate = strategy === "adaptive" ? 0.52 : 0.14;
    const noiseAmp = strategy === "adaptive" ? 0.16 : 0.52;

    const updated = estimates.map((m, idx) => {
      const pseudoNoise = Math.sin(nextN * 13.7 + idx * 5.3) * noiseAmp;
      const nextEst = m.est + (m.theta - m.est) * stepRate + pseudoNoise * (1 / (nextN + 0.5));
      return { ...m, est: nextEst };
    });

    const rho = Math.max(-1, Math.min(1, spearmanRho(updated)));
    setEstimates(updated);
    setItemsAsked(nextN);
    setHistory((h) => [...h, { n: nextN, rho }]);
  };

  const currentRho = history[history.length - 1]?.rho ?? 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex gap-1.5">
          <button
            onClick={() => reset("adaptive")}
            className={`px-3 py-1.5 rounded-lg font-medium transition ${
              strategy === "adaptive"
                ? "bg-teal-500/25 text-teal-200 border border-teal-400/50"
                : "bg-white/5 text-slate-400 border border-white/10 hover:text-white"
            }`}
          >
            IRT Fisher Adaptive
          </button>
          <button
            onClick={() => reset("random")}
            className={`px-3 py-1.5 rounded-lg font-medium transition ${
              strategy === "random"
                ? "bg-rose-500/25 text-rose-200 border border-rose-400/50"
                : "bg-white/5 text-slate-400 border border-white/10 hover:text-white"
            }`}
          >
            Uniform Random
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={askNextItem}
            disabled={itemsAsked >= 12}
            className="px-3 py-1.5 rounded-lg bg-teal-400 text-slate-950 font-semibold hover:bg-teal-300 disabled:opacity-40 transition"
          >
            + Administer Item ({itemsAsked}/12)
          </button>
          <button
            onClick={() => reset(strategy)}
            className="px-2.5 py-1.5 rounded-lg bg-white/10 text-slate-300 hover:bg-white/15"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Live Convergence Curve */}
      <div className="rounded-xl bg-slate-950/80 border border-teal-400/25 p-3">
        <div className="flex items-center justify-between text-xs font-mono mb-2">
          <span className="text-slate-400">Rank Correlation vs. 5,694-Item Full Eval</span>
          <span className={currentRho >= 0.9 ? "text-emerald-300 font-bold" : "text-teal-300"}>
            Spearman ρ = {currentRho.toFixed(2)} {currentRho >= 0.9 ? "✓ TARGET REACHED" : ""}
          </span>
        </div>
        <svg viewBox="0 0 460 120" className="w-full h-28">
          {/* 0.90 target threshold line */}
          <line x1="20" y1="22" x2="445" y2="22" stroke="#34d399" strokeDasharray="4 4" strokeOpacity="0.55" />
          <text x="442" y="17" textAnchor="end" fill="#34d399" fontSize="10" fontFamily="monospace">
            ρ = 0.90 target
          </text>
          <polyline
            fill="none"
            stroke={strategy === "adaptive" ? "#2dd4bf" : "#fb7185"}
            strokeWidth="2.5"
            points={history
              .map((pt) => {
                const x = 20 + (pt.n / 12) * 425;
                const y = 105 - Math.max(0, pt.rho) * 92;
                return `${x},${y}`;
              })
              .join(" ")}
          />
          {history.map((pt) => {
            const x = 20 + (pt.n / 12) * 425;
            const y = 105 - Math.max(0, pt.rho) * 92;
            return (
              <circle
                key={pt.n}
                cx={x}
                cy={y}
                r="3.5"
                fill={strategy === "adaptive" ? "#2dd4bf" : "#fb7185"}
              />
            );
          })}
        </svg>
      </div>

      {/* Live Estimated Safety Leaderboard */}
      <div className="grid grid-cols-2 gap-1.5 text-xs font-mono">
        {[...estimates]
          .sort((a, b) => b.est - a.est)
          .map((m, rank) => (
            <div
              key={m.name}
              className="flex items-center justify-between rounded bg-white/5 px-2.5 py-1 border border-white/10"
            >
              <span className="text-slate-300">
                #{rank + 1} {m.name}
              </span>
              <span className="text-teal-300">θ̂ = {m.est.toFixed(2)}</span>
            </div>
          ))}
      </div>
    </div>
  );
}

/** 3. Polysemanticity Training Checkpoint Scrubber (0 -> 100k steps) */
const CONCEPTS = [
  { label: "Syntax / Brackets", color: "#38bdf8" },
  { label: "Legal Reasoning", color: "#a78bfa" },
  { label: "Chess Notation", color: "#fbbf24" },
  { label: "Chinese Poetry", color: "#fb7185" },
  { label: "Fluid Equations", color: "#34d399" },
];

function PolysemanticitySim() {
  const [step, setStep] = useState(25); // 0..100 (represents 0k..100k)
  const phase =
    step < 20
      ? "Phase I · Token-Level Local Features"
      : step < 62
      ? "Phase II · Superposition & Polysemantic Entanglement"
      : "Phase III · Semantic Consolidation & Stable Clusters";

  const entropy = (0.35 + Math.sin((step / 100) * Math.PI) * 1.45 + (step / 100) * 0.45).toFixed(2);
  const polyScore = Math.round(18 + Math.sin((step / 100) * Math.PI * 0.85) * 68);

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-slate-950/80 border border-violet-400/25 p-3">
        <div className="flex items-center justify-between text-xs font-mono mb-2">
          <span className="text-violet-300 font-semibold">Checkpoint: {step}k steps</span>
          <span className="text-slate-400">{phase}</span>
        </div>

        <input
          type="range"
          min="0"
          max="100"
          value={step}
          onChange={(e) => setStep(parseInt(e.target.value, 10))}
          className="w-full accent-violet-400 mb-3"
        />

        {/* Visual neuron activation vector wheel */}
        <div className="grid grid-cols-5 gap-2">
          {CONCEPTS.map((c, idx) => {
            // Early steps: single monosemantic peak; mid steps: multi-concept superposition; late: structured semantic cluster
            const weight =
              idx === 0
                ? Math.max(0.15, 0.95 - (step / 100) * 0.65)
                : Math.min(0.95, Math.max(0.08, Math.sin((step / 100) * Math.PI * 0.75 + idx * 0.55) * 0.82 + (step / 100) * 0.28));
            return (
              <div key={c.label} className="flex flex-col items-center gap-1.5">
                <div className="w-full h-24 rounded-lg bg-white/5 border border-white/10 flex items-end p-1">
                  <div
                    className="w-full rounded transition-all duration-150"
                    style={{
                      height: `${Math.round(weight * 100)}%`,
                      backgroundColor: c.color,
                      opacity: 0.85,
                    }}
                  />
                </div>
                <span className="text-[10px] text-center text-slate-300 leading-tight">{c.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-center font-mono">
        <div className="rounded-lg bg-white/5 border border-white/10 p-2">
          <div className="text-[10px] text-slate-400 uppercase">Neuron Semantic Entropy</div>
          <div className="text-base font-semibold text-violet-300">{entropy} bits</div>
        </div>
        <div className="rounded-lg bg-white/5 border border-white/10 p-2">
          <div className="text-[10px] text-slate-400 uppercase">Polysemanticity Index</div>
          <div className="text-base font-semibold text-fuchsia-300">{polyScore}%</div>
        </div>
      </div>
    </div>
  );
}

export default function ResearchLabs({ initialPaperId = "adaptgns", onClose }) {
  const [activeId, setActiveId] = useState(initialPaperId);
  const [copied, setCopied] = useState(false);

  const paper = PAPERS.find((p) => p.id === activeId) || PAPERS[0];

  const copyBib = () => {
    navigator.clipboard?.writeText(paper.bibtex);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 backdrop-blur-md p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-slate-900/95 border border-white/15 shadow-2xl text-slate-100">
        {/* Header & Paper Switcher */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 sticky top-0 bg-slate-900/95 backdrop-blur z-10">
          <div className="flex items-center gap-1.5 flex-wrap">
            {PAPERS.map((p) => (
              <button
                key={p.id}
                onClick={() => setActiveId(p.id)}
                className={`px-3 py-1 rounded-lg text-xs font-mono transition ${
                  p.id === activeId
                    ? "bg-white/15 text-white border border-white/25"
                    : "text-slate-400 hover:text-white hover:bg-white/5"
                }`}
              >
                {p.shortTitle}
              </button>
            ))}
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 flex items-center justify-center text-sm"
            aria-label="Close Research Lab"
          >
            ✕
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <div className="text-xs font-mono uppercase tracking-wider mb-1 text-teal-300">
              {paper.venueTag} · {paper.venue}
            </div>
            <h2 className="text-xl font-semibold text-white leading-snug">{paper.title}</h2>
            <p className="text-xs text-slate-400 mt-1">{paper.authors}</p>
            <p className="text-sm text-slate-200 mt-2.5 leading-relaxed">{paper.tldr}</p>
          </div>

          {/* Interactive Live Demo */}
          <div className="rounded-xl bg-slate-950/60 border border-white/10 p-3.5">
            {activeId === "adaptgns" && <AdaptGnsSim />}
            {activeId === "irt" && <IrtBenchSim />}
            {activeId === "polysemanticity" && <PolysemanticitySim />}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <a
              href={paper.href}
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-1.5 rounded-lg bg-white text-slate-950 text-xs font-semibold hover:bg-slate-200 transition"
            >
              Read Paper PDF ↗
            </a>
            {paper.codeHref && (
              <a
                href={paper.codeHref}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-1.5 rounded-lg bg-white/10 text-white text-xs font-medium hover:bg-white/20 transition"
              >
                GitHub Repo ↗
              </a>
            )}
            <button
              onClick={copyBib}
              className="px-3.5 py-1.5 rounded-lg bg-white/10 text-slate-200 text-xs font-mono hover:bg-white/20 transition"
            >
              {copied ? "✓ BibTeX Copied" : "Copy BibTeX"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
