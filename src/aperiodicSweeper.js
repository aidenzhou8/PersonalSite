/**
 * Aperiodic Minesweeper ("Chiral Sweeper") engine for the Einstein monotile tiling.
 * Uses exact edge-adjacency (splitting the collinear double-a edge v2->v3 of the hat)
 * so adjacency is topologically invariant across the entire Tile(a, b) morph continuum.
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

  // Build exact edge-sharing adjacency map (splitting double-a edge 2->3)
  const edgeToTiles = new Map();
  const edgeGeom = new Map();

  for (const t of selected) {
    const { vxA, vyA, vxB, vyB, id } = t;
    for (let i = 0; i < 13; i++) {
      const j = (i + 1) % 13;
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
      }
    }
  }

  // Keep only the largest edge-connected component (guaranteed contiguous arena)
  const rawAdj = new Map(selected.map((t) => [t.id, []]));
  for (const ids of edgeToTiles.values()) {
    if (ids.length === 2) {
      rawAdj.get(ids[0]).push(ids[1]);
      rawAdj.get(ids[1]).push(ids[0]);
    }
  }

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
  const neighbors = new Map();
  for (const t of arenaTiles) {
    const uniqueNbs = Array.from(new Set((rawAdj.get(t.id) || []).filter((nid) => tileIds.has(nid))));
    neighbors.set(t.id, uniqueNbs);
  }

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
    revealed: new Set(),
    flagged: new Set(),
    detonatedId: null,
    startedAt: null,
    finishedAt: null,
  };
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
  const counts = new Map();
  for (const id of board.tileList) {
    let c = 0;
    for (const nb of board.neighbors.get(id) || []) {
      if (mines.has(nb)) c++;
    }
    counts.set(id, c);
  }

  return { mines, counts };
}

/**
 * Reveal a tile (or chord a satisfied revealed numbered tile).
 * Mutates a shallow-cloned board cleanly for predictable state updates.
 */
export function revealSweeperTile(board, tileId) {
  if (!board || !board.tileIds.has(tileId)) {
    return { board, event: "noop", newlyRevealed: [] };
  }
  if (board.status === "won" || board.status === "lost") {
    return { board, event: "noop", newlyRevealed: [] };
  }

  // Chording: clicking an already-revealed numbered tile whose adjacent flags == count
  if (board.revealed.has(tileId)) {
    const needed = board.counts.get(tileId) || 0;
    if (needed <= 0) return { board, event: "noop", newlyRevealed: [] };
    const nbs = board.neighbors.get(tileId) || [];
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
      const res = revealSweeperTile(cur, tid);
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
    revealed: new Set(board.revealed),
    flagged: new Set(board.flagged),
  };

  if (next.status === "ready") {
    const { mines, counts } = populateMines(next, tileId);
    next.mines = mines;
    next.counts = counts;
    next.status = "playing";
    next.startedAt = performance.now();
  }

  if (next.mines.has(tileId)) {
    next.status = "lost";
    next.detonatedId = tileId;
    next.finishedAt = performance.now();
    return { board: next, event: "loss", newlyRevealed: [] };
  }

  // BFS flood-fill from tileId (expanding through zero-count tiles)
  const queue = [tileId];
  const newlyRevealed = [];
  next.revealed.add(tileId);
  newlyRevealed.push(tileId);

  for (let h = 0; h < queue.length; h++) {
    const cur = queue[h];
    if ((next.counts.get(cur) || 0) !== 0) continue;
    for (const nb of next.neighbors.get(cur) || []) {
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
