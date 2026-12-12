import React, { useEffect, useMemo, useRef } from "react";
import { HAT_OUTLINE, generateEinsteinContinuum, generateEinsteinTiles } from "./einsteinPattern";
import {
  createSweeperBoard,
  getActiveSweeperCounts,
  getActiveSweeperNeighbors,
  revealSweeperTile,
  toggleSweeperFlag,
} from "./aperiodicSweeper";

const HAT_MORPH = 1 / 3;

// Non-collinear anchor vertices on Tile(a, b) with large area across all t in [0, 1]
const VC_I0 = 1;
const VC_I1 = 6;
const VC_I2 = 10;

function minEdgeDistPoly(px, py, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l2 = dx * dx + dy * dy;
    if (l2 < 1e-10) continue;
    const u = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l2));
    const d = Math.hypot(px - (a.x + u * dx), py - (a.y + u * dy));
    if (d < best) best = d;
  }
  return best;
}

function pointInPts(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x;
    const yi = pts[i].y;
    const xj = pts[j].x;
    const yj = pts[j].y;
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Precompute smooth interior visual-center barycentric weights (on vertices [1, 6, 10])
 * and inscribed clearance radius across the entire Tile(a, b) continuum t in [0, 1].
 * Barycentric coordinates are invariant under rotations, translations, and reflections,
 * so every tile's visual center is computed in O(1) per frame.
 */
function buildVisualCenterLUT(tile0, steps = 64) {
  if (!tile0 || !tile0.vxA) return null;
  const lut = new Array(steps + 1);
  const grid = 28;
  const pts = new Array(13);

  for (let s = 0; s <= steps; s++) {
    const m = s / steps;
    const th = m * (Math.PI / 2);
    const A = 2 * Math.sin(th);
    const B = 2 * Math.cos(th);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let k = 0; k < 13; k++) {
      const x = A * tile0.vxA[k] + B * tile0.vxB[k];
      const y = A * tile0.vyA[k] + B * tile0.vyB[k];
      pts[k] = { x, y };
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }

    let wx = 0;
    let wy = 0;
    let wsum = 0;
    for (let ix = 0; ix <= grid; ix++) {
      const x = minX + (maxX - minX) * ((ix + 0.5) / (grid + 1));
      for (let iy = 0; iy <= grid; iy++) {
        const y = minY + (maxY - minY) * ((iy + 0.5) / (grid + 1));
        if (!pointInPts(x, y, pts)) continue;
        const d = minEdgeDistPoly(x, y, pts);
        const d2 = d * d;
        const w = d2 * d2 * d2; // d^6 smooth interior weighting
        wx += x * w;
        wy += y * w;
        wsum += w;
      }
    }

    const vx = wsum > 0 ? wx / wsum : A * tile0.cxA + B * tile0.cxB;
    const vy = wsum > 0 ? wy / wsum : A * tile0.cyA + B * tile0.cyB;
    const r = minEdgeDistPoly(vx, vy, pts);

    const p0 = pts[VC_I0];
    const p1 = pts[VC_I1];
    const p2 = pts[VC_I2];
    const det = (p1.x - p0.x) * (p2.y - p0.y) - (p2.x - p0.x) * (p1.y - p0.y);
    const w1 = ((vx - p0.x) * (p2.y - p0.y) - (p2.x - p0.x) * (vy - p0.y)) / det;
    const w2 = ((p1.x - p0.x) * (vy - p0.y) - (vx - p0.x) * (p1.y - p0.y)) / det;
    const w0 = 1 - w1 - w2;
    lut[s] = { w0, w1, w2, r };
  }
  return lut;
}

function sampleVisualCenter(lut, morphVal) {
  if (!lut || lut.length === 0) return null;
  const maxIdx = lut.length - 1;
  const f = Math.max(0, Math.min(1, morphVal)) * maxIdx;
  const i0 = Math.floor(f);
  const i1 = Math.min(maxIdx, i0 + 1);
  const u = f - i0;
  const a = lut[i0];
  const b = lut[i1];
  return {
    w0: a.w0 + (b.w0 - a.w0) * u,
    w1: a.w1 + (b.w1 - a.w1) * u,
    w2: a.w2 + (b.w2 - a.w2) * u,
    r: a.r + (b.r - a.r) * u,
  };
}

const THEME_TILING = {
  light: {
    isLightSurface: true,
    accent: [2, 132, 199],
    muted: [17, 17, 17],
    refAlpha: 0.21,
    baseAlpha: 0.095,
    revealedFill: "rgba(248, 247, 244, 0.78)",
    metatiles: { H: [2, 132, 199], P: [180, 112, 48], F: [71, 85, 105], T: [15, 118, 110] },
    finaleColors: { H: [2, 132, 199], P: [217, 119, 6], F: [124, 58, 237], T: [13, 148, 136] },
    sweeperNums: { 1: "#0284c7", 2: "#0d9488", 3: "#d97706", 4: "#e11d48", 5: "#7c3aed", 6: "#111111" },
  },
  dark: {
    isLightSurface: false,
    accent: [56, 189, 248],
    muted: [244, 244, 245],
    refAlpha: 0.16,
    baseAlpha: 0.075,
    revealedFill: "rgba(9, 9, 11, 0.72)",
    metatiles: { H: [56, 189, 248], P: [245, 178, 92], F: [148, 163, 184], T: [45, 212, 191] },
    finaleColors: { H: [56, 189, 248], P: [251, 191, 36], F: [167, 139, 250], T: [45, 212, 191] },
    sweeperNums: { 1: "#38bdf8", 2: "#2dd4bf", 3: "#fbbf24", 4: "#fb7185", 5: "#a78bfa", 6: "#f4f4f5" },
  },
  chalkboard: {
    isLightSurface: false,
    accent: [243, 210, 107],
    muted: [243, 241, 232],
    refAlpha: 0.34,
    baseAlpha: 0.135,
    revealedFill: "rgba(19, 39, 31, 0.78)",
    metatiles: { H: [243, 210, 107], P: [244, 162, 97], F: [194, 207, 199], T: [129, 216, 185] },
    finaleColors: { H: [243, 210, 107], P: [244, 162, 97], F: [242, 132, 130], T: [129, 216, 185] },
    sweeperNums: { 1: "#f3d26b", 2: "#81d8b9", 3: "#f4a261", 4: "#f28482", 5: "#d4b2f8", 6: "#f3f1e8" },
  },
  cobalt: {
    isLightSurface: false,
    accent: [255, 255, 255],
    muted: [224, 240, 255],
    refAlpha: 0.38,
    baseAlpha: 0.175,
    revealedFill: "rgba(12, 54, 125, 0.74)",
    metatiles: { H: [255, 255, 255], P: [253, 224, 71], F: [186, 230, 253], T: [153, 246, 228] },
    finaleColors: { H: [255, 255, 255], P: [253, 224, 71], F: [253, 164, 175], T: [153, 246, 228] },
    sweeperNums: { 1: "#ffffff", 2: "#99f6e4", 3: "#fde047", 4: "#fda4af", 5: "#ddd6fe", 6: "#ffffff" },
  },
  risograph: {
    isLightSurface: true,
    accent: [200, 62, 43],
    muted: [28, 25, 23],
    refAlpha: 0.28,
    baseAlpha: 0.115,
    revealedFill: "rgba(240, 230, 210, 0.8)",
    metatiles: { H: [200, 62, 43], P: [180, 112, 48], F: [76, 69, 62], T: [26, 107, 94] },
    finaleColors: { H: [200, 62, 43], P: [217, 119, 6], F: [91, 66, 173], T: [26, 107, 94] },
    sweeperNums: { 1: "#c83e2b", 2: "#1a6b5e", 3: "#b45309", 4: "#9f1239", 5: "#6d28d9", 6: "#1c1917" },
  },
  eclipse: {
    isLightSurface: false,
    accent: [245, 158, 11],
    muted: [250, 247, 240],
    refAlpha: 0.3,
    baseAlpha: 0.08,
    revealedFill: "rgba(3, 3, 5, 0.8)",
    metatiles: { H: [245, 158, 11], P: [251, 146, 60], F: [168, 162, 150], T: [253, 224, 71] },
    finaleColors: { H: [245, 158, 11], P: [251, 146, 60], F: [251, 113, 133], T: [253, 224, 71] },
    sweeperNums: { 1: "#fbbf24", 2: "#fdba74", 3: "#f59e0b", 4: "#fb7185", 5: "#e9d5ff", 6: "#faf7f0" },
  },
};

