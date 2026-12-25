import React, { useState } from "react";
import { CHESS_INFO } from "../world/data";

const PIECE_GLYPH = {
  wK: "♚", wQ: "♛", wR: "♜", wB: "♝", wN: "♞", wP: "♟",
  bK: "♚", bQ: "♛", bR: "♜", bB: "♝", bN: "♞", bP: "♟",
};

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
const RANKS = [8, 7, 6, 5, 4, 3, 2, 1];

export default function ChessOverlay({ onChessStep, onSolveRelic, onClose }) {
  const [pieces, setPieces] = useState(() => CHESS_INFO.puzzle.initialPieces.map((p) => ({ ...p })));
  const [stage, setStage] = useState(0); // 0 = waiting for Qg8+, 1 = waiting for Nf7#, 2 = solved!
  const [selectedSq, setSelectedSq] = useState(null);
  const [statusMsg, setStatusMsg] = useState("White to move — find the forced Smothered Mate in 2!");
  const [showHint, setShowHint] = useState(false);

  const resetBoard = () => {
    setPieces(CHESS_INFO.puzzle.initialPieces.map((p) => ({ ...p })));
    setStage(0);
    setSelectedSq(null);
    setShowHint(false);
    setStatusMsg("White to move — find the forced Smothered Mate in 2!");
    onChessStep?.("reset");
  };

  const handleSquareClick = (sq) => {
    if (stage === 2) return;
    const occupant = pieces.find((p) => p.sq === sq);

    if (!selectedSq) {
      if (occupant && occupant.color === "w") {
        setSelectedSq(sq);
      }
      return;
    }

    if (selectedSq === sq) {
      setSelectedSq(null);
      return;
    }

    // Re-select another white piece
    if (occupant && occupant.color === "w") {
      setSelectedSq(sq);
      return;
    }

    // Validate expected move!
    if (stage === 0) {
      if (selectedSq === "b3" && sq === "g8") {
        // 1. Qg8+!!
        setSelectedSq(null);
        setPieces((prev) => prev.map((p) => (p.id === "wQ" ? { ...p, sq: "g8" } : p)));
        setStatusMsg("1. Qg8+!! Brilliant Queen sacrifice! Black is forced to play 1... Rxg8...");
        onChessStep?.("Qg8");

        setTimeout(() => {
          setPieces((prev) =>
            prev
              .filter((p) => p.id !== "wQ")
              .map((p) => (p.id === "bR" ? { ...p, sq: "g8" } : p))
          );
          setStage(1);
          setStatusMsg("1... Rxg8 (forced). Now deliver the smothered checkmate!");
        }, 700);
        return;
      }
      setSelectedSq(null);
      setStatusMsg("Not quite! Look for a dazzling check that forces Black’s Rook to block the King’s escape.");
      return;
    }

    if (stage === 1) {
      if (selectedSq === "h6" && sq === "f7") {
        // 2. Nf7#!!
        setSelectedSq(null);
        setPieces((prev) => prev.map((p) => (p.id === "wN" ? { ...p, sq: "f7" } : p)));
        setStage(2);
        setStatusMsg("2. Nf7#!! Philidor’s Legacy — Smothered Checkmate! Relic #2 Unlocked!");
        onChessStep?.("Nf7");
        onSolveRelic?.();
        return;
      }
      setSelectedSq(null);
      setStatusMsg("Almost there — check which Knight square delivers immediate smothered checkmate!");
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 backdrop-blur-md p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-slate-900/95 border border-amber-400/25 shadow-2xl text-slate-100">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-amber-300">
              USCF National Master · 4× World Youth Chess Championships
            </div>
            <h2 className="text-lg font-semibold text-white">{CHESS_INFO.puzzle.title}</h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 flex items-center justify-center text-sm"
          >
            ✕
          </button>
        </div>

        <div className="p-5 grid md:grid-cols-[296px,1fr] gap-5 items-start">
          {/* Interactive 8x8 Board synced with the giant 3D Chessboard outside! */}
          <div>
            <div className="grid grid-cols-8 rounded-xl overflow-hidden border-2 border-amber-400/40 shadow-lg select-none">
              {RANKS.map((r) =>
                FILES.map((f, fIdx) => {
                  const sq = `${f}${r}`;
                  const isLight = (r + fIdx) % 2 === 1;
                  const piece = pieces.find((p) => p.sq === sq);
                  const isSelected = selectedSq === sq;
                  return (
                    <button
                      key={sq}
                      onClick={() => handleSquareClick(sq)}
                      className={`w-9 h-9 flex items-center justify-center text-2xl transition relative ${
                        isSelected
                          ? "bg-amber-400 text-slate-950"
                          : isLight
                          ? "bg-[#cfc2ac] hover:bg-amber-200/80"
                          : "bg-[#3d526b] hover:bg-amber-600/50"
                      }`}
                      title={sq}
                    >
                      {piece && (
                        <span
                          className={
                            piece.color === "w"
                              ? "text-[#fffdf7] [text-shadow:0_1px_2px_#0f172a,0_0_3px_#0f172a]"
                              : "text-[#0f172a] [text-shadow:0_0_2px_rgba(255,255,255,0.45)]"
                          }
                        >
                          {PIECE_GLYPH[`${piece.color}${piece.type}`]}
                        </span>
                      )}
                      {f === "a" && (
                        <span className="absolute top-0.5 left-0.5 text-[8px] font-mono opacity-50 text-slate-900">
                          {r}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between mt-2.5 text-xs">
              <button
                onClick={resetBoard}
                className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200"
              >
                Reset Position
              </button>
              <button
                onClick={() => setShowHint((h) => !h)}
                className="px-3 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/30"
              >
                {showHint ? "Hide Hint" : "Show Hint"}
              </button>
            </div>
          </div>

          {/* Info & Live Feedback */}
          <div className="space-y-3.5 text-sm">
            <div
              className={`rounded-xl p-3 border text-xs leading-relaxed ${
                stage === 2
                  ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-200"
                  : "bg-amber-500/10 border-amber-400/25 text-amber-100"
              }`}
            >
              {statusMsg}
            </div>

            {showHint && stage < 2 && (
              <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs text-slate-300 font-mono">
                {stage === 0
                  ? "Hint: Click the White Queen on b3, then click g8 (1. Qg8+!!)."
                  : "Hint: Click the White Knight on h6, then click f7 (2. Nf7#!!)."}
              </div>
            )}

            <p className="text-slate-300 text-xs leading-relaxed">
              Every move you play here animates live on the giant 3D obsidian chessboard behind this window — solving
              the mate shatters the 3D Black King into golden light and unlocks{" "}
              <span className="text-amber-300 font-medium">Relic #2: Philidor’s Crown</span>.
            </p>

            <div className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-1.5 text-xs">
              <div className="text-slate-400 font-mono uppercase text-[10px]">Credentials</div>
              <div className="text-slate-100 font-medium">{CHESS_INFO.blurb}</div>
              <div className="text-slate-400 pt-1">
                Play or browse games on{" "}
                <a
                  href={CHESS_INFO.profileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-amber-300 underline hover:text-amber-200"
                >
                  chess.com/member/karpovian123 ↗
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
