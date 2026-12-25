import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

import {
  ISLANDS,
  REALITIES,
  CHESS_INFO,
  WRITING,
} from "./data";
import { createSkyMaterial, createOceanMaterial } from "./shaders";
import {
  buildGlider,
  buildCitadelIsland,
  buildObservatoryIsland,
  buildChessIsland,
  buildSpireIsland,
  buildGardenIsland,
  buildSkyLabIsland,
  buildSkyFeatures,
  squareToBoardLocal,
  createGlowTexture,
} from "./islandBuilders";
import { soundscape } from "./audio";
import {
  createSweeperBoard,
  revealSweeperTile,
  toggleSweeperFlag,
  getActiveSweeperCounts,
} from "../aperiodicSweeper";
import { generateEinsteinContinuum } from "../einsteinPattern";

const NUMBER_COLORS = [
  "#94a3b8",
  "#38bdf8",
  "#34d399",
  "#fbbf24",
  "#f472b6",
  "#a78bfa",
  "#fb7185",
  "#f8fafc",
];

function createNumberSprite(num, isMine = false) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 128, 128);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (isMine) {
    ctx.fillStyle = "#f43f5e";
    ctx.font = '700 72px "Geist", system-ui, sans-serif';
    ctx.fillText("✦", 64, 66);
  } else {
    ctx.fillStyle = NUMBER_COLORS[Math.min(num, NUMBER_COLORS.length - 1)];
    ctx.font = '700 74px "Geist Mono", ui-monospace, monospace';
    ctx.fillText(String(num), 64, 66);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.55, 1.55, 1);
  return sp;
}

export class WorldEngine {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.disposed = false;

    this.realityId = "twilight";
    this.reality = REALITIES.find((r) => r.id === "twilight") || REALITIES[0];

    // Physics / Flight state
    this.gliderPos = new THREE.Vector3(0, 3.2, 13.5);
    this.gliderVel = new THREE.Vector3(0, 0, 0);
    this.gliderYaw = 0; // facing -Z (toward monolith & observatory)
    this.gravityScale = 1.0;
    this.hyperdrive = false;
    this.tourActive = false;
    this.tourTime = 0;

    // Smooth camera orbit
    this.camYaw = 0;
    this.camPitch = 0.24;
    this.camDist = 19.5;
    this.targetCamDist = 19.5;
    this.isDragging = false;
    this.dragMoved = false;
    this.lastPointer = { x: 0, y: 0 };

    // FX: 3D Sonar Rings & Celebration Particle Bursts
    this.sonarRings = [];
    this.fxBursts = [];

    // Autopilot flight curve
    this.autopilot = null;

    // Keyboard state
    this.keys = new Set();

    // Trail history
    this.trailHistory = [];

    // Interactive state
    this.activeIslandId = "citadel";
    this.nearbyPrompt = null;
    this.morphT = 0.366; // Canonical Hat proportion
    this.portalUnlocked = false;
    this.secretHatFound = false;

    // 3D Sweeper state on Sky Lab
    this.continuumData = generateEinsteinContinuum(3);
    this.tileById = new Map(this.continuumData.tiles.map((t) => [t.id, t]));
    this.sweeperSeed = 0;
    this.sweeperBoard = null;
    this.sweeperMeshes = [];
    this.sweeperExplosion = null;
    this.sweeperGroup = new THREE.Group();

    // 3D Chess animations & shatter particles
    this.chessAnimTargets = new Map();
    this.chessShards = [];

    // HUD throttle
    this.lastHudSync = 0;

    this._initScene();
    this._buildWorld();
    this._initSweeper3D("small", this.morphT);
    this._bindEvents();

