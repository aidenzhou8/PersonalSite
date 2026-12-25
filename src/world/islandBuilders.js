import * as THREE from "three";
import { HAT_OUTLINE, generateEinsteinContinuum } from "../einsteinPattern";
import { createPortalMaterial } from "./shaders";

/** Build a Three.js Shape from the canonical Einstein hat outline scaled by `s` */
export function makeHatShape(s = 0.45) {
  const shape = new THREE.Shape();
  let cx = 0;
  let cy = 0;
  for (const v of HAT_OUTLINE) {
    cx += v.x;
    cy += v.y;
  }
  cx /= HAT_OUTLINE.length;
  cy /= HAT_OUTLINE.length;

  HAT_OUTLINE.forEach((v, idx) => {
    const x = (v.x - cx) * s;
    const y = (v.y - cy) * s;
    if (idx === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  return shape;
}

/** Procedural soft circular glow texture for atmospheric firefly motes & particle bursts */
export function createGlowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.3, "rgba(255, 255, 255, 0.72)");
  grad.addColorStop(0.7, "rgba(255, 255, 255, 0.18)");
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Create a crisp floating canvas sprite label with generous padding & maxWidth auto-fit */
export function createFloatingLabel(text, subtext = "", accentHex = "#38bdf8") {
  const canvas = document.createElement("canvas");
  canvas.width = 560;
  canvas.height = 136;
  const ctx = canvas.getContext("2d");

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "rgba(7, 11, 24, 0.72)";
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(16, 16, 528, 104, 24);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#f8fafc";
  ctx.font = '600 30px "Geist", system-ui, sans-serif';
  ctx.fillText(text, 280, subtext ? 54 : 68, 480);

  if (subtext) {
    ctx.fillStyle = accentHex;
    ctx.font = '500 15px "Geist Mono", ui-monospace, monospace';
    ctx.fillText(subtext.toUpperCase(), 280, 90, 480);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(9.8, 2.4, 1);
  return sprite;
}

/** Build a clean sculpted floating island pedestal with crystalline tapered underside */
export function buildIslandBase(radius, topColor, sideColor, accentColor, segments = 12) {
  const group = new THREE.Group();

  const topMat = new THREE.MeshStandardMaterial({
    color: topColor,
    roughness: 0.62,
    metalness: 0.14,
  });
  const sideMat = new THREE.MeshStandardMaterial({
    color: sideColor,
    roughness: 0.74,
    metalness: 0.18,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.72,
    roughness: 0.25,
    metalness: 0.4,
  });

  const topGeo = new THREE.CylinderGeometry(radius, radius * 0.96, 1.8, segments);
  const topMesh = new THREE.Mesh(topGeo, topMat);
  topMesh.position.y = -0.9;
  topMesh.receiveShadow = true;
  topMesh.castShadow = true;
  topMesh.userData.themeRole = "islandTop";
  group.add(topMesh);

  const rimGeo = new THREE.TorusGeometry(radius * 0.985, 0.16, 8, segments * 4);
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.position.y = -0.04;
  rimMesh.userData.themeRole = "accent";
  group.add(rimMesh);

  const underGeo = new THREE.ConeGeometry(radius * 0.94, radius * 0.62, segments);
  const underMesh = new THREE.Mesh(underGeo, sideMat);
  underMesh.rotation.x = Math.PI;
  underMesh.position.y = -1.8 - radius * 0.31;
  underMesh.userData.themeRole = "islandSide";
  group.add(underMesh);

  return { group, topMat, sideMat, rimMat };
}

/** Build the player's 3D Einstein-Hat Glider craft */
export function buildGlider(accentColor, goldColor) {
  const group = new THREE.Group();

  const hatShape = makeHatShape(0.32);
  const hullGeo = new THREE.ExtrudeGeometry(hatShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  hullGeo.rotateX(-Math.PI / 2);
  hullGeo.translate(0, -0.14, 0);

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xeef4ff,
    roughness: 0.24,
    metalness: 0.65,
    emissive: accentColor,
    emissiveIntensity: 0.18,
  });
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.castShadow = true;
  group.add(hull);

  const coreGeo = new THREE.OctahedronGeometry(0.34, 0);
  const coreMat = new THREE.MeshStandardMaterial({
    color: goldColor,
    emissive: goldColor,
    emissiveIntensity: 1.5,
    roughness: 0.12,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  core.position.y = 0.36;
  core.userData.themeRole = "gold";
  group.add(core);

  const ringGeo = new THREE.TorusGeometry(1.15, 0.035, 8, 32);
  const ringMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.35,
    transparent: true,
    opacity: 0.85,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.userData.themeRole = "accent";
  group.add(ring);

  const light = new THREE.PointLight(accentColor, 2.2, 16, 1.5);
  light.position.set(0, 0.6, 0);
  group.add(light);

  const trailLen = 44;
  const trailPositions = new Float32Array(trailLen * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPositions, 3));
  const trailMat = new THREE.LineBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.72,
  });
  const trailLine = new THREE.Line(trailGeo, trailMat);
  trailLine.frustumCulled = false;

  return { group, core, ring, light, trailLine, trailPositions, trailLen, hullMat };
}

/** 1. CENTRAL SANCTUARY: Edge-to-Edge 3D Einstein Monotile Plaza + Morphing Monolith */
export function buildCitadelIsland(reality) {
  const root = new THREE.Group();
  const base = buildIslandBase(22, reality.islandTop, reality.islandSide, reality.accent, 16);
  root.add(base.group);

  // Use level-3 Einstein continuum so the ENTIRE circular plaza is seamlessly paved edge-to-edge!
  const patch = generateEinsteinContinuum(3);
  const plazaTiles = [];
  const tileScale = 1.0;

  const selected = patch.tiles.filter(
    (t) => Math.hypot(t.centroid.x, t.centroid.y) * tileScale < 19.2
  );

  const reflectedCandidates = selected.filter(
    (t) =>
      t.reflected &&
      Math.hypot(t.centroid.x, t.centroid.y) * tileScale > 7.5 &&
      Math.hypot(t.centroid.x, t.centroid.y) * tileScale < 15.5
  );
  const secretTile =
    reflectedCandidates[Math.floor(reflectedCandidates.length * 0.4)] || selected[0];

  const stdMat = new THREE.MeshStandardMaterial({
    color: reality.islandTop,
    roughness: 0.48,
    metalness: 0.2,
  });
  const refMat = new THREE.MeshStandardMaterial({
    color: reality.islandTop,
    emissive: reality.accent,
    emissiveIntensity: 0.28,
    roughness: 0.36,
    metalness: 0.34,
  });
  const secretMat = new THREE.MeshStandardMaterial({
    color: reality.islandTop,
    emissive: reality.gold,
    emissiveIntensity: 0.62,
    roughness: 0.22,
    metalness: 0.5,
  });

  for (const t of selected) {
    const dist = Math.hypot(t.centroid.x, t.centroid.y) * tileScale;
    if (dist < 3.4) continue;

    const shape = new THREE.Shape();
    t.vertices.forEach((v, idx) => {
      const lx = (v.x - t.centroid.x) * tileScale * 0.93;
      const ly = (v.y - t.centroid.y) * tileScale * 0.93;
      if (idx === 0) shape.moveTo(lx, ly);
      else shape.lineTo(lx, ly);
    });
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 1,
    });
    geo.rotateX(-Math.PI / 2);

    const isSecret = t.id === secretTile.id;
    const mat = isSecret ? secretMat : (t.reflected ? refMat : stdMat).clone();
    const mesh = new THREE.Mesh(geo, mat);
    const wx = t.centroid.x * tileScale;
    const wz = -t.centroid.y * tileScale;
    mesh.position.set(wx, 0.04, wz);
    mesh.receiveShadow = true;
    mesh.userData = {
      interactive: isSecret ? "secret_hat" : "plaza_tile",
      tileId: t.id,
      reflected: t.reflected,
      baseY: 0.04,
      lift: 0,
      themeRole: isSecret ? "gold" : t.reflected ? "accentTile" : "islandTop",
    };
    root.add(mesh);
    plazaTiles.push(mesh);
  }

  // Central Aperiodic Monolith + Hologram + Astrolabe Rings
  const monolithGroup = new THREE.Group();
  const pillarGeo = new THREE.CylinderGeometry(0.45, 0.95, 10.6, 6);
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x1b2845,
    roughness: 0.32,
    metalness: 0.65,
  });
  for (const side of [-2.2, 2.2]) {
    const p = new THREE.Mesh(pillarGeo, pillarMat);
    p.position.set(side, 5.3, 0);
    p.castShadow = true;
    monolithGroup.add(p);
  }

  const holoGeo = new THREE.ExtrudeGeometry(makeHatShape(0.82), {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  holoGeo.center();
  const holoMat = new THREE.MeshStandardMaterial({
    color: reality.accent,
    emissive: reality.accent,
    emissiveIntensity: 1.1,
    roughness: 0.16,
    metalness: 0.78,
  });
  const hologram = new THREE.Mesh(holoGeo, holoMat);
  hologram.position.set(0, 7.2, 0);
  hologram.userData = { interactive: "citadel_dossier", themeRole: "accent" };
  monolithGroup.add(hologram);

  const rings = [];
  const ringRadii = [3.2, 4.1, 5.0];
  ringRadii.forEach((r, idx) => {
    const rg = new THREE.TorusGeometry(r, 0.055, 8, 64);
    const rm = new THREE.MeshStandardMaterial({
      color: idx === 1 ? reality.gold : reality.accent,
      emissive: idx === 1 ? reality.gold : reality.accent,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.7,
    });
    const ringMesh = new THREE.Mesh(rg, rm);
    ringMesh.position.set(0, 7.2, 0);
    ringMesh.userData.themeRole = idx === 1 ? "gold" : "accent";
    monolithGroup.add(ringMesh);
    rings.push(ringMesh);
  });
  root.add(monolithGroup);

  // Sky-Lift Launch Beam
  const beamGeo = new THREE.CylinderGeometry(1.5, 2.1, 42, 16, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: reality.gold,
    transparent: true,
    opacity: 0.15,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const launchBeam = new THREE.Mesh(beamGeo, beamMat);
  launchBeam.position.set(0, 21, -15.5);
  launchBeam.userData = { interactive: "sky_launch" };
  root.add(launchBeam);

  const padGeo = new THREE.TorusGeometry(2.1, 0.14, 8, 32);
  const padMat = new THREE.MeshStandardMaterial({
    color: reality.gold,
    emissive: reality.gold,
    emissiveIntensity: 1.45,
  });
  const padRing = new THREE.Mesh(padGeo, padMat);
  padRing.rotation.x = Math.PI / 2;
  padRing.position.set(0, 0.3, -15.5);
  root.add(padRing);

  const label = createFloatingLabel("AIDEN ZHOU", "Hat Citadel · Click Tiles for Sonar · E Dossier", "#38bdf8");
  label.position.set(0, 12.6, 0);
  root.add(label);

  const beamLabel = createFloatingLabel("SKY LIFT ↑", "Aperiodic 3D Sweeper", "#fbbf24");
  beamLabel.scale.set(6.8, 1.75, 1);
  beamLabel.position.set(0, 3.8, -15.5);
  root.add(beamLabel);

  return {
    root,
    plazaTiles,
    hologram,
    rings,
    secretTileMesh: plazaTiles.find((m) => m.userData.interactive === "secret_hat"),
    launchPos: new THREE.Vector3(0, 0, -15.5),
  };
}

/** 2. NORTH ISLAND: Research Observatory with Astrolabe Floor Inlay + 3 LIVE Paper Pavilions */
export function buildObservatoryIsland(reality) {
  const root = new THREE.Group();
  const base = buildIslandBase(21, reality.islandTop, reality.islandSide, 0x2dd4bf, 12);
  root.add(base.group);

  // Architectural inlaid floor astrolabe rings + radial light walkways to the 3 pavilions
  const inlayMat = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x2dd4bf,
    emissiveIntensity: 0.55,
    roughness: 0.3,
    metalness: 0.6,
  });
  for (const rad of [4.8, 11.2, 16.5]) {
    const rMesh = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.055, 6, 48), inlayMat);
    rMesh.rotation.x = Math.PI / 2;
    rMesh.position.y = 0.05;
    root.add(rMesh);
  }
  const walkwayTargets = [
    [-10.5, -2.5],
    [0, -8.5],
    [10.5, -2.5],
  ];
  for (const [tx, tz] of walkwayTargets) {
    const len = Math.hypot(tx, tz - 11);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, len), inlayMat);
    bar.position.set(tx * 0.5, 0.05, (tz + 11) * 0.5);
    bar.rotation.y = Math.atan2(tx, tz - 11);
    root.add(bar);
  }

  const pavilions = [];

  const makePedestal = (x, z, color, paperId, title, tag) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const pedGeo = new THREE.CylinderGeometry(3.2, 3.8, 1.4, 8);
    const pedMat = new THREE.MeshStandardMaterial({
      color: 0x162238,
      roughness: 0.42,
      metalness: 0.4,
    });
    const ped = new THREE.Mesh(pedGeo, pedMat);
    ped.position.y = 0.7;
    ped.userData = { interactive: `paper:${paperId}` };
    g.add(ped);

    const haloGeo = new THREE.TorusGeometry(3.35, 0.08, 8, 36);
    const haloMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.15,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 1.42;
    g.add(halo);

    const archGeo = new THREE.TorusGeometry(4.2, 0.14, 8, 32, Math.PI);
    const archMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.35,
      metalness: 0.7,
    });
    const arch = new THREE.Mesh(archGeo, archMat);
    arch.position.y = 1.4;
    g.add(arch);

    const lbl = createFloatingLabel(title, `${tag} · Click or Press E`, `#${color.toString(16).padStart(6, "0")}`);
    lbl.scale.set(8.6, 2.1, 1);
    lbl.position.set(0, 8.0, 0);
    g.add(lbl);

    root.add(g);
    pavilions.push({ id: paperId, group: g, localPos: new THREE.Vector3(x, 0, z) });
    return g;
  };

  // PAVILION I: AdaptGNS
  const p1 = makePedestal(-10.5, -2.5, 0x38bdf8, "adaptgns", "AdaptGNS", "ICML 2026 · Fluid Graph Sim");
  const tankGeo = new THREE.BoxGeometry(4.8, 3.8, 4.8);
  const tankEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(tankGeo),
    new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })
  );
  tankEdges.position.y = 3.7;
  p1.add(tankEdges);

  const pCount = 48;
  const particles = [];
  const pGeo = new THREE.SphereGeometry(0.13, 10, 10);
  for (let i = 0; i < pCount; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.9,
    });
    const m = new THREE.Mesh(pGeo, mat);
    const px = (Math.random() - 0.5) * 3.8;
    const py = 2.2 + Math.random() * 2.8;
    const pz = (Math.random() - 0.5) * 3.8;
    m.position.set(px, py, pz);
    m.userData = { interactive: "paper:adaptgns" };
    p1.add(m);
    particles.push({
      x: px,
      y: py,
      z: pz,
      vx: (Math.random() - 0.5) * 2.2,
      vy: (Math.random() - 0.5) * 2.2,
      vz: (Math.random() - 0.5) * 2.2,
      mesh: m,
    });
  }
  const maxEdges = 260;
  const edgePosArr = new Float32Array(maxEdges * 6);
  const edgeGeo = new THREE.BufferGeometry();
  edgeGeo.setAttribute("position", new THREE.BufferAttribute(edgePosArr, 3));
  const edgeLines = new THREE.LineSegments(
    edgeGeo,
    new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.55 })
  );
  p1.add(edgeLines);

  // PAVILION II: IRT Safety Benchmarking
  const p2 = makePedestal(0, -8.5, 0x2dd4bf, "irt", "IRT Safety Evals", "ICML 2026 · 6 of 5,694 Items");
  const irtGroup = new THREE.Group();
  irtGroup.position.y = 3.8;
  const curveColors = [0x2dd4bf, 0x38bdf8, 0xfbbf24, 0xf472b6, 0xa78bfa];
  for (let c = 0; c < 5; c++) {
    const pts = [];
    const a = 1.2 + c * 0.55;
    const b = (c - 2) * 0.65;
    for (let s = 0; s <= 32; s++) {
      const th = -2.4 + (s / 32) * 4.8;
      const prob = 1 / (1 + Math.exp(-a * (th - b)));
      pts.push(new THREE.Vector3(th * 0.85, (prob - 0.5) * 2.8, (c - 2) * 0.65));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.06, 6, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: curveColors[c],
      emissive: curveColors[c],
      emissiveIntensity: 1.0,
    });
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    tube.userData = { interactive: "paper:irt" };
    irtGroup.add(tube);
  }
  p2.add(irtGroup);

  // PAVILION III: Polysemanticity
  const p3 = makePedestal(10.5, -2.5, 0xa78bfa, "polysemanticity", "Polysemanticity", "NeurIPS 2025 · Feature Space");
  const polyGroup = new THREE.Group();
  polyGroup.position.y = 4.0;
  const shellGeo = new THREE.IcosahedronGeometry(2.15, 1);
  const shell = new THREE.LineSegments(
    new THREE.EdgesGeometry(shellGeo),
    new THREE.LineBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.3 })
  );
  polyGroup.add(shell);

  const nNodes = 18;
  const nodePts = [];
  const nodeCols = [0xa78bfa, 0x38bdf8, 0xf472b6, 0xfbbf24];
  for (let i = 0; i < nNodes; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / nNodes);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const rad = 0.7 + (i % 3) * 0.52;
    const v = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta) * rad,
      Math.cos(phi) * rad,
      Math.sin(phi) * Math.sin(theta) * rad
    );
    nodePts.push(v);
    const nm = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 10),
      new THREE.MeshStandardMaterial({
        color: nodeCols[i % 4],
        emissive: nodeCols[i % 4],
        emissiveIntensity: 1.2,
      })
    );
    nm.position.copy(v);
    nm.userData = { interactive: "paper:polysemanticity" };
    polyGroup.add(nm);
  }
  const polyEdgeArr = [];
  for (let i = 0; i < nNodes; i++) {
    for (let j = i + 1; j < nNodes; j++) {
      if (nodePts[i].distanceTo(nodePts[j]) < 1.55) {
        polyEdgeArr.push(nodePts[i].x, nodePts[i].y, nodePts[i].z, nodePts[j].x, nodePts[j].y, nodePts[j].z);
      }
    }
  }
  const polyEdgeGeo = new THREE.BufferGeometry();
  polyEdgeGeo.setAttribute("position", new THREE.Float32BufferAttribute(polyEdgeArr, 3));
  polyGroup.add(
    new THREE.LineSegments(
      polyEdgeGeo,
      new THREE.LineBasicMaterial({ color: 0xc4b5fd, transparent: true, opacity: 0.45 })
    )
  );
  p3.add(polyGroup);

  const islandTitle = createFloatingLabel("RESEARCH OBSERVATORY", "3 Playable Papers · ICML & NeurIPS", "#2dd4bf");
  islandTitle.position.set(0, 13.5, -5);
  root.add(islandTitle);

  return {
    root,
    pavilions,
    particles,
    edgeGeo,
    edgePosArr,
    maxEdges,
    irtGroup,
    polyGroup,
  };
}