function finaleHash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function createSweeperWinFinale(tiles, board, originX, originY, morphA, morphB, useMorph, now, reducedMotion) {
  const arenaCx = useMorph ? morphA * board.centerAx + morphB * board.centerBx : board.centerAx + Math.sqrt(3) * board.centerBx;
  const arenaCy = useMorph ? morphA * board.centerAy + morphB * board.centerBy : board.centerAy + Math.sqrt(3) * board.centerBy;
  const arenaRadius = board.arenaRadius || 10;
  const salt = (now % 9973) * 0.013;

  const pieces = new Array(tiles.length);
  const sparks = [];

  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    const cx = useMorph ? morphA * tile.cxA + morphB * tile.cxB : tile.centroid.x;
    const cy = useMorph ? morphA * tile.cyA + morphB * tile.cyB : tile.centroid.y;
    const inArena = board.tileIds.has(tile.id);

    const r1 = finaleHash(i * 3.17 + salt + 1);
    const r2 = finaleHash(i * 5.41 + salt + 2);
    const r3 = finaleHash(i * 7.89 + salt + 3);
    const r4 = finaleHash(i * 11.13 + salt + 4);
    const r5 = finaleHash(i * 13.37 + salt + 5);
    const sign1 = r4 < 0.5 ? -1 : 1;
    const sign2 = r5 < 0.5 ? -1 : 1;

    const dxC = cx - arenaCx;
    const dyC = cy - arenaCy;
    const distC = Math.hypot(dxC, dyC) || 0.001;
    const dxO = cx - originX;
    const dyO = cy - originY;
    const distO = Math.hypot(dxO, dyO) || 0.001;

    // Blend radial vectors from arena center & winning click + slight organic scatter
    const baseAngle = Math.atan2(
      (dyC / distC) * 0.65 + (dyO / distO) * 0.35,
      (dxC / distC) * 0.65 + (dxO / distO) * 0.35
    );
    const angle = baseAngle + (r2 - 0.5) * 0.58;

    if (inArena) {
      const isMine = board.mines.has(tile.id);
      const centerBoost = 0.78 + 0.55 * (1 - Math.min(1, distC / (arenaRadius + 1)));
      const speed = (17 + r1 * 19) * centerBoost;
      const delay = 0.02 + distO * 0.011 + r3 * 0.04;
      pieces[i] = {
        inArena: true,
        isMine,
        delay,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (6 + r2 * 10),
        gravity: 24 + r3 * 12,
        omega: sign1 * (3.2 + r1 * 4.8),
        tiltSpeed: sign2 * (2.6 + r2 * 4.2),
        popStrength: 0.24 + r3 * 0.28,
        duration: 1.5 + r1 * 0.5,
      };

      // Spawn celebration embers from each mine tile
      if (isMine && !reducedMotion) {
        for (let k = 0; k < 4; k++) {
          const sa = finaleHash(i * 17 + k * 23 + salt) * Math.PI * 2;
          const sp = 10 + finaleHash(i * 29 + k * 7 + salt) * 20;
          sparks.push({
            x: cx,
            y: cy,
            vx: Math.cos(sa) * sp,
            vy: Math.sin(sa) * sp - 4,
            delay: delay * 0.7,
            life: 0.75 + finaleHash(i * 19 + k * 11 + salt) * 0.55,
            size: 0.22 + finaleHash(i * 31 + k * 5 + salt) * 0.22,
            isGold: k % 2 === 0,
            metatile: tile.metatile,
          });
        }
      }
    } else {
      const distFromEdge = Math.max(0, distC - arenaRadius * 0.88);
      const igniteDelay = 0.26 + Math.min(2.65, distFromEdge * 0.046) + r1 * 0.14;
      const holdDur = 0.36 + r2 * 0.24;
      const fallDelay = igniteDelay + holdDur;
      pieces[i] = {
        inArena: false,
        isMine: false,
        igniteDelay,
        fallDelay,
        vx: Math.cos(angle) * (1.2 + r3 * 2.4) + (r4 - 0.5) * 1.4,
        vy0: -(0.7 + r2 * 1.5),
        gravity: 9.5 + r1 * 6.5,
        omega: sign1 * (1.1 + r3 * 2.3),
        tiltSpeed: sign2 * (1.4 + r2 * 2.4),
        fallDur: 1.35 + r1 * 0.5,
        shiverPhase: r5 * Math.PI * 2,
      };
    }
  }

  // Extra radial burst sparks right at the winning click
  if (!reducedMotion) {
    for (let k = 0; k < 18; k++) {
      const sa = (k / 18) * Math.PI * 2 + finaleHash(k * 9.3 + salt) * 0.25;
      const sp = 14 + finaleHash(k * 15.7 + salt) * 24;
      sparks.push({
        x: originX,
        y: originY,
        vx: Math.cos(sa) * sp,
        vy: Math.sin(sa) * sp - 5,
        delay: 0,
        life: 0.8 + finaleHash(k * 13.1 + salt) * 0.5,
        size: 0.24 + finaleHash(k * 7.7 + salt) * 0.22,
        isGold: k % 3 !== 0,
        metatile: ["H", "P", "T", "F"][k % 4],
      });
    }
  }

  return {
    startTime: now,
    originX,
    originY,
    arenaCx,
    arenaCy,
    arenaRadius,
    pieces,
    sparks,
    reducedMotion,
  };
}

function drawFlagGlyph(ctx, cx, cy, size, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = size * 0.14;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Pole
  const poleX = cx - size * 0.22;
  const topY = cy - size * 0.42;
  const botY = cy + size * 0.42;
  ctx.beginPath();
  ctx.moveTo(poleX, botY);
  ctx.lineTo(poleX, topY);
  ctx.stroke();
  // Pennant
  ctx.beginPath();
  ctx.moveTo(poleX, topY);
  ctx.lineTo(cx + size * 0.42, cy - size * 0.14);
  ctx.lineTo(poleX, cy + size * 0.1);
  ctx.closePath();
  ctx.fill();
  // Small base tick
  ctx.beginPath();
  ctx.moveTo(poleX - size * 0.18, botY);
  ctx.lineTo(poleX + size * 0.26, botY);
  ctx.stroke();
  ctx.restore();
}