    this.clock = new THREE.Clock();
    this._animate();
  }

  _initScene() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(this.reality.fogColor, this.reality.fogDensity);

    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.25, 950);
    this.camera.position.set(0, 12, 31);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true, // allows Photo Mode PNG snapshot!
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // Post-processing with UnrealBloomPass
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(w, h),
      this.reality.bloomStrength,
      0.55,
      0.72
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Lights
    this.hemiLight = new THREE.HemisphereLight(
      this.reality.ambientColor,
      0x080d1d,
      this.reality.ambientIntensity
    );
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(this.reality.sunColor, this.reality.sunIntensity || 1.55);
    this.dirLight.position.set(0.45, 0.52, -0.72).normalize().multiplyScalar(140);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 10;
    this.dirLight.shadow.camera.far = 360;
    const d = 120;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.scene.add(this.dirLight);

    // Raycaster
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
  }

  _buildWorld() {
    // 1. Custom GLSL Sky Dome
    this.skyMat = createSkyMaterial(this.reality);
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(520, 36, 24), this.skyMat);
    this.scene.add(this.skyDome);

    // 2. Custom GLSL Animated Reflective Ocean
    const seaIslands = ISLANDS.filter((i) => i.pos[1] < 20).map((i) => [
      i.pos[0],
      i.pos[1],
      i.pos[2],
      i.radius,
    ]);
    this.oceanMat = createOceanMaterial(this.reality, seaIslands);
    const oceanGeo = new THREE.PlaneGeometry(760, 760, 128, 128);
    oceanGeo.rotateX(-Math.PI / 2);
    this.ocean = new THREE.Mesh(oceanGeo, this.oceanMat);
    this.ocean.position.y = -2.2;
    this.scene.add(this.ocean);

    // 3. Ambient floating glowing circular firefly dust motes
    const moteCount = 380;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 260;
      motePos[i * 3 + 1] = 2 + Math.random() * 82;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 260;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
    this.glowTex = createGlowTexture();
    this.moteMat = new THREE.PointsMaterial({
      color: this.reality.accent,
      map: this.glowTex,
      size: 1.35,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.motes = new THREE.Points(moteGeo, this.moteMat);
    this.scene.add(this.motes);

    // 4. Build All 6 Sculpted Islands
    this.citadel = buildCitadelIsland(this.reality);
    this.citadel.root.position.set(0, 0, 0);
    this.scene.add(this.citadel.root);

    this.observatory = buildObservatoryIsland(this.reality);
    this.observatory.root.position.set(0, 4, -82);
    this.scene.add(this.observatory.root);

    this.chess = buildChessIsland(this.reality, CHESS_INFO.puzzle.initialPieces);
    this.chess.root.position.set(82, 3, -10);
    this.scene.add(this.chess.root);

    this.spire = buildSpireIsland(this.reality);
    this.spire.root.position.set(-82, 5, -12);
    this.scene.add(this.spire.root);

    this.garden = buildGardenIsland(this.reality, WRITING);
    this.garden.root.position.set(0, 2, 82);
    this.scene.add(this.garden.root);

    this.skylab = buildSkyLabIsland(this.reality);
    this.skylab.root.position.set(0, 44, 0);
    this.skylab.root.add(this.sweeperGroup);
    this.scene.add(this.skylab.root);

    // 5. Sky Bridges, Boost Rings, Secret Portal
    this.skyFeatures = buildSkyFeatures(this.reality);
    this.scene.add(this.skyFeatures.root);

    // 6. Player's 3D Einstein-Hat Glider + Ribbon Trail
    this.glider = buildGlider(this.reality.accent, this.reality.gold);
    this.glider.group.position.copy(this.gliderPos);
    this.scene.add(this.glider.group);
    this.scene.add(this.glider.trailLine);
    for (let i = 0; i < this.glider.trailLen; i++) {
      this.trailHistory.push(this.gliderPos.clone());
    }
  }

  /** Build / Rebuild the LIVE PLAYABLE 3D Einstein Aperiodic Sweeper on the Sky Lab! */
  _initSweeper3D(presetId = "small", morphT = this.morphT) {
    while (this.sweeperGroup.children.length > 0) {
      this.sweeperGroup.remove(this.sweeperGroup.children[0]);
    }
    this.sweeperMeshes = [];
    this.sweeperExplosion = null;

    this.sweeperBoard = createSweeperBoard(this.continuumData.tiles, {
      presetId,
      seed: this.sweeperSeed,
    });
    this._rebuildSweeperMeshes(morphT);
    this._notifySweeperStatus();
  }

  _rebuildSweeperMeshes(morphT) {
    while (this.sweeperGroup.children.length > 0) {
      this.sweeperGroup.remove(this.sweeperGroup.children[0]);
    }
    this.sweeperMeshes = [];
    if (!this.sweeperBoard) return;

    const theta = morphT * (Math.PI / 2);
    const a = 2 * Math.sin(theta);
    const b = 2 * Math.cos(theta);
    const scale = 1.04;

    const { tileList, revealed, flagged, mines, status, centerAx, centerAy, centerBx, centerBy } =
      this.sweeperBoard;
    const activeCounts = getActiveSweeperCounts(this.sweeperBoard, morphT);
    const boardCx = a * centerAx + b * centerBx;
    const boardCy = a * centerAy + b * centerBy;

    for (const tileId of tileList) {
      const tile = this.tileById.get(tileId);
      if (!tile) continue;

      const cx = a * tile.cxA + b * tile.cxB;
      const cy = a * tile.cyA + b * tile.cyB;

      const shape = new THREE.Shape();
      for (let i = 0; i < 13; i++) {
        const vx = a * tile.vxA[i] + b * tile.vxB[i];
        const vy = a * tile.vyA[i] + b * tile.vyB[i];
        const lx = (vx - cx) * scale * 0.91;
        const ly = (vy - cy) * scale * 0.91;
        if (i === 0) shape.moveTo(lx, ly);
        else shape.lineTo(lx, ly);
      }
      shape.closePath();

      const isRev = revealed.has(tileId);
      const isFlag = flagged.has(tileId);
      const isMine = mines.has(tileId);
      const showMine = isMine && status === "lost";

      const depth = isRev || showMine ? 0.24 : 0.72;
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.04,
        bevelSegments: 1,
      });
      geo.rotateX(-Math.PI / 2);

      let color = tile.reflected ? 0x263a62 : 0x1a2847;
      let emissive = tile.reflected ? 0x38bdf8 : 0x1e3a5f;
      let emissiveIntensity = tile.reflected ? 0.28 : 0.14;

      if (showMine) {
        color = 0x7f1d1d;
        emissive = 0xf43f5e;
        emissiveIntensity = 0.88;
      } else if (isRev) {
        color = 0x0d1526;
        emissive = 0x0ea5e9;
        emissiveIntensity = 0.09;
      } else if (isFlag) {
        color = 0x451a03;
        emissive = 0xf59e0b;
        emissiveIntensity = 0.52;
      }

      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity,
        roughness: 0.35,
        metalness: 0.38,
      });

      const group = new THREE.Group();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData = { interactive: "sweeper_tile", tileId };
      group.add(mesh);

      const wx = (cx - boardCx) * scale;
      const wz = -(cy - boardCy) * scale;
      group.position.set(wx, isRev || showMine ? -0.15 : 0.15, wz);

      if (showMine) {
        const sp = createNumberSprite(0, true);
        sp.position.set(0, 0.95, 0);
        group.add(sp);
      } else if (isRev) {
        const count = activeCounts.get(tileId) || 0;
        if (count > 0) {
          const sp = createNumberSprite(count, false);
          sp.position.set(0, 0.95, 0);
          group.add(sp);
        }
      } else if (isFlag) {
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.05, 1.45, 6),
          new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 0.8 })
        );
        pole.position.y = 1.3;
        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.32, 0),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.8 })
        );
        crystal.position.y = 2.05;
        group.add(pole, crystal);
      }

      this.sweeperGroup.add(group);
      this.sweeperMeshes.push({
        tileId,
        group,
        mesh,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
      });
    }
  }

  _notifySweeperStatus() {
    if (!this.sweeperBoard || !this.callbacks.onSweeperChange) return;
    const b = this.sweeperBoard;
    this.callbacks.onSweeperChange({
      status: b.status,
      minesTotal: b.mineTotal,
      flagged: b.flagged.size,
      revealed: b.revealed.size,
      totalSafe: b.safeTotal,
      morphT: this.morphT,
    });
  }

  resetSweeper3D(presetId = "small") {
    this.sweeperSeed++;
    this._initSweeper3D(presetId, this.morphT);
    soundscape.playStepNote(6);
  }

  setMorph(t) {
    this.morphT = Math.max(0.02, Math.min(0.98, t));
    // Morph central monolith scale slightly for visual feedback
    if (this.citadel?.hologram) {
      this.citadel.hologram.scale.set(0.75 + this.morphT * 0.55, 1.15 - this.morphT * 0.35, 1);
    }
    this._rebuildSweeperMeshes(this.morphT);
    this._notifySweeperStatus();
  }

  /** Dramatic 3D Rigid-Body Explosion of all 3D Sweeper Monotiles! */
  triggerSweeperExplosion() {
    if (!this.sweeperMeshes.length) return;
    soundscape.playExplosion();
    this.sweeperExplosion = { time: 0 };
    for (const item of this.sweeperMeshes) {
      const dir = item.group.position.clone().normalize();
      item.vel.set(
        dir.x * (8 + Math.random() * 14) + (Math.random() - 0.5) * 6,
        14 + Math.random() * 20,
        dir.z * (8 + Math.random() * 14) + (Math.random() - 0.5) * 6
      );
      item.rotVel.set(
        (Math.random() - 0.5) * 7,
        (Math.random() - 0.5) * 7,
        (Math.random() - 0.5) * 7
      );
    }
  }

  /** Sync 3D Chess Pieces on East Island when user solves the Philidor Mate-in-2! */
  animateChessStep(step) {
    if (!this.chess) return;
    const { pieceMeshes, sqSize } = this.chess;

    if (step === "reset") {
      // Restore all pieces
      for (const p of CHESS_INFO.puzzle.initialPieces) {
        const entry = pieceMeshes.get(p.id);
        if (entry) {
          entry.mesh.visible = true;
          entry.mesh.position.copy(squareToBoardLocal(p.sq, sqSize));
        }
      }
      this.chessAnimTargets.clear();
      return;
    }

    if (step === "Qg8") {
      soundscape.playChessClack();
      this.chessAnimTargets.set("wQ", squareToBoardLocal("g8", sqSize));
      // After 600ms Black Rook captures Rxg8!
      setTimeout(() => {
        if (this.disposed) return;
        soundscape.playChessClack();
        const wq = pieceMeshes.get("wQ");
        if (wq) wq.mesh.visible = false;
        this.chessAnimTargets.set("bR", squareToBoardLocal("g8", sqSize));
      }, 650);
    } else if (step === "Nf7") {
      soundscape.playChessClack();
      this.chessAnimTargets.set("wN", squareToBoardLocal("f7", sqSize));
      // Checkmate! Shatter the giant 3D Black King into golden sparks!
      setTimeout(() => {
        if (this.disposed) return;
        this._shatterBlackKing();
      }, 450);
    }
  }

  _shatterBlackKing() {
    const bk = this.chess?.pieceMeshes.get("bK");
    if (!bk) return;
    bk.mesh.visible = false;
    soundscape.playExplosion();

    const origin = bk.mesh.position.clone().add(new THREE.Vector3(0, 1.5, 0));
    const shardGeo = new THREE.OctahedronGeometry(0.28, 0);
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.8,
    });
    for (let i = 0; i < 42; i++) {
      const m = new THREE.Mesh(shardGeo, shardMat);
      m.position.copy(origin);
      this.chess.boardGroup.add(m);
      this.chessShards.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          6 + Math.random() * 14,
          (Math.random() - 0.5) * 14
        ),
        life: 3.4,
      });
    }
  }

  /** Switch the entire 3D archipelago into one of 7 shader/lighting Realities! */
  setReality(id) {
    const r = REALITIES.find((item) => item.id === id);
    if (!r) return;
    this.realityId = id;
    this.reality = r;
    soundscape.playRealityShift();

    // Update sky shader uniforms
    this.skyMat.uniforms.uTopColor.value.set(r.skyTop);
    this.skyMat.uniforms.uMidColor.value.set(r.skyMid);
    this.skyMat.uniforms.uHorizonColor.value.set(r.skyHorizon);
    this.skyMat.uniforms.uSunColor.value.set(r.sunColor);
    this.skyMat.uniforms.uAccentColor.value.set(r.accent);
    this.skyMat.uniforms.uStarStrength.value = r.isLight ? 0.0 : 1.0;
    this.skyMat.uniforms.uEclipse.value = r.eclipse ? 1.0 : 0.0;

    // Update ocean shader uniforms
    this.oceanMat.uniforms.uDeepColor.value.set(r.oceanDeep);
    this.oceanMat.uniforms.uShallowColor.value.set(r.oceanShallow);
    this.oceanMat.uniforms.uGlowColor.value.set(r.oceanGlow);
    this.oceanMat.uniforms.uSunColor.value.set(r.sunColor);
    this.oceanMat.uniforms.uFogColor.value.set(r.fogColor);
    this.oceanMat.uniforms.uFogDensity.value = r.fogDensity;
    this.oceanMat.uniforms.uBlueprint.value = r.wireframe ? 1.0 : 0.0;

    // Update scene fog, lights, bloom, motes
    this.scene.fog.color.set(r.fogColor);
    this.scene.fog.density = r.fogDensity;
    this.hemiLight.color.set(r.ambientColor);
    this.hemiLight.intensity = r.ambientIntensity;
    this.dirLight.color.set(r.sunColor);
    this.dirLight.intensity = r.sunIntensity || 1.5;
    this.bloomPass.strength = r.bloomStrength;
    this.moteMat.color.set(r.accent);

    // Update themed architectural materials + Blueprint CAD wireframe mode!
    const wire = Boolean(r.wireframe);
    this.scene.traverse((obj) => {
      if (obj.isMesh && obj.material && obj !== this.skyDome && obj !== this.ocean) {
        if ("wireframe" in obj.material && obj.userData?.interactive !== "sweeper_tile") {
          obj.material.wireframe = wire;
        }
        const role = obj.userData?.themeRole;
        if (role === "islandTop") obj.material.color.set(r.islandTop);
        else if (role === "islandSide") obj.material.color.set(r.islandSide);
        else if (role === "accent") {
          obj.material.color.set(r.accent);
          if (obj.material.emissive) obj.material.emissive.set(r.accent);
        } else if (role === "gold") {
          obj.material.color.set(r.gold);
          if (obj.material.emissive) obj.material.emissive.set(r.gold);
        }
      }
    });

    this.glider.light.color.set(r.accent);
    this.glider.trailLine.material.color.set(r.accent);

    if (id === "elsewhere") {
      this.unlockPortal(true);
    }
    this.callbacks.onRealityChange?.(id);
  }

  unlockPortal(silent = false) {
    if (this.portalUnlocked) return;
    this.portalUnlocked = true;
    if (this.skyFeatures?.portalGroup) {
      this.skyFeatures.portalGroup.visible = true;
    }
    if (!silent) {
      soundscape.playPortalWarp();
    }
  }

  setGravity(g) {
    this.gravityScale = Math.max(-2, Math.min(4, g));
  }

  setHyperdrive(enabled) {
    this.hyperdrive = Boolean(enabled);
    if (this.hyperdrive) soundscape.playBoostRing(4);
  }

  toggleTour(force) {
    this.tourActive = typeof force === "boolean" ? force : !this.tourActive;
    if (this.tourActive) {
      this.autopilot = null;
      soundscape.playStepNote(8);
    }
    return this.tourActive;
  }

  /** Spawn an expanding glowing 3D Sonar Ring on Hat Citadel plaza */
  spawnSonarRing(pos, colorHex = 0x38bdf8) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.72, 36), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, pos.y + 0.55, pos.z);
    this.scene.add(mesh);
    this.sonarRings.push({ mesh, mat, age: 0, maxAge: 1.15 });
  }

  /** Spawn a 3D glowing particle celebration burst anywhere in the archipelago! */
  spawnBurst(origin, colorHex = 0xfbbf24, count = 36) {
    const geo = new THREE.OctahedronGeometry(0.22, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 1.85,
    });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(origin);
      this.scene.add(m);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const spd = 6 + Math.random() * 14;
      this.fxBursts.push({
        mesh: m,
        vel: new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * spd,
          Math.abs(Math.cos(phi)) * spd + 4,
          Math.sin(phi) * Math.sin(theta) * spd
        ),
        life: 1.8 + Math.random() * 0.9,
        maxLife: 2.7,
      });
    }
  }

  /** Smooth Bezier autopilot glide to any island with automatic postcard camera framing! */
  flyToIsland(islandId) {
    const island = ISLANDS.find((i) => i.id === islandId);
    if (!island) return;
    this.tourActive = false;

    const start = this.gliderPos.clone();
    const ox = island.viewOffset[0];
    const oz = island.viewOffset[2];
    const target = new THREE.Vector3(
      island.pos[0] + ox * 0.56,
      island.pos[1] + (island.id === "skylab" ? 6.5 : island.id === "spire" ? 8.0 : 4.2),
      island.pos[2] + oz * 0.56
    );
    const mid = start.clone().lerp(target, 0.5);
    mid.y = Math.max(start.y, target.y) + Math.min(26, start.distanceTo(target) * 0.25);

    // Compute exact camera yaw so camera sits behind glider looking straight into island center!
    const targetCamYaw = Math.atan2(ox, oz);
    let yawDiff = targetCamYaw - this.camYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

    const targetCamPitch = island.id === "skylab" ? 0.54 : island.id === "spire" ? 0.22 : 0.3;

    const dist = start.distanceTo(target);
    const duration = Math.max(0.95, Math.min(2.5, dist / 50));

    this.autopilot = {
      start,
      mid,
      target,
      startCamYaw: this.camYaw,
      yawDiff,
      startCamPitch: this.camPitch,
      targetCamPitch,
      elapsed: 0,
      duration,
      islandId,
    };
    soundscape.playStepNote(4);
  }

  captureScreenshot() {
    this.composer.render();
    return this.renderer.domElement.toDataURL("image/png");
  }

  _bindEvents() {
    const dom = this.renderer.domElement;

    this._onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
      this.bloomPass.setSize(w, h);
    };
    window.addEventListener("resize", this._onResize);

    this._onKeyDown = (e) => {
      // Ignore keyboard flight when typing in an input or terminal
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const code = e.code;
      this.keys.add(code);
      if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
        this.autopilot = null;
        this.tourActive = false;
      }
      if (code === "KeyE" && this.nearbyPrompt) {
        this._triggerInteraction(this.nearbyPrompt.action);
      }
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };
    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);

    this._onPointerDown = (e) => {
      if (e.button !== 0) return;
      this.isDragging = true;
      this.dragMoved = false;
      this.lastPointer = { x: e.clientX, y: e.clientY };
    };
    this._onPointerMove = (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) this.dragMoved = true;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.camYaw -= dx * 0.0055;
      this.camPitch = Math.max(-0.18, Math.min(1.18, this.camPitch + dy * 0.0045));
    };
    this._onPointerUp = (e) => {
      if (e.button === 0 && !this.dragMoved) {
        this._handleCanvasClick(e, false);
      }
      this.isDragging = false;
    };
    this._onContextMenu = (e) => {
      e.preventDefault();
      this._handleCanvasClick(e, true);
    };
    this._onWheel = (e) => {
      this.targetCamDist = Math.max(9, Math.min(48, this.targetCamDist + e.deltaY * 0.015));
    };

    dom.addEventListener("pointerdown", this._onPointerDown);
    window.addEventListener("pointermove", this._onPointerMove);
    window.addEventListener("pointerup", this._onPointerUp);
    dom.addEventListener("contextmenu", this._onContextMenu);
    dom.addEventListener("wheel", this._onWheel, { passive: true });
  }

  _handleCanvasClick(e, isRightClick) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);

    // 1. Check 3D Sweeper tiles first if near Sky Lab!
    if (this.sweeperMeshes.length > 0 && !this.sweeperExplosion) {
      const tileTargets = this.sweeperMeshes.map((m) => m.mesh);
      const hits = this.raycaster.intersectObjects(tileTargets, false);
      if (hits.length > 0) {
        const tileId = hits[0].object.userData.tileId;
        this._handleSweeperTileClick(tileId, isRightClick);
        return;
      }
    }

    if (isRightClick) return;

    // 2. Check interactive world landmarks, secret hat, and 3D Sonar on Hat Citadel plaza!
    const hits = this.raycaster.intersectObjects(this.scene.children, true);
    for (const hit of hits) {
      const action = hit.object.userData?.interactive;
      if (action === "plaza_tile" && this.citadel?.secretTileMesh) {
        const d = hit.object.position.distanceTo(this.citadel.secretTileMesh.position);
        const tier = d < 5.5 ? "burning" : d < 11 ? "warm" : d < 17 ? "warmer" : "cold";
        const colMap = { burning: 0xfbbf24, warm: 0x38bdf8, warmer: 0x60a5fa, cold: 0x64748b };
        this.spawnSonarRing(hit.object.position, colMap[tier]);
        soundscape.playSonar(tier);
        this.callbacks.onSonarHint?.(tier);
        return;
      }
      if (action) {
        this._triggerInteraction(action);
        return;
      }
    }
  }

  _handleSweeperTileClick(tileId, isRightClick) {
    if (!this.sweeperBoard) return;
    if (this.sweeperBoard.status === "won" || this.sweeperBoard.status === "lost") {
      this.resetSweeper3D("small");
      return;
    }

    if (isRightClick) {
      this.sweeperBoard = toggleSweeperFlag(this.sweeperBoard, tileId);
      soundscape.playStepNote(9);
    } else {
      const res = revealSweeperTile(this.sweeperBoard, tileId, this.morphT);
      this.sweeperBoard = res.board;
      if (res.event === "loss") {
        soundscape.playSonar(0.1);
      } else if (res.event !== "noop") {
        soundscape.playStepNote(this.sweeperBoard.revealed.size % 12);
      }
    }

    this._rebuildSweeperMeshes(this.morphT);
    this._notifySweeperStatus();

    if (this.sweeperBoard.status === "won") {
      this.callbacks.onUnlockRelic?.("skylab");
      setTimeout(() => {
        if (!this.disposed) this.triggerSweeperExplosion();
      }, 320);
    }
  }

  _triggerInteraction(action) {
    if (!action) return;
    if (action === "secret_hat") {
      if (this.citadel?.secretTileMesh) {
        this.spawnBurst(this.citadel.secretTileMesh.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xfbbf24, 48);
        this.spawnSonarRing(this.citadel.secretTileMesh.position, 0xfbbf24);
      }
      if (!this.secretHatFound) {
        this.secretHatFound = true;
        soundscape.playRelicUnlock();
        this.callbacks.onUnlockRelic?.("hat");
      } else {
        soundscape.playSonar("burning");
      }
      return;
    }
    if (action === "sky_launch") {
      this.flyToIsland("skylab");
      soundscape.playBoostRing(2);
      return;
    }
    if (action === "portal_elsewhere") {
      soundscape.playPortalWarp();
      this.setReality(this.realityId === "elsewhere" ? "twilight" : "elsewhere");
      this.callbacks.onOpenOverlay?.({ type: "elsewhere" });
      return;
    }
    if (action.startsWith("paper:")) {
      const paperId = action.split(":")[1];
      this.callbacks.onOpenOverlay?.({ type: "paper", paperId });
      return;
    }
    if (action === "chess_arena") {
      this.callbacks.onOpenOverlay?.({ type: "chess" });
      return;
    }
    if (action === "citadel_dossier") {
      this.callbacks.onOpenOverlay?.({ type: "dossier", tab: "about" });
      return;
    }
    if (action === "experience_dossier") {
      this.callbacks.onOpenOverlay?.({ type: "dossier", tab: "experience" });
      return;
    }
    if (action === "writing_dossier") {
      this.callbacks.onOpenOverlay?.({ type: "dossier", tab: "writing" });
      return;
    }
    if (action === "skylab_controls") {
      this.callbacks.onOpenOverlay?.({ type: "skylab" });
    }
  }

  triggerNearbyAction() {
    if (this.nearbyPrompt) {
      this._triggerInteraction(this.nearbyPrompt.action);
    }
  }

  _updateFlight(dt, elapsed) {
    if (this.tourActive) {
      this.tourTime += dt * 0.14;
      const t = this.tourTime;
      const rad = 74 + Math.sin(t * 2.0) * 18;
      const tx = Math.cos(t) * rad;
      const tz = Math.sin(t) * rad;
      const ty = 18 + Math.sin(t * 1.5) * 14 + Math.cos(t * 0.7) * 6;
      const next = new THREE.Vector3(tx, ty, tz);
      const dir = next.clone().sub(this.gliderPos);
      this.gliderVel.copy(dir).multiplyScalar(1 / Math.max(dt, 0.016));
      this.gliderPos.lerp(next, Math.min(1, dt * 3.0));
      this.gliderYaw = Math.atan2(-dir.x, -dir.z);
      this.camYaw = this.gliderYaw + Math.sin(t * 0.5) * 0.35;
      return;
    }

    if (this.autopilot) {
      const ap = this.autopilot;
      ap.elapsed += dt;
      const u = Math.min(1, ap.elapsed / ap.duration);
      // Smoothstep easing
      const s = u * u * (3 - 2 * u);
      const inv = 1 - s;
      const pos = new THREE.Vector3()
        .addScaledVector(ap.start, inv * inv)
        .addScaledVector(ap.mid, 2 * inv * s)
        .addScaledVector(ap.target, s * s);

      const delta = pos.clone().sub(this.gliderPos);
      this.gliderVel.copy(delta).multiplyScalar(1 / Math.max(dt, 0.016));
      if (delta.lengthSq() > 0.0001) {
        this.gliderYaw = Math.atan2(-delta.x, -delta.z);
      }
      // Smoothly frame destination island dead-center!
      this.camYaw = ap.startCamYaw + ap.yawDiff * s;
      this.camPitch = ap.startCamPitch + (ap.targetCamPitch - ap.startCamPitch) * s;

      this.gliderPos.copy(pos);
      if (u >= 1) {
        this.autopilot = null;
        this.gliderVel.multiplyScalar(0.15);
        // Face glider neatly toward island center
        this.gliderYaw = this.camYaw;
      }
      return;
    }

    // Manual Glider Flight (WASD / Arrows + Space/Shift + F Boost)
    const forward = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    const accel = new THREE.Vector3();

    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) accel.add(forward);
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) accel.sub(forward);
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) accel.add(right);
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) accel.sub(right);

    const boosting = this.keys.has("KeyF") || this.hyperdrive;
    const speedPower = boosting ? 92 : 44;

    if (accel.lengthSq() > 0) {
      accel.normalize().multiplyScalar(speedPower * dt);
      this.gliderVel.add(accel);
      const targetYaw = Math.atan2(-accel.x, -accel.z);
      let diff = targetYaw - this.gliderYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.gliderYaw += diff * Math.min(1, dt * 8);
    }

    // Vertical control
    if (this.keys.has("Space")) {
      this.gliderVel.y += 38 * dt;
    } else if (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight")) {
      this.gliderVel.y -= 34 * dt;
    } else {
      // Gentle hover stabilization toward natural cruise altitude over islands or sea
      let floorY = 2.4;
      for (const isl of ISLANDS) {
        const d2 = Math.hypot(this.gliderPos.x - isl.pos[0], this.gliderPos.z - isl.pos[2]);
        if (d2 < isl.radius + 4) {
          if (isl.id === "skylab" && this.gliderPos.y > 32) {
            floorY = Math.max(floorY, isl.pos[1] + 2.6);
          } else if (isl.id !== "skylab") {
            floorY = Math.max(floorY, isl.pos[1] + 2.6);
          }
        }
      }
      if (this.gravityScale !== 1.0) {
        this.gliderVel.y -= (this.gravityScale - 1.0) * 14 * dt;
      }
      if (this.gliderPos.y < floorY) {
        this.gliderVel.y += (floorY - this.gliderPos.y) * 14 * dt;
      }
    }

    // Smooth air drag
    const drag = Math.exp(-dt * (boosting ? 1.8 : 3.2));
    this.gliderVel.multiplyScalar(drag);
    this.gliderPos.addScaledVector(this.gliderVel, dt);

    // World bounds clamp
    this.gliderPos.x = Math.max(-165, Math.min(165, this.gliderPos.x));
    this.gliderPos.z = Math.max(-165, Math.min(165, this.gliderPos.z));
    this.gliderPos.y = Math.max(1.2, Math.min(92, this.gliderPos.y));

    // Dynamic FOV punch when boosting or in hyperdrive
    const speed = this.gliderVel.length();
    const targetFov = boosting || speed > 26 ? 70 : 58;
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
    this.camera.updateProjectionMatrix();

    // Update sky hyperdrive streak intensity
    const targetWarp = this.hyperdrive ? 1.0 : Math.max(0, (speed - 22) / 36);
    this.skyMat.uniforms.uWarp.value +=
      (targetWarp - this.skyMat.uniforms.uWarp.value) * Math.min(1, dt * 5);

    // Update glider mesh transform & gentle hover bob
    this.glider.group.position.copy(this.gliderPos);
    this.glider.group.position.y += Math.sin(elapsed * 2.8) * 0.18;
    this.glider.group.rotation.y = this.gliderYaw;
    // Bank into turns
    const localRightSpeed = this.gliderVel.x * Math.cos(this.gliderYaw) - this.gliderVel.z * Math.sin(this.gliderYaw);
    this.glider.group.rotation.z = THREE.MathUtils.clamp(-localRightSpeed * 0.025, -0.45, 0.45);
    this.glider.group.rotation.x = THREE.MathUtils.clamp(this.gliderVel.y * 0.02, -0.35, 0.35);

    this.glider.core.rotation.y = elapsed * 2.4;
    this.glider.core.rotation.x = elapsed * 1.4;
    this.glider.ring.rotation.z = elapsed * 1.2;

    // Update ribbon trail
    this.trailHistory.pop();
    this.trailHistory.unshift(this.glider.group.position.clone());
    const posArr = this.glider.trailPositions;
    for (let i = 0; i < this.trailHistory.length; i++) {
      const p = this.trailHistory[i];
      posArr[i * 3] = p.x;
      posArr[i * 3 + 1] = p.y - 0.08;
      posArr[i * 3 + 2] = p.z;
    }
    this.glider.trailLine.geometry.attributes.position.needsUpdate = true;

    // Feed speed into procedural Web Audio engine!
    soundscape.setFlightSpeed(speed);
  }

  _updateWorldAnimations(dt, elapsed) {
    this.skyMat.uniforms.uTime.value = elapsed;
    this.oceanMat.uniforms.uTime.value = elapsed;

    // 1. Hat Citadel kinetic Einstein monotile plaza + rotating monolith!
    if (this.citadel) {
      this.citadel.hologram.rotation.y = elapsed * 0.65;
      this.citadel.hologram.position.y = 7.6 + Math.sin(elapsed * 1.8) * 0.45;
      this.citadel.rings[0].rotation.x = elapsed * 0.5;
      this.citadel.rings[0].rotation.y = elapsed * 0.3;
      this.citadel.rings[1].rotation.y = -elapsed * 0.6;
      this.citadel.rings[1].rotation.z = elapsed * 0.4;
      this.citadel.rings[2].rotation.x = -elapsed * 0.35;
      this.citadel.rings[2].rotation.z = -elapsed * 0.5;

      // Ripple tiles underneath the glider when near Citadel
      const nearCitadel = this.gliderPos.lengthSq() < 30 * 30 && this.gliderPos.y < 14;
      for (const tileMesh of this.citadel.plazaTiles) {
        let targetY = tileMesh.userData.baseY;
        if (tileMesh.userData.interactive === "secret_hat") {
          targetY += 0.14 + Math.sin(elapsed * 3.4) * 0.12;
        }
        if (nearCitadel) {
          const dx = this.gliderPos.x - tileMesh.position.x;
          const dz = this.gliderPos.z - tileMesh.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 5.5) {
            targetY += (1 - dist / 5.5) * 0.85;
          }
        }
        tileMesh.position.y += (targetY - tileMesh.position.y) * Math.min(1, dt * 8);
      }

      // Auto-trigger Sky-Lift Launch Beam when hovering right inside it!
      if (!this.autopilot && this.gliderPos.y < 12) {
        const dBeam = Math.hypot(
          this.gliderPos.x - this.citadel.launchPos.x,
          this.gliderPos.z - this.citadel.launchPos.z
        );
        if (dBeam < 1.9) {
          this.flyToIsland("skylab");
          soundscape.playBoostRing(2);
        }
      }
    }

    // 2. Research Observatory LIVE 3D Sculptures
    if (this.observatory) {
      // AdaptGNS 3D Particle Fluid Tank + Dynamic Graph Edges
      const { particles, edgePosArr, edgeGeo, maxEdges } = this.observatory;
      for (const p of particles) {
        // Gentle swirling vortex turbulence
        p.vx += (-p.z * 0.9 + Math.sin(elapsed * 1.4 + p.y) * 1.2) * dt;
        p.vz += (p.x * 0.9 + Math.cos(elapsed * 1.3 + p.x) * 1.2) * dt;
        p.vy += Math.sin(elapsed * 2.1 + p.x) * 0.9 * dt;
        p.vx *= 0.985;
        p.vy *= 0.985;
        p.vz *= 0.985;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;

        // Bounce inside glass tank [-2.1, 2.1] x [1.9, 5.4]
        if (p.x < -2.05 || p.x > 2.05) { p.vx *= -0.9; p.x = Math.max(-2.05, Math.min(2.05, p.x)); }
        if (p.z < -2.05 || p.z > 2.05) { p.vz *= -0.9; p.z = Math.max(-2.05, Math.min(2.05, p.z)); }
        if (p.y < 2.0 || p.y > 5.3) { p.vy *= -0.9; p.y = Math.max(2.0, Math.min(5.3, p.y)); }
        p.mesh.position.set(p.x, p.y, p.z);
      }
      let eIdx = 0;
      for (let i = 0; i < particles.length && eIdx < maxEdges; i++) {
        for (let j = i + 1; j < particles.length && eIdx < maxEdges; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dz = particles[i].z - particles[j].z;
          if (dx * dx + dy * dy + dz * dz < 1.55) {
            edgePosArr[eIdx * 6] = particles[i].x;
            edgePosArr[eIdx * 6 + 1] = particles[i].y;
            edgePosArr[eIdx * 6 + 2] = particles[i].z;
            edgePosArr[eIdx * 6 + 3] = particles[j].x;
            edgePosArr[eIdx * 6 + 4] = particles[j].y;
            edgePosArr[eIdx * 6 + 5] = particles[j].z;
            eIdx++;
          }
        }
      }
      edgeGeo.setDrawRange(0, eIdx * 2);
      edgeGeo.attributes.position.needsUpdate = true;

      // IRT curves & Polysemanticity constellation rotation
      this.observatory.irtGroup.rotation.y = elapsed * 0.35;
      this.observatory.polyGroup.rotation.y = -elapsed * 0.42;
      this.observatory.polyGroup.rotation.x = Math.sin(elapsed * 0.6) * 0.18;
    }

    // 3. Experience Spire: Cohere 3D Distributed RL Rollout Packets!
    if (this.spire) {
      this.spire.rlCore.rotation.y = elapsed * 0.8;
      this.spire.rlCore.rotation.z = elapsed * 0.45;
      this.spire.waveLine.rotation.y = elapsed * 0.25;

      const corePos = this.spire.rlCore.position;
      for (const w of this.spire.workers) {
        const ang = w.baseAngle + elapsed * 0.25;
        w.mesh.position.x = Math.cos(ang) * 7.8;
        w.mesh.position.z = Math.sin(ang) * 7.8;
        w.mesh.lookAt(corePos);
      }
      for (const pkt of this.spire.packets) {
        pkt.phase = (pkt.phase + dt * 0.68) % 1;
        const wPos = this.spire.workers[pkt.workerIndex].mesh.position;
        pkt.mesh.position.lerpVectors(wPos, corePos, pkt.phase);
        pkt.mesh.position.y += Math.sin(pkt.phase * Math.PI) * 2.1;
      }
    }

    // 4. Garden of Verses: Floating Plum Blossom Petals + Data Bars + Lanterns
    if (this.garden) {
      for (const l of this.garden.lanterns) {
        l.rotation.y = elapsed * 0.7;
        l.position.y = 4.3 + Math.sin(elapsed * 2.0 + l.position.x) * 0.25;
      }
      for (const b of this.garden.bars) {
        const scaleY = 0.75 + 0.35 * Math.sin(elapsed * 1.4 + b.phase);
        b.mesh.scale.y = scaleY;
        b.mesh.position.y = (b.baseH * scaleY) / 2;
      }
      for (const p of this.garden.petals) {
        p.a += dt * p.speed * 0.35;
        p.y -= dt * p.drift;
        if (p.y < 0.8) p.y = 14;
        p.mesh.position.set(
          Math.cos(p.a) * p.r + Math.sin(elapsed + p.y) * 0.6,
          p.y,
          Math.sin(p.a) * p.r
        );
        p.mesh.rotation.x += dt * 1.2;
        p.mesh.rotation.z += dt * 0.9;
      }
    }

    // 5. Chess Piece Smooth Movement & Golden Checkmate Shards
    if (this.chess) {
      for (const [id, target] of this.chessAnimTargets.entries()) {
        const entry = this.chess.pieceMeshes.get(id);
        if (entry) {
          entry.mesh.position.lerp(target, Math.min(1, dt * 8));
        }
      }
      for (let i = this.chessShards.length - 1; i >= 0; i--) {
        const sh = this.chessShards[i];
        sh.vel.y -= 18 * dt;
        sh.mesh.position.addScaledVector(sh.vel, dt);
        sh.mesh.rotation.x += dt * 6;
        sh.mesh.rotation.y += dt * 5;
        sh.life -= dt;
        sh.mesh.scale.setScalar(Math.max(0.01, sh.life / 3.4));
        if (sh.life <= 0) {
          this.chess.boardGroup.remove(sh.mesh);
          this.chessShards.splice(i, 1);
        }
      }
    }

    // 6. Sky Lab Ring Spin + 3D Sweeper Victory Rigid-Body Explosion Physics!
    if (this.skylab) {
      this.skylab.outerRing.rotation.z = elapsed * 0.08;
      this.skylab.innerRing.rotation.z = -elapsed * 0.14;
    }
    if (this.sweeperExplosion) {
      this.sweeperExplosion.time += dt;
      for (const item of this.sweeperMeshes) {
        item.vel.y -= 19.6 * dt * this.gravityScale;
        item.group.position.addScaledVector(item.vel, dt);
        item.group.rotation.x += item.rotVel.x * dt;
        item.group.rotation.y += item.rotVel.y * dt;
        item.group.rotation.z += item.rotVel.z * dt;
      }
      if (this.sweeperExplosion.time > 4.6) {
        this.sweeperExplosion = null;
        this._initSweeper3D("small", this.morphT);
      }
    }

    // 7. Sky Boost Rings & Secret Event Horizon Portal Collision Detection!
    if (this.skyFeatures) {
      this.skyFeatures.portalMat.uniforms.uTime.value = elapsed;
      this.skyFeatures.portalGroup.lookAt(this.camera.position);

      let clearedCount = 0;
      for (const ring of this.skyFeatures.boostRings) {
        ring.torus.rotation.z = elapsed * (ring.cleared ? 1.6 : 0.7);
        if (ring.cleared) clearedCount++;
        const d = this.gliderPos.distanceTo(ring.pos);
        if (d < ring.radius) {
          // Boost burst!
          if (!ring.cleared) {
            ring.cleared = true;
            clearedCount++;
            ring.mat.color.set(0xfbbf24);
            ring.mat.emissive.set(0xfbbf24);
            this.spawnBurst(ring.pos, 0xfbbf24, 34);
            soundscape.playBoostRing(clearedCount);
            if (clearedCount >= this.skyFeatures.boostRings.length) {
              this.callbacks.onUnlockRelic?.("rings");
            }
          }
          const boostDir = new THREE.Vector3(-Math.sin(this.gliderYaw), 0.15, -Math.cos(this.gliderYaw)).normalize();
          this.gliderVel.addScaledVector(boostDir, 28 * dt);
        }
      }

      // Fly straight through the unlocked Event Horizon Portal!
      if (this.portalUnlocked && this.gliderPos.distanceTo(this.skyFeatures.portalPos) < 8.5) {
        this.gliderPos.y -= 14;
        this.spawnBurst(this.skyFeatures.portalPos, 0xf472b6, 56);
        this._triggerInteraction("portal_elsewhere");
      }

      // Shooting stars streaking periodically across the night/eclipse sky!
      for (const m of this.skyFeatures.meteors || []) {
        if (m.life > 0) {
          m.life -= dt;
          m.pos.addScaledVector(m.vel, dt);
          m.line.position.copy(m.pos);
          m.mat.opacity = Math.max(0, Math.sin((m.life / 1.4) * Math.PI) * (this.reality.isLight ? 0 : 0.85));
        } else {
          m.cooldown -= dt;
          if (m.cooldown <= 0) {
            const ang = Math.random() * Math.PI * 2;
            m.pos.set(Math.cos(ang) * 210, 95 + Math.random() * 65, Math.sin(ang) * 210);
            m.vel.set((Math.random() - 0.5) * 140, -34 - Math.random() * 25, (Math.random() - 0.5) * 140);
            m.life = 1.4;
            m.cooldown = 3.5 + Math.random() * 6.5;
          }
        }
      }
    }

    // 8. Animate 3D Sonar Rings & Celebration Particle Bursts!
    for (let i = this.sonarRings.length - 1; i >= 0; i--) {
      const sr = this.sonarRings[i];
      sr.age += dt;
      const p = sr.age / sr.maxAge;
      sr.mesh.scale.setScalar(1 + p * 12);
      sr.mat.opacity = Math.max(0, (1 - p) * 0.85);
      if (p >= 1) {
        this.scene.remove(sr.mesh);
        sr.mesh.geometry.dispose();
        sr.mat.dispose();
        this.sonarRings.splice(i, 1);
      }
    }
    for (let i = this.fxBursts.length - 1; i >= 0; i--) {
      const b = this.fxBursts[i];
      b.life -= dt;
      b.vel.y -= 15 * dt * this.gravityScale;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.mesh.rotation.x += dt * 7;
      b.mesh.rotation.y += dt * 6;
      b.mesh.scale.setScalar(Math.max(0.01, b.life / b.maxLife));
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        this.fxBursts.splice(i, 1);
      }
    }
  }

  _updateCamera(dt) {
    this.camDist += (this.targetCamDist - this.camDist) * Math.min(1, dt * 8);
    const offsetX = Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
    const offsetY = Math.sin(this.camPitch) * this.camDist + 3.2;
    const offsetZ = Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist;

    const desiredPos = new THREE.Vector3(
      this.gliderPos.x + offsetX,
      Math.max(1.2, this.gliderPos.y + offsetY),
      this.gliderPos.z + offsetZ
    );
    this.camera.position.lerp(desiredPos, Math.min(1, dt * 9));
    const lookTarget = this.gliderPos.clone().add(new THREE.Vector3(0, 1.4, 0));
    this.camera.lookAt(lookTarget);
  }

  _updateProximityAndHud(now) {
    if (now - this.lastHudSync < 80) return;
    this.lastHudSync = now;

    // Find closest island
    let bestIsland = ISLANDS[0];
    let bestDist = Infinity;
    for (const isl of ISLANDS) {
      const dx = this.gliderPos.x - isl.pos[0];
      const dy = (this.gliderPos.y - isl.pos[1]) * 1.4;
      const dz = this.gliderPos.z - isl.pos[2];
      const d = Math.hypot(dx, dy, dz);
      if (d < bestDist) {
        bestDist = d;
        bestIsland = isl;
      }
    }

    if (bestIsland.id !== this.activeIslandId && bestDist < 42) {
      this.activeIslandId = bestIsland.id;
      soundscape.setIsland(bestIsland.id);
    }

    // Determine context-sensitive [E] interact prompt
    let prompt = null;

    // Check hidden reflected hat on Hat Citadel
    if (this.citadel?.secretTileMesh && !this.secretHatFound) {
      const sPos = this.citadel.secretTileMesh.position;
      if (Math.hypot(this.gliderPos.x - sPos.x, this.gliderPos.z - sPos.z) < 3.6 && this.gliderPos.y < 7) {
        prompt = {
          title: "Unusual Reflected Monotile",
          subtitle: "Press E or Click to Inspect Relic",
          action: "secret_hat",
          accent: "#fbbf24",
        };
      }
    }

    // Check individual paper pavilions on North Observatory
    if (!prompt && bestIsland.id === "observatory" && bestDist < 28) {
      const obsOrigin = this.observatory.root.position;
      for (const pav of this.observatory.pavilions) {
        const wx = obsOrigin.x + pav.localPos.x;
        const wz = obsOrigin.z + pav.localPos.z;
        if (Math.hypot(this.gliderPos.x - wx, this.gliderPos.z - wz) < 8.5) {
          const names = {
            adaptgns: "AdaptGNS · Live Fluid Graph Lab",
            irt: "IRT Safety Evals · Fluid Benchmark Challenge",
            polysemanticity: "Polysemanticity · Checkpoint Scrubber",
          };
          prompt = {
            title: names[pav.id],
            subtitle: "Press E or Click Pavilion to Launch Interactive Lab",
            action: `paper:${pav.id}`,
            accent: "#2dd4bf",
          };
          break;
        }
      }
    }

    // Island-level fallback prompt
    if (!prompt && bestDist < 24) {
      const islandPrompts = {
        citadel: { title: "Hat Citadel · Aiden Zhou", subtitle: "Press E for Dossier & Resume", action: "citadel_dossier", accent: "#38bdf8" },
        observatory: { title: "Research Observatory", subtitle: "Fly near a Pavilion or Press E for AdaptGNS Lab", action: "paper:adaptgns", accent: "#2dd4bf" },
        chess: { title: "Grandmaster’s Citadel", subtitle: "Press E to Solve Philidor Smothered Mate-in-2", action: "chess_arena", accent: "#fbbf24" },
        spire: { title: "Experience Spire", subtitle: "Press E for Cohere · SPAR · Yale", action: "experience_dossier", accent: "#a78bfa" },
        garden: { title: "Garden of Verses & Data", subtitle: "Press E to Read Essays, Journalism & Poetry", action: "writing_dossier", accent: "#fb7185" },
        skylab: { title: "Aperiodic Sky Lab · 3D Sweeper", subtitle: "Click 3D Tiles Directly · Press E for Morph Controls", action: "skylab_controls", accent: "#f59e0b" },
      };
      prompt = islandPrompts[bestIsland.id] || null;
    }

    this.nearbyPrompt = prompt;

    const clearedRings = this.skyFeatures
      ? this.skyFeatures.boostRings.filter((r) => r.cleared).length
      : 0;

    this.callbacks.onTelemetry?.({
      x: Math.round(this.gliderPos.x),
      y: Math.round(this.gliderPos.y),
      z: Math.round(this.gliderPos.z),
      yaw: this.gliderYaw,
      speed: Math.round(this.gliderVel.length()),
      activeIslandId: this.activeIslandId,
      prompt,
      clearedRings,
      totalRings: 3,
      portalUnlocked: this.portalUnlocked,
      tourActive: this.tourActive,
    });
  }

  _animate = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this._animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    this._updateFlight(dt, elapsed);
    this._updateWorldAnimations(dt, elapsed);
    this._updateCamera(dt);
    this._updateProximityAndHud(performance.now());

    this.composer.render();
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this._onResize);
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    window.removeEventListener("pointermove", this._onPointerMove);
    window.removeEventListener("pointerup", this._onPointerUp);
    const dom = this.renderer.domElement;
    dom.removeEventListener("pointerdown", this._onPointerDown);
    dom.removeEventListener("contextmenu", this._onContextMenu);
    dom.removeEventListener("wheel", this._onWheel);
    this.renderer.dispose();
    if (dom.parentNode) dom.parentNode.removeChild(dom);
  }
}