/** Procedural 3D LatheGeometry Chess Piece Builder */
function createChessPieceMesh(type, color) {
  const isWhite = color === "w";
  const mat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0xf8fafc : 0x1e293b,
    roughness: isWhite ? 0.36 : 0.24,
    metalness: isWhite ? 0.12 : 0.55,
    emissive: isWhite ? 0x38bdf8 : 0xfbbf24,
    emissiveIntensity: isWhite ? 0.12 : 0.16,
  });

  const group = new THREE.Group();
  let profile = [
    [0.0, 0.0], [0.58, 0.0], [0.55, 0.18], [0.42, 0.34], [0.24, 0.95],
    [0.34, 1.08], [0.18, 1.25], [0.28, 1.52], [0.0, 1.68],
  ];
  if (type === "K") {
    profile = [
      [0.0, 0.0], [0.68, 0.0], [0.64, 0.24], [0.46, 0.48], [0.28, 1.5],
      [0.44, 1.72], [0.26, 1.95], [0.44, 2.38], [0.22, 2.52], [0.0, 2.58],
    ];
  } else if (type === "Q") {
    profile = [
      [0.0, 0.0], [0.65, 0.0], [0.62, 0.22], [0.45, 0.46], [0.26, 1.38],
      [0.42, 1.6], [0.24, 1.82], [0.45, 2.18], [0.2, 2.28], [0.0, 2.42],
    ];
  } else if (type === "R") {
    profile = [
      [0.0, 0.0], [0.62, 0.0], [0.58, 0.22], [0.42, 0.45], [0.34, 1.45],
      [0.48, 1.58], [0.48, 1.95], [0.34, 1.95], [0.34, 1.75], [0.0, 1.75],
    ];
  } else if (type === "N") {
    profile = [
      [0.0, 0.0], [0.62, 0.0], [0.58, 0.22], [0.42, 0.48], [0.32, 1.05], [0.0, 1.15],
    ];
  }

  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), mat);
  body.castShadow = true;
  group.add(body);

  if (type === "K") {
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.14), mat);
    vBar.position.y = 2.84;
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.14), mat);
    hBar.position.y = 2.92;
    group.add(vBar, hBar);
  } else if (type === "Q") {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), mat);
    orb.position.y = 2.52;
    group.add(orb);
  } else if (type === "N") {
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.15, 5), mat);
    head.position.set(0, 1.48, 0.12);
    head.rotation.x = 0.55;
    group.add(head);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.65), mat);
    snout.position.set(0, 1.56, 0.34);
    snout.rotation.x = 0.25;
    group.add(snout);
  }

  return group;
}

