import React, { useEffect, useMemo, useRef } from "react";
import { HAT_OUTLINE, generateEinsteinTiles } from "./einsteinPattern";

const ROUTE_CAMERA = {
  home: { tx: 0, ty: 0, rot: 0 },
  experience: { tx: 2.8, ty: -1.4, rot: 0.07 },
  papers: { tx: -2.6, ty: 1.8, rot: -0.06 },
  writing: { tx: 1.8, ty: 2.6, rot: 0.1 },
  chess: { tx: -2.2, ty: -2.1, rot: -0.09 },
};

const METATILE_COLORS = {
  light: {
    H: [8, 145, 178],
    P: [176, 118, 56],
    F: [79, 109, 154],
    T: [45, 138, 112],
  },
  dark: {
    H: [34, 211, 238],
    P: [240, 176, 96],
    F: [129, 161, 214],
    T: [74, 196, 158],
  },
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
  zoomAction = null,
  onTileHover,
  onStatsChange,
  onViewChange,
}) {
  const canvasRef = useRef(null);
  // Use L3 (1,156 hats) for lightweight background; upgrade to L4 (7,921 hats, safeR=65) in explorer
  const level = inspectMode ? 4 : 3;

  const patch = useMemo(() => {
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

    const hasPath2D = typeof Path2D !== "undefined";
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
    // Guaranteed gap-free inscribed disk radius around centroid mean (with safety margin)
    const safeR = level >= 4 ? 62 : 24;

    return {
      tiles,
      avgRadius,
      safeR,
      total: tiles.length,
      reflectedCount,
    };
  }, [level]);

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
    onTileHover,
    onViewChange,
  });
  propsRef.current = { theme, routeKey, inspectMode, colorMode, onTileHover, onViewChange };

  const stateRef = useRef({
    camera: { tx: 0, ty: 0, rot: 0, zoom: 1, inspectBlend: 0 },
    userTarget: null,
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

    const getMinZoom = () => {
      // Every corner of the viewport stays strictly inside the solid tiled disk (zero whitespace)
      const halfDiag = Math.hypot(width, height) / 2;
      return halfDiag / patch.safeR;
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
      const maxPanR = Math.max(0, patch.safeR - viewR);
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

    zoomCommandRef.current = (type) => {
      if (!propsRef.current.inspectMode) return;
      const base = getBaseScale();
      if (type === "reset") {
        s.userTarget = { tx: 0, ty: 0, zoom: base };
        schedule();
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

    const drawFrame = (now) => {
      if (disposed) return;
      s.rafId = 0;
      const {
        theme: curTheme,
        routeKey: curRoute,
        inspectMode: isInspect,
        colorMode: curColorMode,
        onTileHover: reportHover,
        onViewChange: reportView,
      } = propsRef.current;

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

      // Keep animated camera strictly inside safe disk so even mid-transition corners never expose whitespace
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
        Math.abs(targetBlend - cam.inspectBlend) > 0.004;

      s.ripples = s.ripples.filter((r) => ((now - r.bornAt) / 1000) * r.speed < r.maxDist + r.band * 3);
      if (s.ripples.length > 0) keepRunning = true;

      const scale = cam.zoom;
      const ptrPat = s.pointer.active && !s.drag.active ? screenToPattern(s.pointer.x, s.pointer.y, scale) : null;
      const hoverRadius = patch.avgRadius * (isInspect ? 3.0 : 3.6);
      const hoverRadius2 = hoverRadius * hoverRadius;

      const isLight = curTheme === "light";
      const accentRGB = isLight ? [8, 145, 178] : [34, 211, 238];
      const mutedRGB = isLight ? [26, 26, 26] : [255, 255, 255];
      const metaPalette = METATILE_COLORS[isLight ? "light" : "dark"];

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const parallaxY = isInspect ? 0 : -s.scrollY * 0.07;

      ctx.save();
      ctx.translate(width / 2, height / 2 + parallaxY);
      ctx.rotate(cam.rot);
      ctx.scale(scale, scale);
      ctx.translate(-cam.tx, -cam.ty);
      ctx.lineJoin = "round";

      const halfW = width / (2 * scale) + patch.avgRadius * 1.4;
      const halfH = height / (2 * scale) + patch.avgRadius * 1.4;
      const halfDiag = Math.hypot(width, height) / (2 * scale) + patch.avgRadius * 1.4;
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

      for (let i = 0; i < tiles.length; i++) {
        const tile = tiles[i];
        const cx = tile.centroid.x;
        const cy = tile.centroid.y;

        if (cx < minVisX || cx > maxVisX || cy < minVisY || cy > maxVisY) {
          if (energies[i] > 0.001) {
            energies[i] *= 0.85;
            if (energies[i] > 0.001) keepRunning = true;
            else energies[i] = 0;
          }
          continue;
        }

        if (cx >= screenMinX && cx <= screenMaxX && cy >= screenMinY && cy <= screenMaxY) {
          visibleCount++;
        }

        let targetEnergy = 0;
        let isExact = false;
        if (ptrPat) {
          const dx = ptrPat.x - cx;
          const dy = ptrPat.y - cy;
          const d2 = dx * dx + dy * dy;
          if (d2 < hoverRadius2) {
            const t = 1 - Math.sqrt(d2) / hoverRadius;
            targetEnergy = t * t * 0.85;
            if (d2 < tile.radius * tile.radius && pointInPolygon(ptrPat.x, ptrPat.y, tile.vertices)) {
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
        for (let r = 0; r < s.ripples.length; r++) {
          const rip = s.ripples[r];
          const elapsed = (now - rip.bornAt) / 1000;
          const waveR = elapsed * rip.speed;
          const dist = Math.hypot(cx - rip.x, cy - rip.y);
          const diff = (dist - waveR) / rip.band;
          if (Math.abs(diff) < 3) {
            const fade = Math.max(0, 1 - waveR / rip.maxDist);
            const pulse = Math.exp(-diff * diff) * fade * rip.strength;
            if (pulse > ripple) ripple = pulse;
          }
        }

        const energy = Math.min(1, e + ripple);

        const rx = (cx - cam.tx) * cosR - (cy - cam.ty) * sinR;
        const screenX = width / 2 + rx * scale;
        const centerNorm = Math.min(1, Math.abs(screenX - width / 2) / Math.max(width * 0.36, 260));
        const readingCalm = 1 - (1 - cam.inspectBlend) * (0.45 * (1 - centerNorm));

        const tilePath = tile.path;
        if (!tilePath) {
          const verts = tile.vertices;
          ctx.beginPath();
          ctx.moveTo(verts[0].x, verts[0].y);
          for (let k = 1; k < verts.length; k++) {
            ctx.lineTo(verts[k].x, verts[k].y);
          }
          ctx.closePath();
        }

        const activeColorMode = cam.inspectBlend > 0.05 ? curColorMode : "minimal";

        let fillStyle = null;
        let strokeRGB = tile.reflected ? accentRGB : mutedRGB;
        let strokeAlpha = tile.reflected
          ? (isLight ? 0.21 : 0.16)
          : (isLight ? 0.095 : 0.075);

        if (activeColorMode === "metatiles") {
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
              ? (isLight ? 0.12 : 0.13)
              : (isLight ? 0.075 : 0.085);
            const fillAlpha = energy * fillPeak * (1 + cam.inspectBlend * 0.35);
            fillStyle = `rgba(${accentRGB[0]}, ${accentRGB[1]}, ${accentRGB[2]}, ${fillAlpha.toFixed(3)})`;
            strokeRGB = accentRGB;
            strokeAlpha = Math.min(0.75, strokeAlpha + energy * (isLight ? 0.38 : 0.42));
          } else if (isInspect && tile.reflected) {
            fillStyle = `rgba(${accentRGB[0]}, ${accentRGB[1]}, ${accentRGB[2]}, ${(0.045 * cam.inspectBlend).toFixed(3)})`;
          }
        }

        if (fillStyle) {
          ctx.fillStyle = fillStyle;
          if (tilePath) ctx.fill(tilePath);
          else ctx.fill();
        }

        const baseLineWidth = ((tile.reflected ? 0.95 : 0.72) + energy * 0.65 + (isExact ? 0.35 : 0)) * zoomLineScale;
        ctx.strokeStyle = `rgba(${strokeRGB[0]}, ${strokeRGB[1]}, ${strokeRGB[2]}, ${Math.min(0.85, strokeAlpha).toFixed(3)})`;
        ctx.lineWidth = baseLineWidth / scale;
        if (tilePath) ctx.stroke(tilePath);
        else ctx.stroke();
      }

      ctx.restore();

      const nextId = newHovered ? newHovered.id : -1;
      if (nextId !== s.hoveredId) {
        s.hoveredId = nextId;
        reportHover?.(
          newHovered ? { id: newHovered.id, metatile: newHovered.metatile, reflected: newHovered.reflected } : null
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

    const spawnRipple = (clientX, clientY) => {
      if (s.reducedMotion) return;
      const scale = s.camera.zoom || getBaseScale();
      const pt = screenToPattern(clientX, clientY, scale);
      const { inspectMode: isInspect } = propsRef.current;
      const viewDiag = Math.hypot(width, height) / scale;
      s.ripples.push({
        x: pt.x,
        y: pt.y,
        bornAt: performance.now(),
        speed: isInspect ? Math.max(20, viewDiag * 0.65) : 20,
        band: isInspect ? Math.max(2.2, viewDiag * 0.06) : 3.0,
        maxDist: Math.max(36, viewDiag * 1.1),
        strength: isInspect ? 0.9 : 0.6,
      });
      schedule();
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
        spawnRipple(e.clientX, e.clientY);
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
    document.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      disposed = true;
      wakeRef.current = () => {};
      zoomCommandRef.current = () => {};
      if (s.rafId) cancelAnimationFrame(s.rafId);
      s.rafId = 0;
      document.body.style.cursor = "";
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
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
  }, [routeKey, theme, inspectMode, colorMode]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 h-full w-full"
      aria-hidden="true"
    />
  );
}
