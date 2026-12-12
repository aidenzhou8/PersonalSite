/**
 * Aperiodic Minesweeper ("Chiral Sweeper") engine for the Einstein monotile tiling.
 * Uses exact edge-adjacency (splitting the collinear double-a edge v2->v3 of the hat).
 * Tracks full continuum adjacency (0 < t < 1) as well as degenerate endpoint
 * adjacencies at Chevron (a = 0, b-edges only) and Comet (b = 0, a-edges only)
 * so numbers, neighbor highlights, chording, and floods always match the live shape.
 */

const SQRT3 = Math.sqrt(3);

export const SWEEPER_PRESETS = [
  { id: "small", label: "Small", tileCount: 42, mines: 7 },
  { id: "standard", label: "Standard", tileCount: 68, mines: 12 },
  { id: "large", label: "Large", tileCount: 108, mines: 21 },
];

export function getSweeperPreset(id) {
  return SWEEPER_PRESETS.find((p) => p.id === id) || SWEEPER_PRESETS[1];
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function keyOf(x, y) {
  return `${Math.round(x * 1000)},${Math.round(y * 1000)}`;
}

/**
 * Build a fresh aperiodic Minesweeper board from a continuum tile patch.
 * Each new `seed` picks a different center inside the L4 tiling so no two
 * boards ever repeat the same neighborhood geometry.
 */
export function createSweeperBoard(tiles, { presetId = "standard", seed = 0 } = {}) {
  const preset = getSweeperPreset(presetId);
  const rand = mulberry32(seed * 2654435761 + preset.tileCount * 31 + 17);

  // Seed 0 starts centered at origin; subsequent boards wander across the tiling
  let targetX = 0;
  let targetY = 0;
  if (seed > 0) {
    const angle = rand() * Math.PI * 2;
    const dist = 6 + rand() * 18;
    targetX = Math.cos(angle) * dist;
    targetY = Math.sin(angle) * dist;
  }

  // Pick closest tiles to (targetX, targetY)
  const ranked = tiles
    .map((t) => ({
      tile: t,
      d2: (t.centroid.x - targetX) ** 2 + (t.centroid.y - targetY) ** 2,
    }))
    .sort((a, b) => a.d2 - b.d2);

  const count = Math.min(preset.tileCount, ranked.length);
  const selected = ranked.slice(0, count).map((r) => r.tile);

  // Build exact edge-sharing adjacency maps (splitting double-a edge 2->3)
  // Track full (a + b), b-only (Chevron, a = 0), and a-only (Comet, b = 0) edges
  const edgeToTiles = new Map();
  const bEdgeToTiles = new Map();
  const aEdgeToTiles = new Map();
  const edgeGeom = new Map();

  for (const t of selected) {
    const { vxA, vyA, vxB, vyB, id } = t;
    for (let i = 0; i < 13; i++) {
      const j = (i + 1) % 13;
      const isAEdge = Math.hypot(vxA[j] - vxA[i], vyA[j] - vyA[i]) > 1e-4;
      const isBEdge = Math.hypot(vxB[j] - vxB[i], vyB[j] - vyB[i]) > 1e-4;
      const segs =
        i === 2
          ? [
              [
                vxA[i], vyA[i], vxB[i], vyB[i],
                (vxA[i] + vxA[j]) * 0.5, (vyA[i] + vyA[j]) * 0.5,
                (vxB[i] + vxB[j]) * 0.5, (vyB[i] + vyB[j]) * 0.5,
              ],
              [
                (vxA[i] + vxA[j]) * 0.5, (vyA[i] + vyA[j]) * 0.5,
                (vxB[i] + vxB[j]) * 0.5, (vyB[i] + vyB[j]) * 0.5,
                vxA[j], vyA[j], vxB[j], vyB[j],
              ],
            ]
          : [[vxA[i], vyA[i], vxB[i], vyB[i], vxA[j], vyA[j], vxB[j], vyB[j]]];

      for (const s of segs) {
        const [ax0, ay0, bx0, by0, ax1, ay1, bx1, by1] = s;
        const k0 = keyOf(ax0 + SQRT3 * bx0, ay0 + SQRT3 * by0);
        const k1 = keyOf(ax1 + SQRT3 * bx1, ay1 + SQRT3 * by1);
        const ek = k0 < k1 ? `${k0}|${k1}` : `${k1}|${k0}`;
        let set = edgeToTiles.get(ek);
        if (!set) {
          set = [];
          edgeToTiles.set(ek, set);
          edgeGeom.set(ek, { ax0, ay0, bx0, by0, ax1, ay1, bx1, by1 });
        }
        if (!set.includes(id)) set.push(id);

        if (isBEdge) {
          let bSet = bEdgeToTiles.get(ek);
          if (!bSet) {
            bSet = [];
            bEdgeToTiles.set(ek, bSet);
          }
          if (!bSet.includes(id)) bSet.push(id);
        }
        if (isAEdge) {
          let aSet = aEdgeToTiles.get(ek);
          if (!aSet) {
            aSet = [];
            aEdgeToTiles.set(ek, aSet);
          }
          if (!aSet.includes(id)) aSet.push(id);
        }
      }
    }
  }

  // Keep only the largest edge-connected component (guaranteed contiguous arena)
  const buildAdjFromEdges = (map) => {
    const adj = new Map(selected.map((t) => [t.id, []]));
    for (const ids of map.values()) {
      if (ids.length === 2) {
        adj.get(ids[0]).push(ids[1]);
        adj.get(ids[1]).push(ids[0]);
      }
    }
    return adj;
  };
  const rawAdj = buildAdjFromEdges(edgeToTiles);
  const rawChevronAdj = buildAdjFromEdges(bEdgeToTiles);
  const rawCometAdj = buildAdjFromEdges(aEdgeToTiles);

  const rootId = selected[0]?.id;
  const connected = new Set();
  if (rootId !== undefined) {
    const queue = [rootId];
    connected.add(rootId);
    for (let h = 0; h < queue.length; h++) {
      const cur = queue[h];
      for (const nb of rawAdj.get(cur) || []) {
        if (!connected.has(nb)) {
          connected.add(nb);
          queue.push(nb);
        }
      }
    }
  }

  const arenaTiles = selected.filter((t) => connected.has(t.id));
  const tileIds = new Set(arenaTiles.map((t) => t.id));
  const filterAdj = (adjMap) => {
    const out = new Map();
    for (const t of arenaTiles) {
      const uniqueNbs = Array.from(new Set((adjMap.get(t.id) || []).filter((nid) => tileIds.has(nid))));
      out.set(t.id, uniqueNbs);
    }
    return out;
  };
  const neighbors = filterAdj(rawAdj);
  const chevronNeighbors = filterAdj(rawChevronAdj);
  const cometNeighbors = filterAdj(rawCometAdj);

  // Extract outer perimeter edges of the connected arena
  const borderEdges = [];
  for (const [ek, ids] of edgeToTiles.entries()) {
    const inArena = ids.filter((id) => tileIds.has(id));
    if (inArena.length === 1) {
      borderEdges.push(edgeGeom.get(ek));
    }
  }

  // Compute arena center (in A, B components) and bounding radius for camera framing
  let sumAx = 0;
  let sumAy = 0;
  let sumBx = 0;
  let sumBy = 0;
  for (const t of arenaTiles) {
    sumAx += t.cxA;
    sumAy += t.cyA;
    sumBx += t.cxB;
    sumBy += t.cyB;
  }
  const n = arenaTiles.length || 1;
  const centerAx = sumAx / n;
  const centerAy = sumAy / n;
  const centerBx = sumBx / n;
  const centerBy = sumBy / n;
  const centerHatX = centerAx + SQRT3 * centerBx;
  const centerHatY = centerAy + SQRT3 * centerBy;

  let maxR = 4;
  for (const t of arenaTiles) {
    const d = Math.hypot(t.centroid.x - centerHatX, t.centroid.y - centerHatY) + t.radius;
    if (d > maxR) maxR = d;
  }

  const mineTotal = Math.min(preset.mines, Math.max(1, arenaTiles.length - 9));

  return {
    presetId: preset.id,
    seed,
    status: "ready", // "ready" | "playing" | "won" | "lost"
    tileIds,
    tileList: arenaTiles.map((t) => t.id),
    neighbors,
    chevronNeighbors,
    cometNeighbors,
    borderEdges,
    centerAx,
    centerAy,
    centerBx,
    centerBy,
    arenaRadius: maxR,
    mineTotal,
    safeTotal: arenaTiles.length - mineTotal,
    mines: new Set(),
    counts: new Map(),
    chevronCounts: new Map(),
    cometCounts: new Map(),
    revealed: new Set(),
    flagged: new Set(),
    detonatedId: null,
    startedAt: null,
    finishedAt: null,
  };
}

export function getActiveSweeperNeighbors(board, morphVal = 1 / 3) {
  if (!board) return new Map();
  if (morphVal <= 0.015 && board.chevronNeighbors) return board.chevronNeighbors;
  if (morphVal >= 0.985 && board.cometNeighbors) return board.cometNeighbors;
  return board.neighbors;
}

export function getActiveSweeperCounts(board, morphVal = 1 / 3) {
  if (!board) return new Map();
  if (morphVal <= 0.015 && board.chevronCounts) return board.chevronCounts;
  if (morphVal >= 0.985 && board.cometCounts) return board.cometCounts;
  return board.counts;
}

function buildCounts(tileList, adjMap, mines) {
  const counts = new Map();
  for (const id of tileList) {
    let c = 0;
    for (const nb of adjMap.get(id) || []) {
      if (mines.has(nb)) c++;
    }
    counts.set(id, c);
  }
  return counts;
}

function populateMines(board, safeStartId) {
  const excluded = new Set([safeStartId, ...(board.neighbors.get(safeStartId) || [])]);
  let pool = board.tileList.filter((id) => !excluded.has(id));
  if (pool.length < board.mineTotal) {
    pool = board.tileList.filter((id) => id !== safeStartId);
  }

  // Fisher-Yates shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  const mines = new Set(pool.slice(0, board.mineTotal));
  const counts = buildCounts(board.tileList, board.neighbors, mines);
  const chevronCounts = buildCounts(board.tileList, board.chevronNeighbors || board.neighbors, mines);
  const cometCounts = buildCounts(board.tileList, board.cometNeighbors || board.neighbors, mines);

  return { mines, counts, chevronCounts, cometCounts };
}

/**
 * Reveal a tile (or chord a satisfied revealed numbered tile).
 * Uses active edge-adjacency for the current Tile(a, b) morph value.
 */
export function revealSweeperTile(board, tileId, morphVal = 1 / 3) {
  if (!board || !board.tileIds.has(tileId)) {
    return { board, event: "noop", newlyRevealed: [] };
  }
  if (board.status === "won" || board.status === "lost") {
    return { board, event: "noop", newlyRevealed: [] };
  }

  const activeNeighbors = getActiveSweeperNeighbors(board, morphVal);
  const activeCounts = getActiveSweeperCounts(board, morphVal);

  // Chording: clicking an already-revealed numbered tile whose adjacent flags == count
  if (board.revealed.has(tileId)) {
    const needed = activeCounts.get(tileId) || 0;
    if (needed <= 0) return { board, event: "noop", newlyRevealed: [] };
    const nbs = activeNeighbors.get(tileId) || [];
    let flagCount = 0;
    for (const nb of nbs) {
      if (board.flagged.has(nb)) flagCount++;
    }
    if (flagCount !== needed) return { board, event: "noop", newlyRevealed: [] };

    const targets = nbs.filter((nb) => !board.revealed.has(nb) && !board.flagged.has(nb));
    if (targets.length === 0) return { board, event: "noop", newlyRevealed: [] };

    let cur = board;
    const allNew = [];
    let finalEvent = "chord";
    for (const tid of targets) {
      const res = revealSweeperTile(cur, tid, morphVal);
      cur = res.board;
      allNew.push(...res.newlyRevealed);
      if (res.event === "loss" || res.event === "win") {
        finalEvent = res.event;
        break;
      }
    }
    return { board: cur, event: finalEvent, newlyRevealed: allNew };
  }

  if (board.flagged.has(tileId)) {
    return { board, event: "noop", newlyRevealed: [] };
  }

  const next = {
    ...board,
    mines: board.mines,
    counts: board.counts,
    chevronCounts: board.chevronCounts,
    cometCounts: board.cometCounts,
    revealed: new Set(board.revealed),
    flagged: new Set(board.flagged),
  };

  if (next.status === "ready") {
    const { mines, counts, chevronCounts, cometCounts } = populateMines(next, tileId);
    next.mines = mines;
    next.counts = counts;
    next.chevronCounts = chevronCounts;
    next.cometCounts = cometCounts;
    next.status = "playing";
    next.startedAt = performance.now();
  }

  if (next.mines.has(tileId)) {
    next.status = "lost";
    next.detonatedId = tileId;
    next.finishedAt = performance.now();
    return { board: next, event: "loss", newlyRevealed: [] };
  }

  const nextActiveNeighbors = getActiveSweeperNeighbors(next, morphVal);
  const nextActiveCounts = getActiveSweeperCounts(next, morphVal);

  // BFS flood-fill from tileId (expanding through zero-count tiles)
  const queue = [tileId];
  const newlyRevealed = [];
  next.revealed.add(tileId);
  newlyRevealed.push(tileId);

  for (let h = 0; h < queue.length; h++) {
    const cur = queue[h];
    if ((nextActiveCounts.get(cur) || 0) !== 0) continue;
    for (const nb of nextActiveNeighbors.get(cur) || []) {
      if (!next.revealed.has(nb) && !next.flagged.has(nb) && !next.mines.has(nb)) {
        next.revealed.add(nb);
        newlyRevealed.push(nb);
        queue.push(nb);
      }
    }
  }

  if (next.revealed.size >= next.safeTotal) {
    next.status = "won";
    next.finishedAt = performance.now();
    // Auto-flag every remaining mine cleanly
    for (const mid of next.mines) {
      next.flagged.add(mid);
    }
    return { board: next, event: "win", newlyRevealed };
  }

  return { board: next, event: "open", newlyRevealed };
}

export function toggleSweeperFlag(board, tileId) {
  if (!board || !board.tileIds.has(tileId)) return board;
  if (board.status === "won" || board.status === "lost") return board;
  if (board.revealed.has(tileId)) return board;

  const flagged = new Set(board.flagged);
  if (flagged.has(tileId)) flagged.delete(tileId);
  else flagged.add(tileId);

  return { ...board, flagged };
}