export function squareToBoardLocal(sq, sqSize = 2.15) {
  const file = sq.charCodeAt(0) - 97;
  const rank = parseInt(sq[1], 10) - 1;
  const x = (file - 3.5) * sqSize;
  const z = (3.5 - rank) * sqSize;
  return new THREE.Vector3(x, 0.42, z);
}

/** 3. EAST ISLAND: Grandmaster's Citadel with giant 3D playable Chessboard */
export function buildChessIsland(reality, initialPieces) {
  const root = new THREE.Group();
  const base = buildIslandBase(20, reality.islandTop, reality.islandSide, 0xfbbf24, 8);
  root.add(base.group);

  const sqSize = 2.15;
  const boardGroup = new THREE.Group();
  // Matte ivory alabaster & obsidian prevents harsh specular white glare under bloom
  const lightSqMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.78, metalness: 0.04 });
  const darkSqMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.35 });
  const sqGeo = new THREE.BoxGeometry(sqSize * 0.98, 0.38, sqSize * 0.98);

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const m = new THREE.Mesh(sqGeo, (r + f) % 2 === 1 ? lightSqMat : darkSqMat);
      m.position.set((f - 3.5) * sqSize, 0.22, (3.5 - r) * sqSize);
      m.receiveShadow = true;
      m.userData = { interactive: "chess_arena" };
      boardGroup.add(m);
    }
  }

  const frameGeo = new THREE.BoxGeometry(sqSize * 8 + 0.9, 0.3, sqSize * 8 + 0.9);
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.22,
    roughness: 0.45,
    metalness: 0.65,
  });
  const frame = new THREE.Mesh(frameGeo, frameMat);
  frame.position.y = 0.08;
  boardGroup.add(frame);

  const obGeo = new THREE.ConeGeometry(0.75, 5.5, 4);
  const obMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.65 });
  const cornerDist = sqSize * 4.55;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const ob = new THREE.Mesh(obGeo, obMat);
      ob.position.set(sx * cornerDist, 2.75, sz * cornerDist);
      boardGroup.add(ob);
    }
  }

  const pieceMeshes = new Map();
  for (const p of initialPieces) {
    const mesh = createChessPieceMesh(p.type, p.color);
    mesh.position.copy(squareToBoardLocal(p.sq, sqSize));
    mesh.traverse((child) => {
      child.userData = { interactive: "chess_arena" };
    });
    boardGroup.add(mesh);
    pieceMeshes.set(p.id, { mesh, ...p });
  }

  root.add(boardGroup);

  const lbl = createFloatingLabel("GRANDMASTER’S CITADEL", "USCF National Master · Press E to Play", "#fbbf24");
  lbl.position.set(0, 11.2, 0);
  root.add(lbl);

  return { root, boardGroup, pieceMeshes, sqSize };
}

