import React, { useEffect, useRef, useState } from "react";
import { ISLANDS, REALITIES } from "../world/data";

export default function TerminalOverlay({ onCommand, onClose, relicsCount }) {
  const [input, setInput] = useState("");
  const [lines, setLines] = useState([
    "APERIODIC ARCHIPELAGO KERNEL v2.0 — ROOT SHELL UNLOCKED",
    `Relics Discovered: ${relicsCount}/5 · Type 'help' to see world-bending commands.`,
  ]);
  const inputRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lines]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const raw = input.trim();
    if (!raw) return;
    setInput("");

    const [cmd, ...args] = raw.toLowerCase().split(/\s+/);
    const out = [`> ${raw}`];

    if (cmd === "clear") {
      setLines([]);
      return;
    }
    if (cmd === "exit" || cmd === "quit") {
      onClose();
      return;
    }
    if (cmd === "help") {
      out.push(
        "  tp <citadel|observatory|chess|spire|garden|skylab>  Teleport glider",
        "  reality <twilight|daylight|eclipse|blueprint|chalkboard|risograph|elsewhere>",
        "  morph <0.05..0.95>   Morph 3D Einstein Tile(a,b) geometry live",
        "  gravity <number>     Alter 3D rigid-body & flight gravity (try 0.2 or -0.5!)",
        "  hyperdrive           Toggle warp-speed starlight streaks",
        "  explode              Detonate the 3D Sky Lab Sweeper tiles in rigid-body physics",
        "  elsewhere            Ignite the secret Event Horizon Portal & invert reality",
        "  tour                 Toggle cinematic orbital autopilot tour",
        "  relics               Show secret relic unlock hints",
        "  whoami               Print Aiden Zhou dossier summary",
        "  clear / exit"
      );
    } else if (cmd === "whoami") {
      out.push(
        "  Aiden Zhou — Member of Technical Staff @ Cohere (Post-Training & RL Infra)",
        "  Yale University (B.S./M.S. CS & Math, on leave) · ICML/NeurIPS · USCF National Master"
      );
    } else if (cmd === "relics") {
      out.push(
        "  1. The Reflected Hat  — Click/inspect the golden reflected monotile on Hat Citadel",
        "  2. Philidor’s Crown   — Solve the Smothered Mate-in-2 on East Island (Chess)",
        "  3. Root Shell         — Unlocked simply by opening this terminal!",
        "  4. Orbital Resonance  — Fly through all 3 glowing sky boost rings",
        "  5. Sky Lab Architect  — Win the 3D Aperiodic Minesweeper on Sky Lab"
      );
    } else if (cmd === "tp") {
      const target = ISLANDS.find((i) => i.id === args[0]);
      if (!target) {
        out.push(`  Unknown island '${args[0] || ""}'. Try: ${ISLANDS.map((i) => i.id).join(", ")}`);
      } else {
        onCommand("tp", target.id);
        out.push(`  Engaging autopilot glide -> ${target.name}...`);
      }
    } else if (cmd === "reality") {
      const target = REALITIES.find((r) => r.id === args[0]);
      if (!target) {
        out.push(`  Unknown reality. Try: ${REALITIES.map((r) => r.id).join(", ")}`);
      } else {
        onCommand("reality", target.id);
        out.push(`  Shifted reality shader matrix -> ${target.label}`);
      }
    } else if (cmd === "morph") {
      const v = parseFloat(args[0]);
      if (Number.isNaN(v)) {
        out.push("  Usage: morph 0.366  (0.05=Chevron, 0.366=Hat, 0.5=Equilateral, 0.634=Turtle, 0.92=Comet)");
      } else {
        onCommand("morph", v);
        out.push(`  Morphed 3D Tile(a, b) continuum to t = ${v.toFixed(3)}`);
      }
    } else if (cmd === "gravity") {
      const g = parseFloat(args[0]);
      if (Number.isNaN(g)) {
        out.push("  Usage: gravity 0.25  (default 1.0)");
      } else {
        onCommand("gravity", g);
        out.push(`  World gravity constant set to ${g}g`);
      }
    } else if (cmd === "hyperdrive") {
      const res = onCommand("hyperdrive");
      out.push(`  Hyperdrive warp streaks: ${res ? "ENGAGED" : "DISENGAGED"}`);
    } else if (cmd === "explode") {
      onCommand("explode");
      out.push("  Detonating 3D Einstein Sweeper board into rigid-body physics!");
    } else if (cmd === "elsewhere") {
      onCommand("elsewhere");
      out.push("  Event Horizon Portal IGNITED at altitude y = 74. Shifting to /elsewhere...");
    } else if (cmd === "tour") {
      const active = onCommand("tour");
      out.push(`  Cinematic Autopilot Tour: ${active ? "ON" : "OFF"}`);
    } else {
      out.push(`  Unknown command '${cmd}'. Type 'help' for commands.`);
    }

    setLines((prev) => [...prev, ...out]);
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 flex justify-center p-4 pointer-events-none">
      <div className="w-full max-w-2xl rounded-2xl bg-slate-950/92 border border-emerald-400/40 shadow-[0_0_50px_rgba(16,185,129,0.2)] backdrop-blur-xl pointer-events-auto overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 border-b border-emerald-400/20 bg-emerald-950/30">
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>root@aidenzhou.dev:~/archipelago</span>
          </div>
          <button
            onClick={onClose}
            className="text-xs font-mono text-slate-400 hover:text-white px-2 py-0.5 rounded bg-white/5"
          >
            ESC / `
          </button>
        </div>

        <div className="h-52 overflow-y-auto px-4 py-3 font-mono text-xs text-emerald-200/90 space-y-1">
          {lines.map((l, idx) => (
            <div key={idx} className={l.startsWith(">") ? "text-white font-semibold" : ""}>
              {l}
            </div>
          ))}
          <div ref={endRef} />
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2 px-4 py-2.5 border-t border-emerald-400/20 bg-black/40">
          <span className="font-mono text-xs text-emerald-400">$</span>
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="try: reality eclipse | morph 0.78 | explode | hyperdrive | elsewhere"
            className="flex-1 bg-transparent outline-none font-mono text-xs text-white placeholder:text-slate-500"
          />
        </form>
      </div>
    </div>
  );
}