function drawMineGlyph(ctx, cx, cy, size, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  const r = size * 0.26;
  const spike = size * 0.46;
  ctx.lineWidth = size * 0.12;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let k = 0; k < 4; k++) {
    const ang = (k * Math.PI) / 4;
    const dx = Math.cos(ang) * spike;
    const dy = Math.sin(ang) * spike;
    ctx.moveTo(cx - dx, cy - dy);
    ctx.lineTo(cx + dx, cy + dy);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const ROUTE_CAMERA = {
  home: { tx: 0, ty: 0, rot: 0 },
  experience: { tx: 2.8, ty: -1.4, rot: 0.07 },
  papers: { tx: -2.6, ty: 1.8, rot: -0.06 },
  writing: { tx: 1.8, ty: 2.6, rot: 0.1 },
  chess: { tx: -2.2, ty: -2.1, rot: -0.09 },
};

function pointInPolygon(px, py, verts) {
  let inside = false;
  for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
    const xi = verts[i].x;
    const yi = verts[i].y;
    const xj = verts[j].x;
    const yj = verts[j].y;
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInMorphedTile(px, py, tile, a, b) {
  const { vxA, vyA, vxB, vyB } = tile;
  let inside = false;
  for (let i = 0, j = 12; i < 13; j = i++) {
    const xi = a * vxA[i] + b * vxB[i];
    const yi = a * vyA[i] + b * vyB[i];
    const xj = a * vxA[j] + b * vxB[j];
    const yj = a * vyA[j] + b * vyB[j];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function EinsteinHatMark({ className = "h-4 w-4", rotation = 0 }) {
  const { path, viewBox } = useMemo(() => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const pts = HAT_OUTLINE.map((p) => {
      const x = p.x;
      const y = -p.y;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      return { x, y };
    });
    const pad = 0.6;
    const d = `M ${pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" L ")} Z`;
    return {
      path: d,
      viewBox: `${(minX - pad).toFixed(2)} ${(minY - pad).toFixed(2)} ${(maxX - minX + pad * 2).toFixed(2)} ${(maxY - minY + pad * 2).toFixed(2)}`,
    };
  }, []);

  return (
    <svg
      viewBox={viewBox}
      className={className}
      style={{ transform: `rotate(${rotation}deg)` }}
      aria-hidden="true"
    >
      <path
        d={path}
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="0.42"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function EinsteinTiling({
  theme = "light",
  routeKey = "home",
  inspectMode = false,
  colorMode = "minimal",
  morph = HAT_MORPH,
  showSupertiles = false,
  labUnlocked = false,
  secretSeed = 0,
  sweeperActive = false,
  sweeperConfig = null,
  flagMode = false,
  zoomAction = null,
  themePulse = null,
  onTileHover,
  onStatsChange,
  onViewChange,
  onSecretPulse,
  onLabUnlock,
  onSweeperChange,
}) {
  const canvasRef = useRef(null);
  // Use L3 (1,156 hats) for lightweight background; upgrade to L4 continuum (7,921 hats) in explorer
  const level = inspectMode ? 4 : 3;

  const patch = useMemo(() => {
    const hasPath2D = typeof Path2D !== "undefined";

    if (level >= 4) {
      const { tiles: raw, supertileEdges, total, reflectedCount } = generateEinsteinContinuum(4);
      const tiles = raw.map((t) => {
        let path = null;
        if (hasPath2D && t.vertices.length > 0) {
          path = new Path2D();
          path.moveTo(t.vertices[0].x, t.vertices[0].y);
          for (let k = 1; k < t.vertices.length; k++) {
            path.lineTo(t.vertices[k].x, t.vertices[k].y);
          }
          path.closePath();
        }
        return { ...t, path };
      });
      const avgRadius = tiles.reduce((sum, t) => sum + t.radius, 0) / (tiles.length || 1);
      const candidates = tiles.filter((t) => {
        if (!t.reflected) return false;
        const d = Math.hypot(t.centroid.x, t.centroid.y);
        return d >= 5 && d <= 13;
      });
      return {
        tiles,
        supertileEdges,
        candidates,
        hasContinuum: true,
        avgRadius,
        total,
        reflectedCount,
      };
    }

    const raw = generateEinsteinTiles(level);
    let sumX = 0;
    let sumY = 0;
    let reflectedCount = 0;

    for (const t of raw) {
      sumX += t.centroid.x;
      sumY += t.centroid.y;
      if (t.reflected) reflectedCount++;
    }

    const cx = sumX / (raw.length || 1);
    const cy = sumY / (raw.length || 1);

    const tiles = raw.map((t) => {
      const vertices = t.vertices.map((v) => ({ x: v.x - cx, y: v.y - cy }));
      let path = null;
      if (hasPath2D && vertices.length > 0) {
        path = new Path2D();
        path.moveTo(vertices[0].x, vertices[0].y);
        for (let k = 1; k < vertices.length; k++) {
          path.lineTo(vertices[k].x, vertices[k].y);
        }
        path.closePath();
      }
      return {
        ...t,
        centroid: { x: t.centroid.x - cx, y: t.centroid.y - cy },
        vertices,
        path,
      };
    });

    const avgRadius = tiles.reduce((sum, t) => sum + t.radius, 0) / (tiles.length || 1);

    return {
      tiles,
      supertileEdges: [],
      candidates: [],
      hasContinuum: false,
      avgRadius,
      total: tiles.length,
      reflectedCount,
    };
  }, [level]);

  const visualCenterLut = useMemo(
    () => (patch.hasContinuum && patch.tiles.length > 0 ? buildVisualCenterLUT(patch.tiles[0], 64) : null),
    [patch]
  );

  const secretTile = useMemo(() => {
    if (!patch.candidates.length) return null;
    const idx = Math.abs(secretSeed) % patch.candidates.length;
    return patch.candidates[idx];
  }, [patch.candidates, secretSeed]);

  useEffect(() => {
    onStatsChange?.({
      total: patch.total,
      reflectedCount: patch.reflectedCount,
    });
  }, [patch.total, patch.reflectedCount, onStatsChange]);

  const propsRef = useRef({
    theme,
    routeKey,
    inspectMode,
    colorMode,
    morph,
    showSupertiles,
    labUnlocked,
    secretTile,
    sweeperActive,
    flagMode,
    onTileHover,
    onViewChange,
    onSecretPulse,
    onLabUnlock,
    onSweeperChange,
  });
  propsRef.current = {
    theme,
    routeKey,
    inspectMode,
    colorMode,
    morph,
    showSupertiles,
    labUnlocked,
    secretTile,
    sweeperActive,
    flagMode,
    onTileHover,
    onViewChange,
    onSecretPulse,
    onLabUnlock,
    onSweeperChange,
  };

  const stateRef = useRef({
    camera: { tx: 0, ty: 0, rot: 0, zoom: 1, inspectBlend: 0 },
    morphVal: HAT_MORPH,
    userTarget: null,
    sweeperBoard: null,
    winFinale: null,
    drag: { active: false, moved: false, startX: 0, startY: 0, startTx: 0, startTy: 0 },
    pointer: { x: -9999, y: -9999, active: false },
    scrollY: 0,
    energies: new Float32Array(0),
    ripples: [],
    hoveredId: -1,
    lastVisible: -1,
    lastZoomPct: -1,
    rafId: 0,
    lastRoute: routeKey,
    needsRender: true,
    reducedMotion: false,
  });

  useEffect(() => {
    const s = stateRef.current;
    s.energies = new Float32Array(patch.tiles.length);
    s.hoveredId = -1;
    s.lastVisible = -1;
    s.needsRender = true;
  }, [patch]);

  const wakeRef = useRef(() => {});
  const zoomCommandRef = useRef(() => {});
  const frameSweeperRef = useRef(() => {});
  const themePulseRef = useRef(() => {});

  const emitSweeperState = (board) => {
    if (!board) {
      propsRef.current.onSweeperChange?.(null);
      return;
    }
    propsRef.current.onSweeperChange?.({
      presetId: board.presetId,
      seed: board.seed,
      status: board.status,
      mineTotal: board.mineTotal,
      flagCount: board.flagged.size,
      revealedCount: board.revealed.size,
      safeTotal: board.safeTotal,
      tileCount: board.tileList.length,
      startedAt: board.startedAt,
      finishedAt: board.finishedAt,
    });
  };

  useEffect(() => {
    const s = stateRef.current;
    if (inspectMode && sweeperActive && patch.hasContinuum) {
      const board = createSweeperBoard(patch.tiles, sweeperConfig || { presetId: "standard", seed: 0 });
      s.sweeperBoard = board;
      s.winFinale = null;
      emitSweeperState(board);
      frameSweeperRef.current(board);
      wakeRef.current();
    } else if (s.sweeperBoard) {
      s.sweeperBoard = null;
      s.winFinale = null;
      emitSweeperState(null);
      wakeRef.current();
    }
  }, [inspectMode, sweeperActive, sweeperConfig, patch]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    let disposed = false;
    const s = stateRef.current;
    if (s.rafId) {
      cancelAnimationFrame(s.rafId);
      s.rafId = 0;
    }

    const mql = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    s.reducedMotion = Boolean(mql?.matches);
    const onMotionChange = (e) => {
      s.reducedMotion = e.matches;
    };
    mql?.addEventListener?.("change", onMotionChange);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    const activePointers = new Map();
    let pinch = null;

    const getSafeR = () => {
      if (!patch.hasContinuum) return 24;
      // Inscribed solid disk shrinks slightly toward Chevron (t=0) / Comet (t=1)
      return Math.min(62, 48 + 14 * Math.sin(s.morphVal * Math.PI));
    };

    const getMinZoom = () => {
      const halfDiag = Math.hypot(width, height) / 2;
      return halfDiag / getSafeR();
    };

    const getBaseScale = () => {
      const vmax = Math.max(width, height);
      const base = propsRef.current.inspectMode
        ? Math.max(vmax * 0.032, 36)
        : Math.max(vmax * 0.036, 42);
      return Math.max(base, getMinZoom());
    };

    const clampZoom = (z) => {
      const minZ = getMinZoom();
      const maxZ = Math.max(getBaseScale() * 3.6, 150);
      return Math.min(maxZ, Math.max(minZ, z));
    };

    const clampPan = (tx, ty, zoom) => {
      const halfDiag = Math.hypot(width, height) / 2;
      const viewR = halfDiag / Math.max(zoom, getMinZoom());
      const maxPanR = Math.max(0, getSafeR() - viewR);
      const dist = Math.hypot(tx, ty);
      if (dist <= maxPanR || dist === 0) return { tx, ty };
      const k = maxPanR / dist;
      return { tx: tx * k, ty: ty * k };
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      if (s.userTarget) {
        const nextZoom = clampZoom(s.userTarget.zoom);
        const clamped = clampPan(s.userTarget.tx, s.userTarget.ty, nextZoom);
        s.userTarget = { tx: clamped.tx, ty: clamped.ty, zoom: nextZoom };
      }
      s.needsRender = true;
      schedule();
    };

    const frameSweeperBoard = (board) => {
      if (!board) return;
      const theta = s.morphVal * (Math.PI / 2);
      const a = 2 * Math.sin(theta);
      const b = 2 * Math.cos(theta);
      const cx = a * board.centerAx + b * board.centerBx;
      const cy = a * board.centerAy + b * board.centerBy;
      const usableW = Math.max(280, width - 96);
      const usableH = Math.max(260, height - 220);
      const desiredZoom = Math.min(usableW, usableH) / (board.arenaRadius * 2.15);
      const nextZoom = clampZoom(desiredZoom);
      const clamped = clampPan(cx, cy, nextZoom);
      s.userTarget = { tx: clamped.tx, ty: clamped.ty, zoom: nextZoom };
      schedule();
    };
    frameSweeperRef.current = frameSweeperBoard;

    zoomCommandRef.current = (type) => {
      if (!propsRef.current.inspectMode) return;
      const base = getBaseScale();
      if (type === "reset") {
        if (propsRef.current.sweeperActive && s.sweeperBoard) {
          frameSweeperBoard(s.sweeperBoard);
        } else {
          s.userTarget = { tx: 0, ty: 0, zoom: base };
          schedule();
        }
        return;
      }
      const curTx = s.userTarget ? s.userTarget.tx : s.camera.tx;
      const curTy = s.userTarget ? s.userTarget.ty : s.camera.ty;
      const curZoom = s.userTarget ? s.userTarget.zoom : s.camera.zoom;
      const factor = type === "in" ? 1.35 : 1 / 1.35;
      const nextZoom = clampZoom(curZoom * factor);
      const clamped = clampPan(curTx, curTy, nextZoom);
      s.userTarget = { tx: clamped.tx, ty: clamped.ty, zoom: nextZoom };
      schedule();
    };

    const screenToPattern = (sx, sy, scale, camOverride = s.camera) => {
      const { scrollY } = s;
      const { inspectMode: isInspect } = propsRef.current;
      const parallaxY = isInspect ? 0 : -scrollY * 0.07;
      const dx = (sx - width / 2) / scale;
      const dy = (sy - height / 2 - parallaxY) / scale;
      const rot = camOverride.rot || 0;
      const cos = Math.cos(-rot);
      const sin = Math.sin(-rot);
      return {
        x: dx * cos - dy * sin + camOverride.tx,
        y: dx * sin + dy * cos + camOverride.ty,
      };
    };

    const findTileAt = (px, py) => {
      const tiles = patch.tiles;
      const useMorph = patch.hasContinuum && Math.abs(s.morphVal - HAT_MORPH) > 0.0005;
      const theta = s.morphVal * (Math.PI / 2);
      const a = 2 * Math.sin(theta);
      const b = 2 * Math.cos(theta);
      const rPad = patch.avgRadius * 1.35;
      const rPad2 = rPad * rPad;

      for (let i = 0; i < tiles.length; i++) {
        const tile = tiles[i];
        const cx = useMorph ? a * tile.cxA + b * tile.cxB : tile.centroid.x;
        const cy = useMorph ? a * tile.cyA + b * tile.cyB : tile.centroid.y;
        const dx = px - cx;
        const dy = py - cy;
        if (dx * dx + dy * dy > rPad2) continue;
        const hit = useMorph
          ? pointInMorphedTile(px, py, tile, a, b)
          : pointInPolygon(px, py, tile.vertices);
        if (hit) return { tile, cx, cy };
      }
      return null;
    };

    const drawFrame = (now) => {
      if (disposed) return;
      s.rafId = 0;
      const {
        theme: curTheme,
        routeKey: curRoute,
        inspectMode: isInspect,
        colorMode: curColorMode,
        morph: targetMorphProp,
        showSupertiles: curShowSupertiles,
        labUnlocked: isUnlocked,
        secretTile: curSecret,
        sweeperActive: isSweeperProp,
        onTileHover: reportHover,
        onViewChange: reportView,
      } = propsRef.current;

      const board = isInspect && isSweeperProp ? s.sweeperBoard : null;
      const isSweeper = Boolean(board);

      const targetMorph = isInspect && isUnlocked && patch.hasContinuum ? targetMorphProp : HAT_MORPH;
      if (s.reducedMotion) {
        s.morphVal = targetMorph;
      } else {
        s.morphVal += (targetMorph - s.morphVal) * 0.22;
        if (Math.abs(targetMorph - s.morphVal) < 0.0004) s.morphVal = targetMorph;
      }

      const useMorph = patch.hasContinuum && Math.abs(s.morphVal - HAT_MORPH) > 0.0004;
      const theta = s.morphVal * (Math.PI / 2);
      const morphA = 2 * Math.sin(theta);
      const morphB = 2 * Math.cos(theta);

      const baseScale = getBaseScale();
      const targetZoom = isInspect && s.userTarget ? clampZoom(s.userTarget.zoom) : baseScale;
      const rawTargetCam = isInspect
        ? {
            tx: s.userTarget ? s.userTarget.tx : 0,
            ty: s.userTarget ? s.userTarget.ty : 0,
            rot: 0,
          }
        : ROUTE_CAMERA[curRoute] || ROUTE_CAMERA.home;

      const clampedTarget = isInspect
        ? { ...clampPan(rawTargetCam.tx, rawTargetCam.ty, targetZoom), rot: 0 }
        : rawTargetCam;

      const targetBlend = isInspect ? 1 : 0;

      const cam = s.camera;
      if (cam.zoom === 1) {
        cam.zoom = targetZoom;
        cam.tx = clampedTarget.tx;
        cam.ty = clampedTarget.ty;
        cam.rot = clampedTarget.rot;
        cam.inspectBlend = targetBlend;
      }

      const ease = s.reducedMotion ? 1 : s.drag.active ? 0.55 : 0.12;
      cam.tx += (clampedTarget.tx - cam.tx) * ease;
      cam.ty += (clampedTarget.ty - cam.ty) * ease;
      cam.rot += (clampedTarget.rot - cam.rot) * ease;
      cam.zoom += (targetZoom - cam.zoom) * ease;
      cam.inspectBlend += (targetBlend - cam.inspectBlend) * (s.reducedMotion ? 1 : 0.09);

      if (isInspect) {
        const minZ = getMinZoom();
        if (cam.zoom < minZ) cam.zoom = minZ;
        const safePos = clampPan(cam.tx, cam.ty, cam.zoom);
        cam.tx = safePos.tx;
        cam.ty = safePos.ty;
      }

      let keepRunning =
        Math.abs(clampedTarget.tx - cam.tx) > 0.004 ||
        Math.abs(clampedTarget.ty - cam.ty) > 0.004 ||
        Math.abs(clampedTarget.rot - cam.rot) > 0.0005 ||
        Math.abs(targetZoom - cam.zoom) > 0.04 ||
        Math.abs(targetBlend - cam.inspectBlend) > 0.004 ||
        Math.abs(targetMorph - s.morphVal) > 0.0004;

      // Gentle breathing shimmer on the secret tile while hunting in inspectMode
      const showSecretShimmer = isInspect && !isUnlocked && curSecret && !s.reducedMotion;
      if (showSecretShimmer) keepRunning = true;

      s.ripples = s.ripples.filter((r) => ((now - r.bornAt) / 1000) * r.speed < r.maxDist + r.band * 3);
      if (s.ripples.length > 0) keepRunning = true;

      const scale = cam.zoom;
      const ptrPat = s.pointer.active && !s.drag.active ? screenToPattern(s.pointer.x, s.pointer.y, scale) : null;
      const hoverRadius = patch.avgRadius * (isInspect ? 3.0 : 3.6);
      const hoverRadius2 = hoverRadius * hoverRadius;

      const themeCfg = THEME_TILING[curTheme] || THEME_TILING.dark;
      const isLight = themeCfg.isLightSurface;
      const accentRGB = themeCfg.accent;
      const mutedRGB = themeCfg.muted;
      const metaPalette = themeCfg.metatiles;
      const finalePalette = themeCfg.finaleColors || metaPalette;
      const secretId = isInspect && !isUnlocked && curSecret ? curSecret.id : -1;
      const shimmerPulse = showSecretShimmer ? 0.5 + 0.5 * Math.sin(now * 0.0024) : 0;

      const finale = isSweeper && board.status === "won" ? s.winFinale : null;
      const finaleT = finale ? Math.max(0, (now - finale.startTime) / 1000) : 0;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const parallaxY = isInspect ? 0 : -s.scrollY * 0.07;

      let shakeX = 0;
      let shakeY = 0;
      if (finale && !finale.reducedMotion && finaleT < 0.34) {
        const shakeAmp = Math.exp(-finaleT * 12.5) * 5.4;
        shakeX = Math.sin(finaleT * 68) * shakeAmp;
        shakeY = Math.cos(finaleT * 54) * shakeAmp;
        keepRunning = true;
      }

      ctx.save();
      ctx.translate(width / 2 + shakeX, height / 2 + parallaxY + shakeY);
      ctx.rotate(cam.rot);
      ctx.scale(scale, scale);
      ctx.translate(-cam.tx, -cam.ty);
      ctx.lineJoin = "round";

      const halfW = width / (2 * scale) + patch.avgRadius * 1.6;
      const halfH = height / (2 * scale) + patch.avgRadius * 1.6;
      const halfDiag = Math.hypot(width, height) / (2 * scale) + patch.avgRadius * 1.6;
      const boundX = Math.abs(cam.rot) > 0.001 ? halfDiag : halfW;
      const boundY = Math.abs(cam.rot) > 0.001 ? halfDiag : halfH;
      const minVisX = cam.tx - boundX;
      const maxVisX = cam.tx + boundX;
      const minVisY = cam.ty - boundY;
      const maxVisY = cam.ty + boundY;

      const screenMinX = cam.tx - width / (2 * scale);
      const screenMaxX = cam.tx + width / (2 * scale);
      const screenMinY = cam.ty - height / (2 * scale);
      const screenMaxY = cam.ty + height / (2 * scale);

      let newHovered = null;
      let visibleCount = 0;
      const energies = s.energies;
      const tiles = patch.tiles;

      const cosR = Math.cos(cam.rot);
      const sinR = Math.sin(cam.rot);
      const zoomLineScale = Math.min(1, Math.max(0.52, scale / 28));
      const hitRadius2 = patch.avgRadius * patch.avgRadius * 1.45;

      const activeNeighbors = isSweeper ? getActiveSweeperNeighbors(board, s.morphVal) : null;
      const activeCounts = isSweeper ? getActiveSweeperCounts(board, s.morphVal) : null;
      const vcSample = isSweeper && visualCenterLut ? sampleVisualCenter(visualCenterLut, s.morphVal) : null;
      const glyphScale = vcSample ? Math.min(1.06, Math.max(0.62, vcSample.r / 0.62)) : 1;

      // In Sweeper mode, highlight exact active edge-neighbors when hovering a revealed numbered tile
      let nbHighlightSet = null;
      if (isSweeper && s.hoveredId >= 0 && board.revealed.has(s.hoveredId)) {
        const c = activeCounts.get(s.hoveredId) || 0;
        if (c > 0) {
          nbHighlightSet = new Set(activeNeighbors.get(s.hoveredId) || []);
        }
      }
      const sweeperGlyphs = isSweeper ? [] : null;
      const numPalette = themeCfg.sweeperNums;
      const flagColor = isLight ? "#d97706" : "#fbbf24";
      const mineColor = isLight ? "#e11d48" : "#fb7185";
      const roseRGB = isLight ? [225, 29, 72] : [251, 113, 133];
      const amberRGB = isLight ? [217, 119, 6] : [251, 191, 36];

      for (let i = 0; i < tiles.length; i++) {
        const tile = tiles[i];
        const cx = useMorph ? morphA * tile.cxA + morphB * tile.cxB : tile.centroid.x;
        const cy = useMorph ? morphA * tile.cyA + morphB * tile.cyB : tile.centroid.y;
        let gx = cx;
        let gy = cy;
        if (vcSample && tile.vxA) {
          gx =
            vcSample.w0 * (morphA * tile.vxA[VC_I0] + morphB * tile.vxB[VC_I0]) +
            vcSample.w1 * (morphA * tile.vxA[VC_I1] + morphB * tile.vxB[VC_I1]) +
            vcSample.w2 * (morphA * tile.vxA[VC_I2] + morphB * tile.vxB[VC_I2]);
          gy =
            vcSample.w0 * (morphA * tile.vyA[VC_I0] + morphB * tile.vyB[VC_I0]) +
            vcSample.w1 * (morphA * tile.vyA[VC_I1] + morphB * tile.vyB[VC_I1]) +
            vcSample.w2 * (morphA * tile.vyA[VC_I2] + morphB * tile.vyB[VC_I2]);
        }

        // Victory finale physics: arena explodes outward, surrounding tiles ignite in color and fall into the void
        let fDx = 0;
        let fDy = 0;
        let fRot = 0;
        let fScaleX = 1;
        let fScaleY = 1;
        let fAlpha = 1;
        let fActive = false;
        let fColorize = 0;
        let fFlash = 0;
        let fMineGlow = false;
        let fGlyphAlpha = 1;

        if (finale && finale.pieces[i]) {
          const p = finale.pieces[i];
          if (finale.reducedMotion) {
            const fadeStart = p.inArena ? 0.15 : p.igniteDelay;
            const fadeDur = 1.4;
            if (finaleT >= fadeStart) {
              const u = (finaleT - fadeStart) / fadeDur;
              if (u >= 1) continue;
              fColorize = 1;
              fAlpha = 1 - u * u;
              fGlyphAlpha = Math.max(0, 1 - u * 2.5);
              fActive = true;
              keepRunning = true;
            } else {
              keepRunning = true;
            }
          } else if (p.inArena) {
            if (finaleT >= p.delay) {
              const et = finaleT - p.delay;
              if (et >= p.duration) continue;
              const u = et / p.duration;
              fDx = p.vx * et;
              fDy = p.vy * et + 0.5 * p.gravity * et * et;
              fRot = p.omega * et;
              // Pop briefly toward viewer at blast, then shrink into distance
              const pop = 1 + p.popStrength * Math.exp(-et * 4.5);
              const shrink = 1 / (1 + et * et * 0.85);
              const sVal = pop * shrink;
              const tumble = Math.cos(p.tiltSpeed * et);
              fScaleX = sVal;
              fScaleY = sVal * (Math.abs(tumble) < 0.14 ? (tumble < 0 ? -0.14 : 0.14) : tumble);
              fAlpha = Math.max(0, 1 - Math.pow(u, 1.8));
              fColorize = 1;
              fFlash = Math.exp(-et * 6.5);
              fMineGlow = p.isMine;
              fGlyphAlpha = Math.max(0, 1 - et / 0.34);
              fActive = true;
              keepRunning = true;
            } else {
              // Brief pre-blast tension flash
              fFlash = Math.max(0, 1 - (p.delay - finaleT) / 0.12) * 0.45;
              keepRunning = true;
            }
          } else {
            if (finaleT >= p.fallDelay) {
              const ft = finaleT - p.fallDelay;
              if (ft >= p.fallDur) continue;
              const u = ft / p.fallDur;
              fDx = p.vx * ft;
              fDy = p.vy0 * ft + 0.5 * p.gravity * ft * ft;
              fRot = p.omega * ft * (0.45 + ft * 0.45);
              const depth = 1 / (1 + ft * ft * 1.25);
              const tumble = Math.cos(p.tiltSpeed * ft);
              fScaleX = depth;
              fScaleY = depth * (Math.abs(tumble) < 0.14 ? (tumble < 0 ? -0.14 : 0.14) : tumble);
              fAlpha = Math.max(0, 1 - Math.pow(u, 1.55));
              fColorize = 1;
              fActive = true;
              keepRunning = true;
            } else if (finaleT >= p.igniteDelay) {
              const lt = finaleT - p.igniteDelay;
              const holdSpan = Math.max(0.08, p.fallDelay - p.igniteDelay);
              const heat = Math.min(1, lt / holdSpan);
              fColorize = Math.min(1, lt / 0.14);
              fFlash = Math.exp(-lt * 7.5);
              // Subtle fracture shiver right before detaching into the void
              const shiver = heat * heat * 0.085;
              fDx = Math.sin(finaleT * 46 + p.shiverPhase) * shiver;
              fDy = Math.cos(finaleT * 52 + p.shiverPhase) * shiver;
              fActive = true;
              keepRunning = true;
            } else {
              // Still awaiting the expanding color wave
              keepRunning = true;
            }
          }
        }

        const drawCx = cx + fDx;
        const drawCy = cy + fDy;
        if (drawCx < minVisX || drawCx > maxVisX || drawCy < minVisY || drawCy > maxVisY) {
          if (energies[i] > 0.001) {
            energies[i] *= 0.85;
            if (energies[i] > 0.001) keepRunning = true;
            else energies[i] = 0;
          }
          continue;
        }

        if (drawCx >= screenMinX && drawCx <= screenMaxX && drawCy >= screenMinY && drawCy <= screenMaxY) {
          visibleCount++;
        }

        let targetEnergy = 0;
        let isExact = false;
        if (ptrPat && !finale) {
          const dx = ptrPat.x - cx;
          const dy = ptrPat.y - cy;
          const d2 = dx * dx + dy * dy;
          if (d2 < hoverRadius2) {
            const t = 1 - Math.sqrt(d2) / hoverRadius;
            targetEnergy = t * t * 0.85;
            if (
              d2 < hitRadius2 &&
              (useMorph
                ? pointInMorphedTile(ptrPat.x, ptrPat.y, tile, morphA, morphB)
                : pointInPolygon(ptrPat.x, ptrPat.y, tile.vertices))
            ) {
              isExact = true;
              targetEnergy = 1;
              newHovered = tile;
            }
          }
        }

        const prevE = energies[i];
        let e;
        if (targetEnergy > prevE) {
          e = prevE + (targetEnergy - prevE) * (s.reducedMotion ? 1 : 0.28);
        } else {
          e = prevE * (s.reducedMotion ? 0 : 0.91);
          if (e < 0.002) e = 0;
        }
        energies[i] = e;
        if (e > 0.002) keepRunning = true;

        let ripple = 0;
        let rippleRGB = null;
        for (let r = 0; r < s.ripples.length; r++) {
          const rip = s.ripples[r];
          const elapsed = (now - rip.bornAt) / 1000;
          const waveR = elapsed * rip.speed;
          const dist = Math.hypot(cx - rip.x, cy - rip.y);
          const diff = (dist - waveR) / rip.band;
          if (Math.abs(diff) < 3) {
            const fade = Math.max(0, 1 - waveR / rip.maxDist);
            const pulse = Math.exp(-diff * diff) * fade * rip.strength;
            if (pulse > ripple) {
              ripple = pulse;
              rippleRGB = rip.rgb || null;
            }
          }
        }

        const energy = Math.min(1, e + ripple);

        const rx = (cx - cam.tx) * cosR - (cy - cam.ty) * sinR;
        const screenX = width / 2 + rx * scale;
        const centerNorm = Math.min(1, Math.abs(screenX - width / 2) / Math.max(width * 0.36, 260));
        const readingCalm = 1 - (1 - cam.inspectBlend) * (0.45 * (1 - centerNorm));

        const useCachedPath = !useMorph && tile.path;
        const activeColorMode = cam.inspectBlend > 0.05 && isUnlocked ? curColorMode : "minimal";
        const pulseRGB = ripple > e && rippleRGB ? rippleRGB : accentRGB;

        let fillStyle = null;
        let strokeRGB = tile.reflected ? accentRGB : mutedRGB;
        let strokeAlpha = tile.reflected ? themeCfg.refAlpha : themeCfg.baseAlpha;
        let extraLineWidth = 0;

        if (isSweeper && finale && fColorize > 0.01) {
          const rgb = fMineGlow ? amberRGB : finalePalette[tile.metatile] || accentRGB;
          const baseFill = (tile.reflected ? 0.3 : 0.21) + fFlash * 0.24;
          fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(baseFill * fColorize).toFixed(3)})`;
          strokeRGB = rgb;
          strokeAlpha = Math.min(0.95, (0.64 + fFlash * 0.32) * fColorize + (1 - fColorize) * 0.1);
          extraLineWidth = 0.35 + fFlash * 0.65;
          if (board.tileIds.has(tile.id) && fGlyphAlpha > 0.04) {
            if (board.flagged.has(tile.id)) {
              sweeperGlyphs.push({
                type: "flag",
                cx,
                cy,
                gx,
                gy,
                color: flagColor,
                dx: fDx,
                dy: fDy,
                rot: fRot,
                scaleX: fScaleX,
                scaleY: fScaleY,
                alpha: fGlyphAlpha * fAlpha,
              });
            } else if (board.revealed.has(tile.id)) {
              const count = activeCounts.get(tile.id) || 0;
              if (count > 0) {
                sweeperGlyphs.push({
                  type: "num",
                  cx,
                  cy,
                  gx,
                  gy,
                  value: String(count),
                  color: numPalette[Math.min(6, count)] || numPalette[6],
                  dx: fDx,
                  dy: fDy,
                  rot: fRot,
                  scaleX: fScaleX,
                  scaleY: fScaleY,
                  alpha: fGlyphAlpha * fAlpha,
                });
              }
            }
          }
        } else if (isSweeper) {
          const inArena = board.tileIds.has(tile.id);
          if (!inArena) {
            strokeRGB = mutedRGB;
            strokeAlpha = isLight ? 0.06 : 0.045;
            if (ripple > 0.02) {
              fillStyle = `rgba(${pulseRGB[0]}, ${pulseRGB[1]}, ${pulseRGB[2]}, ${(ripple * 0.06).toFixed(3)})`;
              strokeRGB = pulseRGB;
              strokeAlpha = Math.min(0.32, strokeAlpha + ripple * 0.22);
            }
          } else {
            const isRevealed = board.revealed.has(tile.id);
            const isFlagged = board.flagged.has(tile.id);
            const isMine = board.mines.has(tile.id);
            const isDetonated = board.detonatedId === tile.id;
            const isLost = board.status === "lost";
            const isNbHighlight = Boolean(nbHighlightSet && nbHighlightSet.has(tile.id) && !isRevealed);

            if (isDetonated) {
              fillStyle = `rgba(${roseRGB[0]}, ${roseRGB[1]}, ${roseRGB[2]}, ${isLight ? 0.24 : 0.28})`;
              strokeRGB = roseRGB;
              strokeAlpha = 0.85;
              extraLineWidth = 0.6;
              sweeperGlyphs.push({ type: "mine", cx, cy, gx, gy, color: mineColor });
            } else if (isLost && isMine && !isFlagged) {
              fillStyle = `rgba(${roseRGB[0]}, ${roseRGB[1]}, ${roseRGB[2]}, ${isLight ? 0.11 : 0.14})`;
              strokeRGB = roseRGB;
              strokeAlpha = 0.55;
              sweeperGlyphs.push({ type: "mine", cx, cy, gx, gy, color: mineColor });
            } else if (isRevealed) {
              const count = activeCounts.get(tile.id) || 0;
              fillStyle = themeCfg.revealedFill;
              if (ripple > 0.02) {
                fillStyle = `rgba(${pulseRGB[0]}, ${pulseRGB[1]}, ${pulseRGB[2]}, ${(ripple * 0.12).toFixed(3)})`;
              } else if (isExact && count > 0) {
                fillStyle = `rgba(${accentRGB[0]}, ${accentRGB[1]}, ${accentRGB[2]}, ${isLight ? 0.07 : 0.09})`;
              }
              strokeRGB = isExact && count > 0 ? accentRGB : mutedRGB;
              strokeAlpha = isExact && count > 0 ? 0.55 : isLight ? 0.13 : 0.11;
              if (count > 0) {
                sweeperGlyphs.push({
                  type: "num",
                  cx,
                  cy,
                  gx,
                  gy,
                  value: String(count),
                  color: numPalette[Math.min(6, count)] || numPalette[6],
                });
              }
            } else {
              // Covered (unrevealed) tile inside arena
              const baseCover = isLight ? 0.075 : 0.095;
              if (isNbHighlight) {
                fillStyle = `rgba(${accentRGB[0]}, ${accentRGB[1]}, ${accentRGB[2]}, ${isLight ? 0.16 : 0.2})`;
                strokeRGB = accentRGB;
                strokeAlpha = 0.72;
                extraLineWidth = 0.45;
              } else if (isFlagged) {
                const wrongFlag = isLost && !isMine;
                const fRGB = wrongFlag ? roseRGB : amberRGB;
                fillStyle = `rgba(${fRGB[0]}, ${fRGB[1]}, ${fRGB[2]}, ${isLight ? 0.12 : 0.14})`;
                strokeRGB = fRGB;
                strokeAlpha = isExact ? 0.72 : 0.46;
              } else if (isExact) {
                fillStyle = `rgba(${accentRGB[0]}, ${accentRGB[1]}, ${accentRGB[2]}, ${isLight ? 0.16 : 0.19})`;
                strokeRGB = accentRGB;
                strokeAlpha = 0.72;
              } else if (ripple > 0.02) {
                fillStyle = `rgba(${pulseRGB[0]}, ${pulseRGB[1]}, ${pulseRGB[2]}, ${(baseCover + ripple * 0.14).toFixed(3)})`;
                strokeRGB = pulseRGB;
                strokeAlpha = 0.28 + ripple * 0.35;
              } else {
                fillStyle = `rgba(${mutedRGB[0]}, ${mutedRGB[1]}, ${mutedRGB[2]}, ${baseCover})`;
                strokeRGB = mutedRGB;
                strokeAlpha = isLight ? 0.24 : 0.22;
              }

              if (isFlagged) {
                const wrongFlag = isLost && !isMine;
                sweeperGlyphs.push({
                  type: wrongFlag ? "wrongFlag" : "flag",
                  cx,
                  cy,
                  gx,
                  gy,
                  color: wrongFlag ? mineColor : flagColor,
                });
              }
            }
          }
        } else if (activeColorMode === "metatiles") {
          const rgb = metaPalette[tile.metatile] || accentRGB;
          const baseFill = (tile.reflected ? 0.17 : 0.075) * cam.inspectBlend;
          const fillAlpha = baseFill + energy * (isLight ? 0.16 : 0.18);
          fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${fillAlpha.toFixed(3)})`;
          strokeRGB = rgb;
          strokeAlpha =
            (isLight ? 0.34 : 0.28) * cam.inspectBlend + (1 - cam.inspectBlend) * strokeAlpha + energy * 0.35;
        } else if (activeColorMode === "chirality") {
          if (tile.reflected) {
            const fillAlpha = (isLight ? 0.19 : 0.18) * cam.inspectBlend + energy * 0.16;
            fillStyle = `rgba(${accentRGB[0]}, ${accentRGB[1]}, ${accentRGB[2]}, ${fillAlpha.toFixed(3)})`;
            strokeRGB = accentRGB;
            strokeAlpha = (isLight ? 0.52 : 0.48) * cam.inspectBlend + energy * 0.35;
          } else {
            if (energy > 0.01) {
              fillStyle = `rgba(${mutedRGB[0]}, ${mutedRGB[1]}, ${mutedRGB[2]}, ${(energy * (isLight ? 0.06 : 0.07)).toFixed(3)})`;
            }
            strokeRGB = mutedRGB;
            strokeAlpha = (isLight ? 0.14 : 0.11) + energy * 0.22;
          }
        } else {
          const inspectBoost = 1 + cam.inspectBlend * 0.85;
          strokeAlpha = strokeAlpha * readingCalm * inspectBoost;

          if (energy > 0.01) {
            const fillPeak = tile.reflected
              ? (isLight ? 0.13 : 0.14)
              : (isLight ? 0.08 : 0.09);
            const fillAlpha = energy * fillPeak * (1 + cam.inspectBlend * 0.35);
            fillStyle = `rgba(${pulseRGB[0]}, ${pulseRGB[1]}, ${pulseRGB[2]}, ${fillAlpha.toFixed(3)})`;
            strokeRGB = pulseRGB;
            strokeAlpha = Math.min(0.78, strokeAlpha + energy * (isLight ? 0.4 : 0.44));
          } else if (isInspect && tile.reflected) {
            fillStyle = `rgba(${accentRGB[0]}, ${accentRGB[1]}, ${accentRGB[2]}, ${(0.045 * cam.inspectBlend).toFixed(3)})`;
          }

          // Barely perceptible breathing glint on the secret tile while searching
          if (tile.id === secretId && cam.inspectBlend > 0.6) {
            const glint = 0.06 + shimmerPulse * 0.1;
            fillStyle = `rgba(${accentRGB[0]}, ${accentRGB[1]}, ${accentRGB[2]}, ${(glint + energy * 0.14).toFixed(3)})`;
            strokeRGB = accentRGB;
            strokeAlpha = Math.max(strokeAlpha, (isLight ? 0.42 : 0.48) + shimmerPulse * 0.26);
          }
        }

        const needsTransform = fActive && (fDx !== 0 || fDy !== 0 || fRot !== 0 || fScaleX !== 1 || fScaleY !== 1 || fAlpha < 0.999);
        if (needsTransform) {
          ctx.save();
          ctx.globalAlpha = fAlpha;
          ctx.translate(cx + fDx, cy + fDy);
          if (fRot !== 0) ctx.rotate(fRot);
          if (fScaleX !== 1 || fScaleY !== 1) ctx.scale(fScaleX, fScaleY);
          ctx.translate(-cx, -cy);
        }

        if (!useCachedPath) {
          ctx.beginPath();
          if (useMorph) {
            const { vxA, vyA, vxB, vyB } = tile;
            ctx.moveTo(morphA * vxA[0] + morphB * vxB[0], morphA * vyA[0] + morphB * vyB[0]);
            for (let k = 1; k < 13; k++) {
              ctx.lineTo(morphA * vxA[k] + morphB * vxB[k], morphA * vyA[k] + morphB * vyB[k]);
            }
          } else {
            const verts = tile.vertices;
            ctx.moveTo(verts[0].x, verts[0].y);
            for (let k = 1; k < verts.length; k++) {
              ctx.lineTo(verts[k].x, verts[k].y);
            }
          }
          ctx.closePath();
        }

        if (fillStyle) {
          ctx.fillStyle = fillStyle;
          if (useCachedPath) ctx.fill(tile.path);
          else ctx.fill();
        }

        const isSecretLine = !isSweeper && tile.id === secretId;
        const baseLineWidth =
          ((tile.reflected && !isSweeper ? 0.95 : 0.78) +
            (isSweeper ? 0 : energy * 0.65) +
            (isExact ? 0.35 : 0) +
            (isSecretLine ? 0.35 : 0) +
            extraLineWidth) *
          zoomLineScale;
        ctx.strokeStyle = `rgba(${strokeRGB[0]}, ${strokeRGB[1]}, ${strokeRGB[2]}, ${Math.min(0.95, strokeAlpha).toFixed(3)})`;
        ctx.lineWidth = baseLineWidth / scale;
        if (useCachedPath) ctx.stroke(tile.path);
        else ctx.stroke();

        if (needsTransform) {
          ctx.restore();
        }
      }

      // Sweeper arena outer perimeter + crisp numbers / flags / mines overlay
      if (isSweeper) {
        const borderFade = finale ? Math.max(0, 1 - finaleT / 0.34) : 1;
        if (board.borderEdges.length > 0 && borderFade > 0.01) {
          ctx.beginPath();
          for (let i = 0; i < board.borderEdges.length; i++) {
            const seg = board.borderEdges[i];
            ctx.moveTo(morphA * seg.ax0 + morphB * seg.bx0, morphA * seg.ay0 + morphB * seg.by0);
            ctx.lineTo(morphA * seg.ax1 + morphB * seg.bx1, morphA * seg.ay1 + morphB * seg.by1);
          }
          const borderRGB =
            board.status === "won" ? amberRGB : board.status === "lost" ? roseRGB : mutedRGB;
          const borderAlpha =
            (board.status === "won" || board.status === "lost" ? 0.8 : isLight ? 0.52 : 0.46) *
            borderFade *
            borderFade;
          ctx.strokeStyle = `rgba(${borderRGB[0]}, ${borderRGB[1]}, ${borderRGB[2]}, ${borderAlpha.toFixed(3)})`;
          ctx.lineWidth = ((finale ? 2.8 : 2.1) * zoomLineScale) / scale;
          ctx.lineCap = "round";
          ctx.stroke();
        }

        if (sweeperGlyphs && sweeperGlyphs.length > 0) {
          const glyphSize = 1.05 * glyphScale;
          const textScale = 24;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.font = `600 ${Math.round(0.92 * glyphScale * textScale)}px "Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace`;
          for (let i = 0; i < sweeperGlyphs.length; i++) {
            const g = sweeperGlyphs[i];
            const px = g.gx ?? g.cx;
            const py = g.gy ?? g.cy;
            const hasGTransform = g.dx || g.dy || g.rot || (g.alpha != null && g.alpha < 0.999);
            if (hasGTransform) {
              ctx.save();
              ctx.globalAlpha = g.alpha ?? 1;
              ctx.translate(g.cx + (g.dx || 0), g.cy + (g.dy || 0));
              if (g.rot) ctx.rotate(g.rot);
              if (g.scaleX != null && g.scaleY != null) ctx.scale(g.scaleX, g.scaleY);
              ctx.translate(-g.cx, -g.cy);
            }
            if (g.type === "num") {
              ctx.save();
              ctx.translate(px, py + 0.03 * glyphScale);
              ctx.scale(1 / textScale, 1 / textScale);
              ctx.fillStyle = g.color;
              ctx.fillText(g.value, 0, 0);
              ctx.restore();
            } else if (g.type === "flag") {
              drawFlagGlyph(ctx, px, py, glyphSize, g.color);
            } else if (g.type === "wrongFlag") {
              drawFlagGlyph(ctx, px, py, glyphSize, g.color);
              ctx.strokeStyle = g.color;
              ctx.lineWidth = 0.14 * glyphScale;
              const xOff = 0.36 * glyphScale;
              ctx.beginPath();
              ctx.moveTo(px - xOff, py - xOff);
              ctx.lineTo(px + xOff, py + xOff);
              ctx.moveTo(px + xOff, py - xOff);
              ctx.lineTo(px - xOff, py + xOff);
              ctx.stroke();
            } else if (g.type === "mine") {
              drawMineGlyph(ctx, px, py, glyphSize, g.color);
            }
            if (hasGTransform) {
              ctx.restore();
            }
          }
        }

        // Celebration sparks bursting from the exploded arena
        if (finale && finale.sparks.length > 0 && finaleT < 1.8) {
          for (let i = 0; i < finale.sparks.length; i++) {
            const sp = finale.sparks[i];
            if (finaleT < sp.delay) {
              keepRunning = true;
              continue;
            }
            const st = finaleT - sp.delay;
            if (st >= sp.life) continue;
            keepRunning = true;
            const u = st / sp.life;
            const drag = (1 - Math.exp(-st * 2.2)) / 2.2;
            const sx = sp.x + sp.vx * drag;
            const sy = sp.y + sp.vy * drag + 0.5 * 14 * st * st;
            const rgb = sp.isGold ? amberRGB : finalePalette[sp.metatile] || accentRGB;
            const alpha = (1 - u) * (1 - u) * 0.92;
            const radius = sp.size * (1 - u * 0.55);
            ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(sx, sy, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // L1 supertile hierarchy overlay (morphed live in sync with hats)
      if (!isSweeper && isInspect && isUnlocked && curShowSupertiles && patch.supertileEdges.length > 0 && cam.inspectBlend > 0.2) {
        const edges = patch.supertileEdges;
        ctx.beginPath();
        for (let i = 0; i < edges.length; i++) {
          const seg = edges[i];
          const mx = morphA * seg.mxA + morphB * seg.mxB;
          const my = morphA * seg.myA + morphB * seg.myB;
          if (mx < minVisX || mx > maxVisX || my < minVisY || my > maxVisY) continue;
          const x0 = morphA * seg.ax0 + morphB * seg.bx0;
          const y0 = morphA * seg.ay0 + morphB * seg.by0;
          const x1 = morphA * seg.ax1 + morphB * seg.bx1;
          const y1 = morphA * seg.ay1 + morphB * seg.by1;
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
        }
        const superRGB = isLight ? [17, 17, 17] : [250, 250, 250];
        ctx.strokeStyle = `rgba(${superRGB[0]}, ${superRGB[1]}, ${superRGB[2]}, ${(
          (isLight ? 0.56 : 0.52) * cam.inspectBlend
        ).toFixed(3)})`;
        ctx.lineWidth = (2.0 * zoomLineScale) / scale;
        ctx.lineCap = "round";
        ctx.stroke();
      }

      ctx.restore();

      const nextId = newHovered ? newHovered.id : -1;
      if (nextId !== s.hoveredId) {
        s.hoveredId = nextId;
        reportHover?.(
          newHovered
            ? {
                id: newHovered.id,
                metatile: newHovered.metatile,
                supertile: newHovered.supertile,
                reflected: newHovered.reflected,
              }
            : null
        );
      }

      if (isInspect) {
        const zoomPct = Math.round((scale / baseScale) * 100);
        if (visibleCount !== s.lastVisible || zoomPct !== s.lastZoomPct) {
          s.lastVisible = visibleCount;
          s.lastZoomPct = zoomPct;
          reportView?.({ visibleCount, zoomPct });
        }
      }

      s.needsRender = false;
      if (!disposed && keepRunning) {
        s.rafId = requestAnimationFrame(drawFrame);
      }
    };

    const schedule = () => {
      if (!disposed && !s.rafId) {
        s.rafId = requestAnimationFrame(drawFrame);
      }
    };
    wakeRef.current = schedule;

    const spawnRipple = (clientX, clientY, opts = {}) => {
      if (s.reducedMotion) return;
      const scale = s.camera.zoom || getBaseScale();
      const pt = opts.pt || screenToPattern(clientX, clientY, scale);
      const { inspectMode: isInspect } = propsRef.current;
      const viewDiag = Math.hypot(width, height) / scale;
      s.ripples.push({
        x: pt.x,
        y: pt.y,
        bornAt: performance.now(),
        speed: opts.speed ?? (isInspect ? Math.max(20, viewDiag * 0.65) : 20),
        band: opts.band ?? (isInspect ? Math.max(2.2, viewDiag * 0.06) : 3.0),
        maxDist: opts.maxDist ?? Math.max(36, viewDiag * 1.1),
        strength: opts.strength ?? (isInspect ? 0.9 : 0.6),
        rgb: opts.rgb || null,
      });
      schedule();
    };

    themePulseRef.current = ({ x, y, isBlueprint, targetTheme }) => {
      if (s.reducedMotion) return;
      const scale = s.camera.zoom || getBaseScale();
      const pt = screenToPattern(x, y, scale);
      const viewDiag = Math.hypot(width, height) / scale;
      const cfg = THEME_TILING[targetTheme || propsRef.current.theme] || THEME_TILING.dark;
      if (isBlueprint) {
        spawnRipple(x, y, {
          pt,
          rgb: cfg.accent,
          speed: Math.max(24, viewDiag * 0.85),
          band: Math.max(2.6, viewDiag * 0.07),
          maxDist: viewDiag * 1.3,
          strength: 0.95,
        });
        spawnRipple(x, y, {
          pt,
          rgb: cfg.muted,
          speed: Math.max(15, viewDiag * 0.55),
          band: Math.max(3.0, viewDiag * 0.08),
          maxDist: viewDiag * 1.35,
          strength: 0.65,
        });
      } else {
        spawnRipple(x, y, {
          pt,
          rgb: cfg.accent,
          speed: Math.max(22, viewDiag * 0.75),
          band: Math.max(2.4, viewDiag * 0.065),
          maxDist: viewDiag * 1.25,
          strength: 0.65,
        });
      }
    };

    const handleSweeperAction = (clientX, clientY, isFlagAction) => {
      const board = s.sweeperBoard;
      if (!board) return;
      const scale = s.camera.zoom || getBaseScale();
      const pt = screenToPattern(clientX, clientY, scale);
      const hit = findTileAt(pt.x, pt.y);
      if (!hit || !board.tileIds.has(hit.tile.id)) return;

      const themeCfg = THEME_TILING[propsRef.current.theme] || THEME_TILING.dark;
      const isLight = themeCfg.isLightSurface;
      if (isFlagAction) {
        const nextBoard = toggleSweeperFlag(board, hit.tile.id);
        if (nextBoard !== board) {
          s.sweeperBoard = nextBoard;
          emitSweeperState(nextBoard);
          schedule();
        }
        return;
      }

      const res = revealSweeperTile(board, hit.tile.id, s.morphVal);
      if (res.event === "noop") return;
      s.sweeperBoard = res.board;
      emitSweeperState(res.board);

      if (res.event === "win") {
        const gold = isLight ? [217, 119, 6] : [251, 191, 36];
        const useMorphNow = Boolean(patch.hasContinuum && Math.abs(s.morphVal - HAT_MORPH) > 0.0004);
        const thetaNow = s.morphVal * (Math.PI / 2);
        const mA = 2 * Math.sin(thetaNow);
        const mB = 2 * Math.cos(thetaNow);
        s.winFinale = createSweeperWinFinale(
          patch.tiles,
          res.board,
          hit.cx,
          hit.cy,
          mA,
          mB,
          useMorphNow,
          performance.now(),
          s.reducedMotion
        );
        spawnRipple(clientX, clientY, { pt: { x: hit.cx, y: hit.cy }, rgb: gold, strength: 1.0, speed: 26, band: 3.0, maxDist: 85 });
        spawnRipple(clientX, clientY, { pt: { x: hit.cx, y: hit.cy }, rgb: themeCfg.accent, strength: 0.95, speed: 17, band: 3.6, maxDist: 90 });
      } else if (res.event === "loss") {
        const rose = isLight ? [225, 29, 72] : [251, 113, 133];
        spawnRipple(clientX, clientY, { pt: { x: hit.cx, y: hit.cy }, rgb: rose, strength: 1.0, speed: 22, band: 2.8, maxDist: 55 });
      } else if (res.newlyRevealed.length >= 4) {
        spawnRipple(clientX, clientY, { pt: { x: hit.cx, y: hit.cy }, rgb: themeCfg.accent, strength: 0.55, speed: 20, band: 2.2, maxDist: 28 });
      }
      schedule();
    };

    const handleInspectClick = (clientX, clientY, shiftKey = false) => {
      if (propsRef.current.sweeperActive && s.sweeperBoard) {
        handleSweeperAction(clientX, clientY, Boolean(propsRef.current.flagMode || shiftKey));
        return;
      }

      const scale = s.camera.zoom || getBaseScale();
      const pt = screenToPattern(clientX, clientY, scale);
      const { labUnlocked: isUnlocked, secretTile: curSecret, theme: curTheme, onSecretPulse: pulseCb, onLabUnlock: unlockCb } =
        propsRef.current;

      if (isUnlocked || !curSecret) {
        spawnRipple(clientX, clientY, { pt });
        return;
      }

      const hit = findTileAt(pt.x, pt.y);
      const clickX = hit ? hit.cx : pt.x;
      const clickY = hit ? hit.cy : pt.y;
      const isLight = (THEME_TILING[curTheme] || THEME_TILING.dark).isLightSurface;

      if (hit && hit.tile.id === curSecret.id) {
        const winRGB = isLight ? [2, 132, 199] : [56, 189, 248];
        const goldRGB = isLight ? [217, 119, 6] : [251, 191, 36];
        spawnRipple(clientX, clientY, { pt: { x: clickX, y: clickY }, rgb: goldRGB, strength: 1.0, speed: 24, band: 2.8, maxDist: 70 });
        spawnRipple(clientX, clientY, { pt: { x: clickX, y: clickY }, rgb: winRGB, strength: 0.95, speed: 15, band: 3.4, maxDist: 75 });
        unlockCb?.({ tileId: curSecret.id });
        return;
      }

      const dist = Math.hypot(clickX - curSecret.centroid.x, clickY - curSecret.centroid.y);
      let tier = "cold";
      let rgb = isLight ? [113, 113, 122] : [161, 161, 170];
      let strength = 0.55;
      if (dist <= 5.5) {
        tier = "burning";
        rgb = isLight ? [217, 119, 6] : [251, 191, 36];
        strength = 1.0;
      } else if (dist <= 11.5) {
        tier = "warm";
        rgb = isLight ? [2, 132, 199] : [56, 189, 248];
        strength = 0.88;
      } else if (dist <= 19) {
        tier = "warmer";
        rgb = isLight ? [59, 130, 246] : [96, 165, 250];
        strength = 0.72;
      }

      spawnRipple(clientX, clientY, { pt: { x: clickX, y: clickY }, rgb, strength });
      pulseCb?.({ tier, dist, tileId: hit ? hit.tile.id : null });
    };

    const startPinch = () => {
      const pts = Array.from(activePointers.values());
      if (pts.length < 2) return;
      const [a, b] = pts;
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const dist = Math.max(10, Math.hypot(b.x - a.x, b.y - a.y));
      const curTx = s.userTarget ? s.userTarget.tx : s.camera.tx;
      const curTy = s.userTarget ? s.userTarget.ty : s.camera.ty;
      const curZoom = s.userTarget ? s.userTarget.zoom : s.camera.zoom;
      const worldMid = screenToPattern(midX, midY, curZoom, { tx: curTx, ty: curTy, rot: 0 });
      pinch = { startDist: dist, startZoom: curZoom, worldMid };
      s.drag.active = false;
      s.drag.moved = true;
    };

    const onPointerDown = (e) => {
      const target = e.target;
      if (target && target.closest && target.closest("a, button, iframe, input, [data-tiling-hud]")) {
        return;
      }
      if (propsRef.current.inspectMode) {
        // Right-click places/removes a flag instantly in Sweeper mode
        if (e.button === 2 && propsRef.current.sweeperActive && s.sweeperBoard) {
          e.preventDefault();
          handleSweeperAction(e.clientX, e.clientY, true);
          return;
        }
        if (e.button !== 0 && e.pointerType === "mouse") return;
        e.preventDefault();
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activePointers.size >= 2) {
          startPinch();
          return;
        }
        const curTx = s.userTarget ? s.userTarget.tx : s.camera.tx;
        const curTy = s.userTarget ? s.userTarget.ty : s.camera.ty;
        const curZoom = s.userTarget ? s.userTarget.zoom : s.camera.zoom;
        s.userTarget = { tx: curTx, ty: curTy, zoom: curZoom };
        s.drag = {
          active: true,
          moved: false,
          startX: e.clientX,
          startY: e.clientY,
          startTx: curTx,
          startTy: curTy,
        };
      } else {
        spawnRipple(e.clientX, e.clientY);
      }
    };

    const onContextMenu = (e) => {
      if (!propsRef.current.inspectMode || !propsRef.current.sweeperActive) return;
      const target = e.target;
      if (target && target.closest && target.closest("[data-tiling-hud]")) return;
      e.preventDefault();
    };

    const onPointerMove = (e) => {
      if (e.pointerType !== "touch") {
        s.pointer.x = e.clientX;
        s.pointer.y = e.clientY;
        s.pointer.active = true;
      }

      if (propsRef.current.inspectMode && activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activePointers.size >= 2 && pinch) {
          const pts = Array.from(activePointers.values());
          const [a, b] = pts;
          const midX = (a.x + b.x) / 2;
          const midY = (a.y + b.y) / 2;
          const dist = Math.max(10, Math.hypot(b.x - a.x, b.y - a.y));
          const nextZoom = clampZoom(pinch.startZoom * (dist / pinch.startDist));
          const dx = (midX - width / 2) / nextZoom;
          const dy = (midY - height / 2) / nextZoom;
          const clamped = clampPan(pinch.worldMid.x - dx, pinch.worldMid.y - dy, nextZoom);
          s.userTarget = { tx: clamped.tx, ty: clamped.ty, zoom: nextZoom };
          schedule();
          return;
        }
      }

      if (s.drag.active && propsRef.current.inspectMode && s.userTarget) {
        const dx = e.clientX - s.drag.startX;
        const dy = e.clientY - s.drag.startY;
        if (!s.drag.moved && Math.hypot(dx, dy) > 4) {
          s.drag.moved = true;
          document.body.style.cursor = "grabbing";
        }
        if (s.drag.moved) {
          const scale = s.camera.zoom || getBaseScale();
          const clamped = clampPan(s.drag.startTx - dx / scale, s.drag.startTy - dy / scale, s.userTarget.zoom);
          s.userTarget.tx = clamped.tx;
          s.userTarget.ty = clamped.ty;
        }
      }
      schedule();
    };

    const onPointerUp = (e) => {
      activePointers.delete(e.pointerId);
      if (pinch && activePointers.size < 2) {
        pinch = null;
        if (activePointers.size === 1) {
          const [remaining] = activePointers.values();
          const curTx = s.userTarget ? s.userTarget.tx : s.camera.tx;
          const curTy = s.userTarget ? s.userTarget.ty : s.camera.ty;
          s.drag = {
            active: true,
            moved: true,
            startX: remaining.x,
            startY: remaining.y,
            startTx: curTx,
            startTy: curTy,
          };
        }
        return;
      }
      if (!s.drag.active) return;
      const wasClick = !s.drag.moved;
      s.drag.active = false;
      s.drag.moved = false;
      document.body.style.cursor = "";
      if (wasClick && propsRef.current.inspectMode) {
        handleInspectClick(e.clientX, e.clientY, Boolean(e.shiftKey));
      }
    };

    const onPointerLeave = () => {
      s.pointer.active = false;
      activePointers.clear();
      pinch = null;
      if (s.drag.active) {
        s.drag.active = false;
        s.drag.moved = false;
        document.body.style.cursor = "";
      }
      schedule();
    };

    const onWheel = (e) => {
      if (!propsRef.current.inspectMode) return;
      const target = e.target;
      if (target && target.closest && target.closest("[data-tiling-hud]")) return;
      e.preventDefault();

      const curTx = s.userTarget ? s.userTarget.tx : s.camera.tx;
      const curTy = s.userTarget ? s.userTarget.ty : s.camera.ty;
      const curZoom = s.userTarget ? s.userTarget.zoom : s.camera.zoom;

      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022));
      const nextZoom = clampZoom(curZoom * factor);

      const worldBefore = screenToPattern(e.clientX, e.clientY, curZoom, { tx: curTx, ty: curTy, rot: 0 });
      const dx = (e.clientX - width / 2) / nextZoom;
      const dy = (e.clientY - height / 2) / nextZoom;
      const clamped = clampPan(worldBefore.x - dx, worldBefore.y - dy, nextZoom);

      s.userTarget = { tx: clamped.tx, ty: clamped.ty, zoom: nextZoom };
      schedule();
    };

    const onScroll = () => {
      s.scrollY = window.scrollY;
      schedule();
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointerdown", onPointerDown, { passive: false });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("pointercancel", onPointerUp, { passive: true });
    window.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      disposed = true;
      wakeRef.current = () => {};
      zoomCommandRef.current = () => {};
      frameSweeperRef.current = () => {};
      themePulseRef.current = () => {};
      if (s.rafId) cancelAnimationFrame(s.rafId);
      s.rafId = 0;
      document.body.style.cursor = "";
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScroll);
      mql?.removeEventListener?.("change", onMotionChange);
    };
  }, [patch]);

  useEffect(() => {
    if (zoomAction) {
      zoomCommandRef.current(zoomAction.type);
    }
  }, [zoomAction]);

  useEffect(() => {
    if (themePulse) {
      themePulseRef.current(themePulse);
    }
  }, [themePulse]);

  useEffect(() => {
    const s = stateRef.current;
    if (!inspectMode) {
      s.userTarget = null;
      s.drag.active = false;
      document.body.style.cursor = "";
    }
    if (s.lastRoute !== routeKey) {
      s.lastRoute = routeKey;
      if (!s.reducedMotion) {
        s.ripples.push({
          x: 0,
          y: 0,
          bornAt: performance.now(),
          speed: 22,
          band: 3.4,
          maxDist: 38,
          strength: 0.42,
        });
      }
    }
    s.needsRender = true;
    wakeRef.current();
  }, [routeKey, theme, inspectMode, colorMode, morph, showSupertiles, labUnlocked, secretTile, sweeperActive, flagMode]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 h-full w-full"
      aria-hidden="true"
    />
  );
}