/** 4. WEST ISLAND: Experience Spire (Yale ECoG Wave -> SPAR Prism -> Cohere 3D RL Rollout Cluster) */
export function buildSpireIsland(reality) {
  const root = new THREE.Group();
  const base = buildIslandBase(20, reality.islandTop, reality.islandSide, 0xa78bfa, 10);
  root.add(base.group);

  // Central luminous energy conduit rising through all 3 tiers!
  const conduit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.75, 14.5, 12),
    new THREE.MeshStandardMaterial({
      color: 0xa78bfa,
      emissive: 0x8b5cf6,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.75,
    })
  );
  conduit.position.y = 7.4;
  root.add(conduit);

  // Tier 1 (Base): Yale — Floating 3D ECoG Brainwave Ribbon
  const wavePts = [];
  for (let i = 0; i <= 64; i++) {
    const ang = (i / 64) * Math.PI * 2;
    wavePts.push(new THREE.Vector3(Math.cos(ang) * 14.2, 2.2 + Math.sin(ang * 8) * 0.9, Math.sin(ang) * 14.2));
  }
  const waveLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(wavePts),
    new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
  );
  root.add(waveLine);

  // Tier 2 (Mid): SPAR Alignment Terrace + Glowing Rim
  const tier2 = new THREE.Mesh(
    new THREE.CylinderGeometry(11, 12.2, 1.2, 10),
    new THREE.MeshStandardMaterial({ color: 0x1a2342, roughness: 0.45, metalness: 0.35 })
  );
  tier2.position.y = 5.2;
  tier2.userData = { interactive: "experience_dossier" };
  root.add(tier2);

  const rim2 = new THREE.Mesh(
    new THREE.TorusGeometry(11.1, 0.12, 8, 48),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.1 })
  );
  rim2.rotation.x = Math.PI / 2;
  rim2.position.y = 5.8;
  root.add(rim2);

  // Tier 3 (Summit): Cohere RL & Post-Training Spire + Glowing Rim
  const tier3 = new THREE.Mesh(
    new THREE.CylinderGeometry(6.4, 7.2, 1.1, 10),
    new THREE.MeshStandardMaterial({ color: 0x221b42, roughness: 0.35, metalness: 0.45 })
  );
  tier3.position.y = 10.6;
  tier3.userData = { interactive: "experience_dossier" };
  root.add(tier3);

  const rim3 = new THREE.Mesh(
    new THREE.TorusGeometry(6.5, 0.12, 8, 48),
    new THREE.MeshStandardMaterial({ color: 0xa78bfa, emissive: 0xa78bfa, emissiveIntensity: 1.25 })
  );
  rim3.rotation.x = Math.PI / 2;
  rim3.position.y = 11.15;
  root.add(rim3);

  // Central Parameter-Server Core at the Summit
  const rlCore = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.75, 1),
    new THREE.MeshStandardMaterial({
      color: 0xc4b5fd,
      emissive: 0xa78bfa,
      emissiveIntensity: 1.45,
      roughness: 0.15,
      metalness: 0.75,
    })
  );
  rlCore.position.y = 15.6;
  rlCore.userData = { interactive: "experience_dossier" };
  root.add(rlCore);

  // 8 Orbiting Distributed RL Worker Nodes firing glowing gradient packets to the Core!
  const workers = [];
  const packets = [];
  const workerGeo = new THREE.BoxGeometry(1.0, 2.1, 1.0);
  const workerMat = new THREE.MeshStandardMaterial({
    color: 0x312e81,
    emissive: 0x6366f1,
    emissiveIntensity: 0.6,
    roughness: 0.25,
    metalness: 0.7,
  });
  const packetGeo = new THREE.SphereGeometry(0.22, 8, 8);
  const packetMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.0,
  });

  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const wm = new THREE.Mesh(workerGeo, workerMat);
    wm.position.set(Math.cos(ang) * 8.2, 14.2, Math.sin(ang) * 8.2);
    wm.userData = { interactive: "experience_dossier" };
    root.add(wm);
    workers.push({ mesh: wm, baseAngle: ang });

    const pm = new THREE.Mesh(packetGeo, packetMat);
    root.add(pm);
    packets.push({ mesh: pm, phase: i / 8, workerIndex: i });
  }

  const lbl = createFloatingLabel("EXPERIENCE SPIRE", "Cohere RL Summit · SPAR · Yale · Press E", "#a78bfa");
  lbl.position.set(0, 21.0, 0);
  root.add(lbl);

  return { root, rlCore, workers, packets, waveLine };
}

/** 5. SOUTH ISLAND: Garden of Verses & Data (Sanctuary Arch + Lantern Steles + YDN Data Sculpture + Floating Plums) */
export function buildGardenIsland(reality, writingItems) {
  const root = new THREE.Group();
  const base = buildIslandBase(19, reality.islandTop, reality.islandSide, 0xfb7185, 12);
  root.add(base.group);

  // Graceful rose-gold sanctuary moon-gate arch framing the garden
  const gateMesh = new THREE.Mesh(
    new THREE.TorusGeometry(8.2, 0.22, 10, 48, Math.PI),
    new THREE.MeshStandardMaterial({
      color: 0xfda4af,
      emissive: 0xfb7185,
      emissiveIntensity: 0.85,
      roughness: 0.25,
      metalness: 0.6,
    })
  );
  gateMesh.position.set(0, 0.1, 3.8);
  root.add(gateMesh);

  // 5 Glowing Paper-Lantern Steles arranged in a tranquil arc
  const lanterns = [];
  writingItems.forEach((piece, idx) => {
    const ang = -Math.PI * 0.68 + (idx / Math.max(1, writingItems.length - 1)) * Math.PI * 1.36;
    const x = Math.cos(ang) * 12.0;
    const z = Math.sin(ang) * 12.0;

    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.28, 3.8, 8),
      new THREE.MeshStandardMaterial({ color: 0x2a1f2d, roughness: 0.6, metalness: 0.3 })
    );
    post.position.y = 1.9;
    g.add(post);

    const lamp = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.84, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfecdd3,
        emissive: 0xfb7185,
        emissiveIntensity: 1.3,
        roughness: 0.2,
      })
    );
    lamp.position.y = 4.5;
    lamp.userData = { interactive: "writing_dossier" };
    g.add(lamp);

    root.add(g);
    lanterns.push(lamp);
  });

  // Central Yale Daily News Data Sculpture
  const bars = [];
  const barMat = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    emissive: 0xf43f5e,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.4,
    transparent: true,
    opacity: 0.88,
  });
  for (let gx = -2; gx <= 2; gx++) {
    for (let gz = -2; gz <= 2; gz++) {
      const h = 1.0 + ((Math.abs(gx * 3 + gz * 5) % 5) + 1) * 0.85;
      const bm = new THREE.Mesh(new THREE.BoxGeometry(0.68, h, 0.68), barMat);
      bm.position.set(gx * 1.15, h / 2, gz * 1.15);
      bm.userData = { interactive: "writing_dossier" };
      root.add(bm);
      bars.push({ mesh: bm, baseH: h, phase: gx * 0.7 + gz * 1.1 });
    }
  }

  // 110 Drifting 3D Plum Blossom Petals
  const petalCount = 110;
  const petalGeo = new THREE.PlaneGeometry(0.32, 0.22);
  const petalMat = new THREE.MeshBasicMaterial({
    color: 0xfecdd3,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
  });
  const petals = [];
  for (let i = 0; i < petalCount; i++) {
    const m = new THREE.Mesh(petalGeo, petalMat);
    const r = Math.random() * 17;
    const a = Math.random() * Math.PI * 2;
    const y = 1.2 + Math.random() * 13;
    m.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    root.add(m);
    petals.push({ mesh: m, r, a, y, speed: 0.22 + Math.random() * 0.35, drift: 0.4 + Math.random() * 0.6 });
  }

  const lbl = createFloatingLabel("GARDEN OF VERSES", "Journalism · Essays · Poetry · Press E", "#fb7185");
  lbl.position.set(0, 12.6, 3.8);
  root.add(lbl);

  return { root, lanterns, bars, petals };
}

/** 6. SKY LAB: High-altitude floating ring + 3D Playable Aperiodic Minesweeper Arena! */
export function buildSkyLabIsland(reality) {
  const root = new THREE.Group();

  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(23.5, 0.45, 12, 72),
    new THREE.MeshStandardMaterial({
      color: reality.gold,
      emissive: reality.gold,
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.8,
    })
  );
  outerRing.rotation.x = Math.PI / 2;
  outerRing.userData.themeRole = "gold";
  root.add(outerRing);

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(21.2, 0.16, 8, 64),
    new THREE.MeshStandardMaterial({
      color: reality.accent,
      emissive: reality.accent,
      emissiveIntensity: 1.0,
    })
  );
  innerRing.rotation.x = Math.PI / 2;
  innerRing.userData.themeRole = "accent";
  root.add(innerRing);

  const lbl = createFloatingLabel("APERIODIC SKY LAB", "Click 3D Tiles to Play · Right-Click Flag", "#f59e0b");
  lbl.position.set(0, 10.2, -16);
  root.add(lbl);

  return { root, outerRing, innerRing };
}

/** Build glowing waypoint Light-Bridges, 3 Sky Boost Rings, Shooting Stars & Event Horizon Portal */
export function buildSkyFeatures(reality) {
  const root = new THREE.Group();

  const targets = [
    [0, 2, -82],
    [82, 1.5, -10],
    [-82, 2.5, -12],
    [0, 1, 82],
  ];
  const nodeGeo = new THREE.OctahedronGeometry(0.42, 0);
  const nodeMat = new THREE.MeshStandardMaterial({
    color: reality.accent,
    emissive: reality.accent,
    emissiveIntensity: 1.25,
  });
  for (const [tx, ty, tz] of targets) {
    for (let s = 1; s <= 5; s++) {
      const f = 0.26 + (s / 6) * 0.48;
      const m = new THREE.Mesh(nodeGeo, nodeMat);
      m.position.set(tx * f, ty * f + Math.sin((s / 6) * Math.PI) * 3.5 + 1.2, tz * f);
      m.userData.themeRole = "accent";
      root.add(m);
    }
  }

  // 3 Giant Orbital Boost Rings
  const ringDefs = [
    { pos: [42, 22, -46], rotY: -Math.PI / 4 },
    { pos: [-44, 26, -44], rotY: Math.PI / 4 },
    { pos: [0, 20, 44], rotY: 0 },
  ];
  const boostRings = ringDefs.map((def, idx) => {
    const g = new THREE.Group();
    g.position.set(...def.pos);
    g.rotation.y = def.rotY;

    const torusMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.35,
      roughness: 0.2,
      metalness: 0.6,
    });
    const torus = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.28, 12, 48), torusMat);
    g.add(torus);
    root.add(g);
    return {
      group: g,
      torus,
      mat: torusMat,
      pos: new THREE.Vector3(...def.pos),
      radius: 6.8,
      cleared: false,
      index: idx,
    };
  });

  // Animated Shooting Stars streaking periodically across the high sky!
  const meteors = [];
  for (let i = 0; i < 4; i++) {
    const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-12, 4.5, -5)];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.0,
    });
    const line = new THREE.Line(geo, mat);
    root.add(line);
    meteors.push({
      line,
      mat,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      life: 0,
      cooldown: 1.5 + i * 3.2,
    });
  }

  // Secret /elsewhere Event Horizon Portal high above the Sky Lab!
  const portalGroup = new THREE.Group();
  portalGroup.position.set(0, 74, 0);
  const portalMat = createPortalMaterial();
  const portalDisc = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), portalMat);
  portalGroup.add(portalDisc);

  const portalFrame = new THREE.Mesh(
    new THREE.TorusGeometry(7.2, 0.32, 12, 64),
    new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xf472b6,
      emissiveIntensity: 1.5,
    })
  );
  portalGroup.add(portalFrame);

  const portalLabel = createFloatingLabel("ELSEWHERE", "Fly Through to Invert Reality", "#f472b6");
  portalLabel.position.set(0, 10.5, 0);
  portalGroup.add(portalLabel);

  portalGroup.visible = false;
  root.add(portalGroup);

  return { root, boostRings, meteors, portalGroup, portalMat, portalPos: new THREE.Vector3(0, 74, 0) };
}
