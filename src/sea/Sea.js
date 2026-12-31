import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import * as P from "./paint";
import * as T from "./things";
import * as G from "./land";
import * as F from "./plants";
import { WORLD } from "./chart";
import { Sound } from "./sound";
import { Cat, feeler, stroll } from "./cat";
import { Rig } from "./rig";
import { Finale, Stars } from "./finale";
import { Trail } from "./trail";
import { Kites } from "./kites";
import { Wind } from "./wind";
import { Wonders } from "./wonders";

// The sea is a torus: sail far enough in any direction and you come home.
const L = 560;
const wrap = (d) => d - L * Math.round(d / L);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const tmp = new THREE.Vector3();
const pointing = new THREE.Raycaster();
const goal = new THREE.Vector3();

export class Sea {
  /** `ink`: whether it begins in ink. */
  constructor(el, on = {}, { ink = false } = {}) {
    this.el = el;
    this.on = on;
    this.sound = new Sound();
    this.wrap = wrap;
    // what has happened so far this visit. None of it is saved: every visit begins at the beginning
    this.memory = { read: [], heard: [], awake: [], lit: false, friend: false, finished: false, sky: false, inky: false };
    this.wx = { rain: 0, fog: 0, aurora: 0, kind: "clear", until: 55 + Math.random() * 50, wet: 0 };
    this.floating = 0;
    this.marks = {};
    this.time = 0;
    this.hour = 0.685;
    this.hourGoal = null;
    this.x = 0;
    this.z = 0;
    this.heading = 0;
    this.camYaw = 0;
    this.look = { yaw: 0, up: 0 };
    this.speed = 0;
    this.afloat = 0;
    this.keys = new Set();
    this.pointer = null;
    this.paused = false;
    this.things = [];
    this.solids = [];
    this.terrain = []; // height maps, for the shallows and for keeping the camera out of hillsides
    this.lanterns = [];
    this.zoom = this.zoomed = 1;
    this.ink = this.began = P.U.uInk.value = ink ? 1 : 0; // 1 paints it all in ink
    this.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.renderer = new THREE.WebGLRenderer({ powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    // a phone has less to spare, and a smaller picture to spend it on
    this.phone = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600;
    this.ratio = this.best = Math.min(devicePixelRatio || 1, this.phone ? 1.5 : 2);
    this.patience = 15;
    P.U.uFine.value = this.phone ? 0 : 1;
    T.Pile.dabs = !this.phone;
    const canvas = this.renderer.domElement;
    canvas.addEventListener("webglcontextlost", () => on.lost?.());
    canvas.addEventListener("webglcontextrestored", () => this.start().then(() => on.back?.()));
    // something this machine can't draw at all
    this.renderer.debug.onShaderError = (gl, program) => {
      if (!gl.isContextLost()) on.fail?.(new Error(gl.getProgramInfoLog(program)));
    };
    el.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.3, 1400);
    this.target = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType });
    this.target.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.paper = P.paperMaterial();
    this.paper.uniforms.tDepth.value = this.target.depthTexture;
    this.paper.uniforms.tScene.value = this.target.texture;
    this.paperScene = new THREE.Scene();
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.paper);
    this.paperScene.add(this.sheet);
    // the outlines, for ink: found first, then softened from side to side
    this.edges = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.soft = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.edge = P.edgeMaterial();
    this.edge.uniforms.tDepth.value = this.target.depthTexture;
    this.edge.uniforms.tScene.value = this.target.texture;
    this.soften = P.softenMaterial();
    this.soften.uniforms.tLine.value = this.edges.texture;
    this.paper.uniforms.tLine.value = this.soft.texture;
    // how the mist lies, in every direction
    this.banks = new THREE.WebGLRenderTarget(1024, 1, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
    this.bank = P.banksMaterial();
    P.U.uBanks.value = this.banks.texture;
    this.paperCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.solid = P.gouache();
    this.stone = P.gouache({ stone: true });
    this.fluted = P.gouache({ stone: true, grain: 1 });
    this.mist = P.mistMaterial();
    this.halo = P.haloTexture();

    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 24), P.skyMaterial());
    this.sky.frustumCulled = false;
    this.sky.renderOrder = 1; // last of the solid things, so hidden sky is never painted
    this.scene.add(this.sky);

    this.ripples = Array.from({ length: P.RIPPLES }, () => new THREE.Vector4(0, 0, -99, 0));
    this.ripple = 0;
    this.water = new Reflector(new THREE.PlaneGeometry(1500, 1500), { shader: P.waterShader, textureWidth: 1024, textureHeight: 640, multisample: 0 });
    Object.assign(this.water.material.uniforms, P.U, { uRipples: { value: this.ripples }, uPigment: { value: Object.values(P.PIGMENTS) } });
    this.water.rotation.x = -Math.PI / 2;
    // The reflection is made before the picture is begun. Left to itself it's made halfway through, and
    // a picture this size takes time to put aside and take up again.
    const mirror = this.water.onBeforeRender.bind(this.water);
    this.water.onBeforeRender = () => {};
    this.reflect = () => {
      // the water breaks up what it reflects, so there's no need to paint that dab by dab
      const fine = P.U.uFine.value;
      P.U.uFine.value = 0;
      this.camera.updateMatrixWorld();
      this.water.updateMatrixWorld();
      mirror(this.renderer, this.scene, this.camera);
      P.U.uFine.value = fine;
    };
    this.scene.add(this.water);

    this.makeLand();
    this.chartShallows();
    this.makeBoat();
    this.makeCreatures();
    this.wonders = new Wonders(this, this.found);
    this.stars = new Stars(this);
    this.wind = new Wind(this);
    this.kites = new Kites(this);
    this.trail = new Trail(this);
    this.rain = this.mesh(T.rainGeometry(this.phone ? 2200 : 5200), P.rainMaterial());
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.scene.add(this.rain);
    this.listen();
    this.resize();
    P.U.uFlood.value.w = P.U.uVoyage.value = P.U.uClear.value = 0;
    P.setHour(this.hour);
    this.slow = 0;
  }

  /**
   * Sets it going, once the graphics card has every paint mixed. It mixes them side by side, and leaves the
   * page free while it does. Left until each is first wanted, they're mixed one by one and everything waits.
   */
  async start() {
    if (this.gone) return;
    const { renderer, sheet } = this;
    renderer.setAnimationLoop(null);
    const mixed = [];
    const mix = (scene, camera, target) => {
      renderer.setRenderTarget(target); // they come out differently for the screen
      mixed.push(renderer.compileAsync(scene, camera));
    };
    mix(this.scene, this.camera, this.target);
    mix(this.trail.scene, this.trail.camera, this.trail.map);
    for (const [material, target] of [[this.bank, this.banks], [this.edge, this.edges], [this.soften, this.soft], [this.paper, null]]) {
      sheet.material = material;
      mix(this.paperScene, this.paperCam, target);
    }
    await Promise.all(mixed);
    if (this.gone) return;
    // They're only finished off the first time they're used, so paint one picture and wait for it to dry.
    // Anything there is to ask about them is asked first, or it would have to wait too.
    for (const paint of renderer.info.programs) paint.getUniforms();
    this.last = performance.now();
    this.frame();
    const gl = renderer.getContext();
    const dry = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    while (dry && !this.gone && gl.getSyncParameter(dry, gl.SYNC_STATUS) === gl.UNSIGNALED) await new Promise((done) => setTimeout(done, 20));
    if (this.gone) return;
    this.last = performance.now();
    renderer.setAnimationLoop(() => this.frame());
  }

  mesh(geo, mat = this.solid) {
    return new THREE.Mesh(geo, mat);
  }

  glowSprite(size, color = "#ffc36b") {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.halo, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    s.scale.setScalar(size);
    return s;
  }

  /** Put something in the world. `lift` things rise into the air when the world turns over; `deep` is how far down they go. */
  place(x, z, { lift = 0, deep = 0, solids = [], ...rest } = {}) {
    const group = new THREE.Group();
    this.scene.add(group);
    const thing = { x, z, group, deep, lift: lift && G.berth(deep, lift), phase: Math.abs(x * 0.7 + z) % 6.28, ...rest };
    this.things.push(thing);
    for (const [dx, dz, r] of solids) this.solids.push({ thing, dx, dz, r });
    return thing;
  }

  makeLand() {
    const rand = T.rng(20);

    // the old tree and its swing
    {
      const t = this.place(26, -62, { lift: 24, deep: G.depth(14.5), solids: [[0, 0, 15]] });
      const p = new T.Pile();
      const isle = G.meadow({ R: 14.5, deep: G.depth(14.5), h: 4, face: 0.5, flat: 7.5, seed: 41, land: "rose", wild: 0.2 });
      const tops = G.lay(p, isle, { rings: 40, spokes: 120 });
      this.chart(t, isle, (x, y, z) => y > 12 && Math.hypot(x, z) < 13);
      const hang = F.greatTree(p, 3.9, rand);
      G.shadow(p, tops, [{ x: 0, z: 1, s: 8 }], 0.86);
      F.sward(p, isle, { count: 210, rand, bloom: "daisy", ok: (x, z) => Math.hypot(x, z) > 3.4 });
      t.group.add(this.mesh(p.build(), this.stone), this.fireflies(26, isle, rand));
      const rope = hang.y - 5.5;
      this.swing = this.mesh(T.swingGeometry(rope));
      this.swing.position.copy(hang);
      t.group.add(this.swing);
      t.group.add(this.drift(150, () => [(rand() - 0.5) * 18, 19 + rand() * 3, (rand() - 0.5) * 18], P.driftMaterial({ color: "#f7b3a0", size: 0.42, height: 19 })));
      this.marks.tree = t;
      const feel = feeler(tops.ground);
      t.shore = {
        // round to the far side of the swing, so that it jumps on facing us
        route: (boat) => [
          ...stroll(feel, boat, { x: hang.x, z: hang.z - (boat.z > hang.z ? 2.3 : -2.3) }),
          { p: new THREE.Vector3(0, 0.07 - rope, 0), into: this.swing, leap: true },
        ],
      };
    }
    // the arch
    {
      const t = this.place(-34, -92, { lift: 13, deep: 11.5, solids: [[-15, 0, 5.4], [15, 0, 5.4]] });
      t.group.rotation.y = 0.2;
      const p = new T.Pile();
      const L = G.LANDS.rose;
      p.add(T.archGeometry(1.7), new THREE.Matrix4(), (col, v, n) => {
        const w = G.fbm(v.x * 0.2 + 30, v.y * 0.13 + v.z * 0.2, 5, 3);
        col.copy(L.rock).lerp(L.dark, THREE.MathUtils.clamp((w - 0.4) * 2.4, 0, 1));
        if (v.y > 7 && n.y + (w - 0.5) * 0.7 > 0.5) col.copy(L.grass).lerp(L.dry, THREE.MathUtils.clamp(w * 2 - 0.6, 0, 1));
      }, { dab: true });
      for (const [x, y, size] of [[-5, 25, 1.5], [1.4, 26.1, 2], [6.4, 24.6, 1.2]]) F.TREES.pine(p, new THREE.Vector3(x, y, 0), size, rand);
      for (const [x, y] of [[-8.4, 22.6], [-2, 26], [4.2, 25.6], [9, 22]]) F.TREES.bush(p, new THREE.Vector3(x, y, 0.8), 0.8, rand, F.LEAVES.warm);
      t.group.add(this.mesh(p.build(), this.stone));
      this.marks.arch = t;
      const feel = feeler(T.archGeometry(1.7));
      const up = {};
      t.shore = {
        // up the outside of the nearer leg, then a nap under the trees
        route: (boat) => {
          const side = Math.sign(boat.x) || 1;
          if (up[side]) return up[side].map((q) => ({ ...q }));
          const path = (up[side] = []);
          for (let k = 0; k <= 40; k++) {
            const a = 0.1 + (k / 40) * (Math.PI / 2 - 0.1);
            const n = new THREE.Vector3(Math.cos(a) * side, Math.sin(a), 0);
            const c = new THREE.Vector3(Math.cos(a) * 15 * side, Math.sin(a) * 22, 0);
            const hit = feel.cast(c.clone().addScaledVector(n, 12), n.clone().negate());
            if (hit) path.push({ p: hit.setZ(0).addScaledVector(n, 0.06), leap: !path.length, climb: true });
          }
          return path.map((q) => ({ ...q }));
        },
        arrive: (cat) => (cat.pose = "nap"),
        above: 7,
      };
    }
    // somebody's house, somebody's kite
    {
      const t = this.place(-88, -30, { lift: 18, deep: G.depth(11.4), solids: [[0, 0, 11.6]] });
      const p = new T.Pile();
      const isle = G.meadow({ R: 11.4, deep: G.depth(11.4), h: 3.1, face: -2.4, flat: 4.6, seed: 77, land: "rose", wild: 0.17, roll: 0.8 });
      const trod = (x, z) => Math.abs(x - Math.sin(z * 0.7) * 0.5);
      const tops = G.lay(p, isle, { rings: 42, spokes: 128, path: (v) => (v.z > 1.4 ? THREE.MathUtils.smoothstep(1.05 - trod(v.x, v.z), 0, 0.4) * 0.9 : 0) });
      this.chart(t, isle, (x, y, z) => y < 8 && Math.abs(x) < 3.4 && Math.abs(z) < 3);
      T.addHouse(p, 3.1, rand);
      T.addYard(p, isle.height, rand);
      const clear = (x, z) => Math.hypot(x + 4.9, z + 4.9) > 2.9 && (z < 1.4 || trod(x, z) > 1.5) && !(Math.abs(x) < 3.2 && Math.abs(z) < 2.6);
      const garden = (kind, count, size, leaves) => F.plant(p, tops, { kind, count, size, rand, leaves, wide: isle.R, ok: (a) => clear(a.x, a.z) && Math.hypot(a.x, a.z) > 5 && a.z < 5.4 });
      // tall things stand behind and beside it, so the front is open to the water
      for (const [kind, x, z, size, leaves] of [["oak", -7.2, 1.2, 1.5], ["oak", 5.6, -4.6, 1.75], ["oak", 7.4, 1.4, 1.15, F.LEAVES.warm], ["cypress", 1.2, -6.6, 1.5], ["cypress", 3, -7.2, 1.25], ["cypress", -1, -7.4, 1.15]]) {
        F.TREES[kind](p, new THREE.Vector3(x, isle.height(x, z), z), size, rand, leaves);
        (p.planted ||= []).push({ x, z, s: size });
      }
      garden("bush", 8, () => 0.55 + rand() * 0.3);
      G.shadow(p, tops, [...p.planted, { x: 0, z: 0.6, s: 3.2 }]);
      F.sward(p, isle, { count: 150, rand, ok: clear });
      t.group.add(this.mesh(p.build(), this.stone), this.fireflies(20, isle, rand));
      t.group.add(this.drift(40, () => [1.2, 9.1, -0.7], P.driftMaterial({ color: "#fff4e6", rise: true, size: 0.62, height: 9 })));
      this.marks.house = t;
      const feel = feeler(tops.ground);
      const mat = new THREE.Vector3(-0.75, feel.y(-0.75, 3.1), 3.1);
      const other = new THREE.Vector3(0.75, feel.y(0.75, 3.1), 3.1);
      // whoever lives here comes out to say hello, and stays out after that
      this.friend = new Rig(this, "#8d8ba3");
      this.friend.out = 0;
      this.friend.door = new THREE.Vector3(0, other.y, 1.5);
      this.friend.spot = other;
      t.group.add(this.friend);
      t.shore = {
        route: (boat) => [...stroll(feel, boat, { x: -0.75, z: 5 }), { p: mat }],
        arrive: () => {
          this.sound.pluck(7, 0.12);
          this.sound.pluck(9, 0.12, { delay: 0.18 });
        },
        stay: (cat, dt) => {
          cat.face(Math.PI, dt);
          if (cat.since > 1.1 && !this.memory.friend) {
            this.remember({ friend: true });
            this.sound.meow();
          }
        },
      };
      this.kite = this.mesh(T.kiteGeometry());
      t.group.add(this.kite);
      const line = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(3.5, 3.8, 3), new THREE.Vector3()]);
      this.kiteLine = new THREE.Line(line, new THREE.LineBasicMaterial({ color: "#f4ead8", transparent: true, opacity: 0.5 }));
      this.kiteLine.frustumCulled = false;
      t.group.add(this.kiteLine);
    }
    // the lighthouse, waiting for someone to come near
    {
      const t = this.place(96, -128, { lift: 10, deep: G.depth(7.8), solids: [[0, 0, 8]] });
      const p = new T.Pile();
      const isle = G.meadow({ R: 7.8, deep: G.depth(7.8), h: 3.5, face: 2.2, flat: 2.7, seed: 13, land: "slate", wild: 0.3, roll: 1.6 });
      const tops = G.lay(p, isle, { rings: 34, spokes: 110 });
      this.chart(t, isle, (x, y, z) => y < 19 && Math.hypot(x, z) < 3.4);
      F.plant(p, tops, { kind: "bush", count: 5, size: () => 0.5 + rand() * 0.3, rand, ok: (a) => Math.hypot(a.x, a.z) > 3.4 && a.z < 2 });
      F.sward(p, isle, { count: 46, rand, ok: (x, z) => Math.hypot(x, z) > 2.6 });
      const y = T.addLighthouse(p, 3.4);
      t.group.add(this.mesh(p.build(), this.stone));
      const lamp = this.glowSprite(13);
      lamp.position.y = y;
      t.group.add(lamp);
      const beam = new THREE.Group();
      beam.position.y = y;
      const g = new THREE.CylinderGeometry(0.5, 7, 80, 20, 1, true);
      g.translate(0, -40, 0);
      const m = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { a: { value: 0 } },
        vertexShader: `varying float k; void main(){ k = -position.y/80.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform float a; varying float k; void main(){ gl_FragColor = vec4(vec3(1.,.83,.55)*a*(1.-k)*(1.-k)*.32, 1.); }`,
      });
      for (const s of [-1, 1]) {
        const b = new THREE.Mesh(g, m);
        b.rotation.z = (s * Math.PI) / 2;
        beam.add(b);
      }
      t.group.add(beam);
      this.light = { t, lamp, beam, m, on: 0, lit: false, seek: false };
      this.marks.light = t;
      const feel = feeler(tops.ground);
      t.shore = {
        // in at the door, up the stairs nobody sees, out on the gallery
        route: (boat) => {
          const a = Math.atan2(boat.z, boat.x);
          return [
            ...stroll(feel, boat, { x: 0, z: 3.4 }),
            { p: new THREE.Vector3(0, feel.y(0, 2.2), 2.1), hide: true },
            { p: new THREE.Vector3(Math.cos(a) * 1.5, y - 0.92, Math.sin(a) * 1.5), appear: true },
          ];
        },
        // from up there it turns the lamp towards the nearest letter
        tight: true,
        arrive: () => (this.light.seek = true),
        leave: () => (this.light.seek = false),
        stay: (cat, dt) => cat.face(Math.atan2(-cat.at.x, -cat.at.z), dt),
      };
    }
    // stairs to nowhere in particular
    {
      const t = this.place(62, 70, { solids: [[0, 0, 7.8]] });
      const geo = T.stairsGeometry();
      t.group.add(this.mesh(geo));
      this.marks.stairs = t;
      t.shore = {
        route: () => [...geo.steps.slice(0, -1).map((q, k) => ({ p: q.clone(), leap: !k, land: () => k % 4 === 0 && this.sound.pluck(k / 4 + 2, 0.05) })), { p: geo.seat.clone().add(new THREE.Vector3(0, 0, -0.22)), leap: true }],
        // the birds come and keep it company
        tight: true,
        arrive: () => (this.roost = this.cat.world),
        leave: () => (this.roost = null),
        stay: (cat, dt) => cat.face(0, dt),
      };
    }
    // singing stones
    {
      const t = this.place(-52, 62);
      this.stones = [];
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 1.75 + 0.5;
        const mat = P.gouache({ stone: true });
        const geo = T.stoneGeometry(6.8 - k * 0.5, 0.1 + k * 0.09);
        geo.computeBoundingBox();
        const m = this.mesh(geo, mat);
        m.position.set(Math.cos(a) * 13, 0, Math.sin(a) * 13);
        t.group.add(m);
        this.solids.push({ thing: t, dx: m.position.x, dz: m.position.z, r: 1.6 });
        this.stones.push({ t, m, mat, k, near: false, top: m.position.clone().setY(geo.boundingBox.max.y - 0.05) });
      }
      this.marks.stones = t;
      const leapTo = (st) => ({ p: st.top.clone(), leap: true, land: () => this.ring(st) });
      let on = 0;
      t.shore = {
        route: (boat) => {
          on = this.stones.reduce((b, st) => (st.top.distanceTo(boat) < this.stones[b].top.distanceTo(boat) ? st.k : b), 0);
          return [leapTo(this.stones[on])];
        },
        // it plays them, one leap at a time
        stay: (cat) => {
          if (cat.since < (cat.rest ?? 0)) return;
          cat.rest = cat.since + 0.75 + (Math.random() < 0.25 ? 1.3 : 0);
          const by = Math.random() < 0.8 ? 1 : 2;
          const up = on + by > 8 ? false : on - by < 0 ? true : Math.random() < 0.55;
          on += up ? by : -by;
          cat.queue.push(leapTo(this.stones[on]));
        },
        arrive: (cat) => {
          cat.rest = 0.6;
          cat.pose = "stand";
        },
      };
    }
    // the door
    {
      const t = this.place(6, -176);
      t.group.add(this.mesh(T.doorGeometry()));
      const v = new THREE.PlaneGeometry(6.8, 11.6);
      v.translate(0, 5.6, 0);
      t.group.add(new THREE.Mesh(v, P.elsewhereMaterial()));
      this.door = { t, side: 0 };
      this.marks.door = t;
    }

    // and everything in between: see chart.js
    this.found = {};
    for (const spec of WORLD) this.settle(spec, rand);

    // letters
    this.sealed = T.bottleGeometry();
    this.opened = T.bottleGeometry(true);
    const spots = [["hello", 5, -30], ["work", -58, -58], ["papers", 58, -96], ["writing", 38, 46], ["chess", -52, 62]];
    this.bottles = spots.map(([id, x, z]) => {
      const t = this.place(x, z);
      const m = this.mesh(this.sealed);
      m.scale.setScalar(1.25);
      const h = this.glowSprite(5.6, "#ffd9a0");
      h.position.y = 2.1;
      t.group.add(m, h);
      return { id, t, m, h, read: false, home: [x, z], armed: true };
    });
  }

  /** Remember the lie of an island. `block` marks anything tall on it that the camera should stay out of. */
  chart(thing, { height, coast, under = () => -6, R, long = 1 }, block) {
    this.terrain.push({ thing, height, coast, under, block, reach: R * long * 1.45 });
  }

  settle({ kind, id, at: [x, z], lift, mist = 0, pillars, ...spec }, rand) {
    const p = new T.Pile();
    const solids = [];
    const extra = [];
    const stacks = [];
    let mat = this.stone;
    let isle;
    let tops;
    let deep = 0;
    const grow = (what, count, size, more) => F.plant(p, tops, { kind: what, count, size, rand, wide: spec.R, ...more });
    if (kind === "needles") {
      mat = this.fluted;
      for (const [dx, dz, r, h, dome = 0, lean = 0] of pillars) {
        const root = Math.min(16, 5 + r * 1.1);
        deep = Math.max(deep, root);
        const crown = G.pillar(p, { r, h, dome, lean, seed: rand(), land: spec.land, deep: root }, [dx, 0, dz]);
        solids.push([dx, dz, r * (dome ? 1.22 : 1.5)]);
        stacks.push({ dx, dz, reach: r * 1.7, height: (a, b) => (Math.hypot(a, b) < r * 1.35 ? h + 2 : -9), coast: (a, b) => r * (dome ? 1.15 : 1.35) - Math.hypot(a, b), under: (a, b) => -5 - (root - 5) * Math.max(0, 1 - Math.pow(Math.hypot(a, b) / (r * 1.5), 2)) });
        F.plant(p, crown, { kind: "pine", count: dome ? 7 : 4, size: () => 1 + rand() * 0.8, rand, room: 0.9 });
        F.plant(p, crown, { kind: "bush", count: dome ? 14 : 5, size: () => 0.8 + rand() * 0.7, rand, room: 0.7, leaves: rand() > 0.7 ? F.LEAVES.warm : F.LEAVES.green });
      }
    } else {
      // the smallest rocks stay in the sea
      deep = kind === "skerries" ? 0 : spec.deep ?? G.depth(spec.R);
      isle = G[kind]({ ...spec, deep, rand });
      const grand = kind === "mountain";
      tops = G.lay(p, isle, grand ? { rings: 64, spokes: 176 } : kind === "meadow" ? { rings: 30, spokes: 88 } : { rings: 46, spokes: 132 });
      const { R, long = 1, turn = 0, humps } = isle;
      // one circle for a round island, a row of them for a long one
      if (humps) solids.push(...humps.map((q) => [q.x, q.z, q.r * 1.05]));
      else
        for (let k = 0, n = Math.max(1, Math.ceil((long - 1) * 3) + (long > 1 ? 1 : 0)); k < n; k++) {
          const u = n > 1 ? (k / (n - 1)) * 2 - 1 : 0;
          const d = u * R * (long - 1);
          solids.push([Math.cos(turn) * d, Math.sin(turn) * d, R * (n > 1 ? 1 - 0.12 * Math.abs(u) : 1.03)]);
        }
      if (grand) grow("fir", 190, () => 0.9 + rand() * 0.9, { room: 0.62, ok: (a) => a.y < spec.H * 0.4 + rand() * 6 });
      if (kind === "slab") {
        grow("oak", 5, () => 1.2 + rand() * 0.7, { ok: (a) => a.y < spec.h * 0.55 });
        grow("bush", 14, () => 0.6 + rand() * 0.5);
        // on the one that's asleep, the sheep can move
        for (let k = 0; k < 6 && !id; k++) {
          const q = tops[Math.floor(rand() * tops.length)];
          if (Math.hypot(q.x, q.z) < R) F.sheep(p, q, rand() * 6.28, 1.1);
        }
      }
      if (kind === "downs" && R > 6) {
        grow("cypress", 9, () => 1.7 + rand() * 0.8);
        grow("oak", 6, () => 1.3 + rand() * 0.8, { leaves: () => (rand() > 0.6 ? F.LEAVES.warm : F.LEAVES.green) });
        grow("bush", 12, () => 0.6 + rand() * 0.5);
      }
      if (kind === "plateau") {
        const dry = (a) => a.y > spec.h * 0.6 && Math.abs(Math.sin(Math.atan2(a.z, a.x) - spec.stream)) * Math.hypot(a.x, a.z) > 3;
        grow("oak", 20, () => 1.5 + rand() * 1.1, { ok: dry, room: 0.85 });
        grow("pine", 9, () => 1.5 + rand() * 0.8, { ok: dry });
        grow("bush", 26, () => 0.9 + rand() * 0.6, { ok: dry, room: 0.8 });
        const falls = G.fallsGeometry(isle, isle.den ? 3.5 : 2.3);
        extra.push(this.mesh(falls, P.fallsMaterial(falls.side)));
        if (isle.den) {
          const inside = new T.Pile();
          G.cavern(p, inside, isle);
          const wall = P.gouache();
          wall.side = THREE.FrontSide; // turn round in there, and we look in through it
          extra.push(this.mesh(inside.build(), wall));
        }
        extra.push(this.drift(34, () => [falls.foot.x + (rand() - 0.5) * 5, 0, falls.foot.z + (rand() - 0.5) * 5], P.driftMaterial({ color: "#ffffff", rise: true, size: 1.5, height: 5 })));
        this.foot = falls.foot;
      }
      if (kind === "meadow") {
        if (spec.lone) F.TREES.pine(p, new THREE.Vector3(0, isle.height(0, 0), 0), spec.lone, rand);
        else {
          const tree = spec.tree ?? "oak";
          grow(tree, spec.trees ?? 3, () => 1.2 + rand() * 0.7, { leaves: tree === "oak" ? (spec.warm ? F.LEAVES.warm : F.LEAVES.green) : undefined });
          grow("cypress", spec.tall ?? 0, () => 1.6 + rand() * 0.6);
          grow("bush", 6, () => 0.5 + rand() * 0.4);
        }
        if (spec.lone) (p.planted ||= []).push({ x: 0, z: 0, s: spec.lone });
      }
      if (p.planted) G.shadow(p, tops, p.planted);
      if (kind !== "skerries") F.sward(p, isle, { count: grand ? 60 : Math.round(R * 11), rand });
      if (kind === "meadow" || kind === "downs") extra.push(this.fireflies(Math.round(R * 1.6), isle, rand));
    }
    const t = this.place(x, z, { lift, deep, solids });
    this.terrain.push(...stacks.map((q) => ({ thing: t, ...q })));
    if (isle) this.chart(t, isle);
    t.group.add(this.mesh(p.build(), mat), ...extra);
    if (mist) t.group.add(this.veil(mist, spec.R ?? 16, rand));
    if (kind === "plateau") this.falls = t;
    else if (isle && kind !== "skerries") this.anywhere(t, isle, tops, p.planted || [], (this.wild = (this.wild ?? 0) + 1));
    if (id) this.found[id] = { t, isle, tops, spec: { ...spec, pillars }, falls: extra.find((o) => o.material?.uniforms?.uPart), solid: this.solids.find((s) => s.thing === t) };
  }

  /** Mist that hangs about an island, `n` banks of it. */
  veil(n, R, rand) {
    const pos = [];
    const corner = [];
    const card = [];
    const idx = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.28 + rand();
      const low = k % 2;
      const c = [Math.cos(a) * R * 0.5, low ? 2.5 : 9 + rand() * R * 0.45, Math.sin(a) * R * 0.5];
      const size = [R * (0.8 + rand() * 0.7), low ? 3.6 : 3 + rand() * 4, R * 0.75, rand()];
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        pos.push(...c);
        corner.push(i, j);
        card.push(...size);
      }
      idx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("corner", new THREE.Float32BufferAttribute(corner, 2));
    g.setAttribute("card", new THREE.Float32BufferAttribute(card, 4));
    g.setIndex(idx);
    const m = this.mesh(g, this.mist);
    m.frustumCulled = false;
    m.renderOrder = 3;
    return m;
  }

  fireflies(n, isle, rand) {
    this.glimmer ||= P.fireflyMaterial();
    return this.drift(n, () => {
      const a = rand() * 6.28;
      const r = Math.sqrt(rand()) * isle.R * 0.85;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      return [x, Math.max(0.8, isle.height(x, z)) + 0.7 + rand() * 1.6, z];
    }, this.glimmer);
  }

  /** One map of the whole sea, for the water: 1 at the shore, fading to 0 where it's deep. */
  chartShallows() {
    const N = 512;
    const data = new Uint8Array(N * N);
    const cell = L / N;
    const stain = (x, z, reach, coast) => {
      const n = Math.ceil((reach + 9) / cell);
      const ci = Math.round(x / cell);
      const cj = Math.round(z / cell);
      for (let j = -n; j <= n; j++)
        for (let i = -n; i <= n; i++) {
          const c = coast((ci + i) * cell - x, (cj + j) * cell - z);
          const v = c >= 0 ? 255 : 255 * Math.exp(c / 3.1);
          const at = (((cj + j) % N) + N) % N * N + ((((ci + i) % N) + N) % N);
          if (v > data[at]) data[at] = v;
        }
    };
    const known = new Set();
    for (const q of this.terrain) {
      known.add(q.thing);
      stain(q.thing.x + (q.dx ?? 0), q.thing.z + (q.dz ?? 0), q.reach, q.coast);
    }
    for (const s of this.solids) if (!known.has(s.thing)) stain(s.thing.x + s.dx, s.thing.z + s.dz, s.r, (x, z) => (s.r - Math.hypot(x, z)) * 1.6);
    const map = new THREE.DataTexture(data, N, N, THREE.RedFormat);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.minFilter = map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    P.U.uShore.value = map;
  }

  /** Anywhere the cat can get ashore, it will find a clear patch and make something of it. */
  anywhere(t, { R, long = 1 }, tops, trees, n) {
    const feel = feeler(tops.ground);
    const open = tops.filter((_, k) => k % Math.ceil(tops.length / 260) === 0).map((v) => ({ v, room: Math.min(5, ...trees.map((q) => Math.hypot(q.x - v.x, q.z - v.z) - q.s)) }));
    if (!open.length) return;
    const tail = n % 3 === 0;
    t.shore = {
      route: (boat) => {
        // somewhere a short walk from where we've come alongside
        // and still in view from behind the boat
        const out = 1 + 11 / Math.max(4, Math.hypot(boat.x, boat.z));
        const hidden = (v) => [1, 2, 3, 4, 5, 6].some((k) => {
          const u = k / 7;
          return feel.y(boat.x * out * (1 - u) + v.x * u, boat.z * out * (1 - u) + v.z * u) > 5.5 * (1 - u) + (v.y + 1) * u;
        });
        const score = ({ v, room }) => room - Math.abs(Math.hypot(v.x - boat.x, v.z - boat.z) - 8) * 0.7 - v.y * 0.3 - (hidden(v) ? 7 : 0);
        const { v } = open.reduce((a, b) => {
          b.score = score(b);
          return b.score > a.score ? b : a;
        }, { score: -1e9 });
        const path = stroll(feel, boat, v, { trees, reach: R * long * 1.4 });
        return path[0].p.y < 4.2 && path.every((q, k) => !k || Math.abs(q.p.y - path[k - 1].p.y) < 2.4) ? path : null;
      },
      arrive: (cat) => (cat.pose = tail ? null : n % 3 === 1 ? "nap" : null),
      stay: (cat, dt) => {
        // some have a nap, some admire the view, some chase their own tail
        if (tail && cat.since % 7 < 2.2) {
          cat.chasing = true;
          cat.yaw += dt * 7;
        }
        else if (cat.pose !== "nap") {
          const b = t.group.worldToLocal(this.boat.position.clone());
          cat.face(Math.atan2(cat.at.x - b.x, cat.at.z - b.z), dt);
        }
      },
    };
  }

  nudge(v) {
    this.dipV = (this.dipV ?? 0) + v;
  }

  remember(change) {
    Object.assign(this.memory, change);
  }

  /** Seal every letter again and send them back to where they started. */
  startOver() {
    for (const b of this.bottles) {
      b.read = false;
      b.armed = false;
      b.m.geometry = this.sealed;
      [b.t.x, b.t.z] = b.home;
    }
    this.remember({ read: [], finished: false, inky: false });
    if (this.began) this.ink = 1;
  }

  nearestLetter() {
    let best = null;
    let bd = 1e9;
    for (const q of this.bottles) {
      const d = Math.hypot(wrap(q.t.x - this.x), wrap(q.t.z - this.z));
      if (!q.read && d < bd) [bd, best] = [d, q];
    }
    return best;
  }

  drift(n, where, mat) {
    const pos = [];
    const seed = [];
    for (let k = 0; k < n; k++) {
      pos.push(...where());
      seed.push((k + 0.5) / n);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("seed", new THREE.Float32BufferAttribute(seed, 1));
    (this.drifts ||= []).push(mat);
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    return pts;
  }

  makeBoat() {
    this.boat = new THREE.Group();
    this.boat.rotation.order = "YXZ";
    this.boat.add(this.mesh(T.paperBoatGeometry()));
    this.boatGlow = this.glowSprite(9);
    this.boatGlow.position.y = 1;
    this.boatGlow.material.depthTest = false; // or the water cuts it off in a straight line
    this.boat.add(this.boatGlow);
    this.scene.add(this.boat);
    this.cat = new Cat(this);
  }

  makeCreatures() {
    this.whale = this.mesh(T.whaleGeometry(), P.gouache({ swim: true }));
    this.whale.rotation.order = "YXZ";
    this.whale.frustumCulled = false;
    this.whale.a = 2.2;
    this.whale.position.set(0, -9, -80);
    this.scene.add(this.whale);

    const wl = T.wingGeometry(-1);
    const wr = T.wingGeometry(1);
    this.birds = Array.from({ length: 17 }, (_, k) => {
      const g = new THREE.Group();
      const l = this.mesh(wl);
      const r = this.mesh(wr);
      g.add(l, r);
      this.scene.add(g);
      return { g, l, r, k, p: new THREE.Vector3(Math.cos(k * 2.4) * (12 + k) - 34, 15 + ((k * 23) % 9), Math.sin(k * 2.4) * (12 + k) - 66) };
    });

    this.fish = this.mesh(T.fishGeometry());
    this.fish.visible = false;
    this.fish.next = 6;
    this.scene.add(this.fish);

    this.lanternGeo = T.lanternGeometry();
  }

  // ------------------------------------------------------------- interaction

  drop(x, z, w = 1) {
    this.ripples[this.ripple].set(x, z, this.time, w);
    this.ripple = (this.ripple + 1) % P.RIPPLES;
  }

  listen() {
    const el = this.renderer.domElement;
    this.off = [];
    const add = (t, e, f, o) => {
      t.addEventListener(e, f, o);
      this.off.push(() => t.removeEventListener(e, f, o));
    };
    const at = (e) => [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2];
    // two fingers, or the wheel, draw the view in and out
    const fingers = new Map();
    const spread = () => {
      const [a, b] = [...fingers.values()];
      return Math.hypot(a[0] - b[0], a[1] - b[1]);
    };
    add(el, "wheel", (e) => {
      e.preventDefault();
      const step = e.deltaY * (e.deltaMode ? 16 : 1) * (e.ctrlKey ? 6 : 1);
      this.zoomBy(Math.exp(THREE.MathUtils.clamp(step, -120, 120) * 0.0016));
    }, { passive: false });
    add(el, "pointerdown", (e) => {
      if (e.button) return;
      el.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size > 1) {
        this.pointer = null;
        return;
      }
      const [x, y] = at(e);
      this.pointer = { x, y, t: performance.now(), sx: e.clientX, sy: e.clientY, sky: !this.away && this.overOrb(x, y), moved: false, h0: this.hour, x0: x, ashore: this.cat.ashore || this.away };
    });
    add(el, "pointermove", (e) => {
      const [x, y] = at(e);
      if (fingers.size === 2 && fingers.has(e.pointerId)) {
        const old = spread();
        fingers.set(e.pointerId, [e.clientX, e.clientY]);
        this.zoomBy(old / Math.max(20, spread()));
        return;
      }
      if (!this.pointer) {
        el.style.cursor = this.overOrb(x, y) ? "grab" : this.overBottle(x, y) ? "pointer" : "";
        return;
      }
      const p = this.pointer;
      const mx = x - p.x;
      const my = y - p.y;
      p.x = x;
      p.y = y;
      if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) p.moved = true;
      // with the cat ashore, a drag looks around
      if (p.ashore && p.moved && !p.sky) {
        el.style.cursor = "grabbing";
        const look = this.away ? this.finale.look : this.look;
        look.yaw -= mx * 1.5 * Math.min(1, this.camera.aspect);
        look.up = THREE.MathUtils.clamp(look.up - my * 9, this.away ? -14 : -2.4, 12);
      }
      // the sun crosses from right to left as the day goes on
      if (p.sky) {
        el.style.cursor = "grabbing";
        this.hourGoal = null;
        this.setHour(p.h0 - (x - p.x0) * 0.42);
      }
    });
    const up = (e) => {
      fingers.delete(e.pointerId);
      const p = this.pointer;
      this.pointer = null;
      el.style.cursor = "";
      if (p && !p.sky && !p.moved && performance.now() - p.t < 260) this.tap(p.x, p.y);
    };
    add(el, "pointerup", up);
    add(el, "pointercancel", (e) => {
      fingers.delete(e.pointerId);
      this.pointer = null;
    });
    add(window, "keydown", (e) => {
      if (e.target.closest?.("input, a, button, dialog") || e.metaKey || e.ctrlKey) return;
      if (!e.repeat) this.keys.add(e.code);
      if (e.code === "Enter") this.cat.land();
      if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
      if (e.code === "Space" && !e.repeat) this.tap(0.12, -0.45);
    });
    add(window, "keyup", (e) => this.keys.delete(e.code));
    add(window, "blur", () => {
      this.keys.clear();
      this.pointer = null;
    });
    add(window, "resize", () => this.resize());
  }

  /** Above 1 stands further back. It stays where it's put. */
  zoomBy(k) {
    if (this.paused) return;
    this.zoom = THREE.MathUtils.clamp(this.zoom * k, 0.62, 5);
  }

  overOrb(x, y) {
    for (const [d, up] of [[P.U.uSun.value, 1 - P.U.uNight.value], [P.U.uMoon.value, P.U.uNight.value]]) {
      if (up < 0.4 || d.y < -0.04) continue; // it can't be held once it has set
      tmp.copy(d).multiplyScalar(500).add(this.camera.position).project(this.camera);
      if (tmp.z < 1 && Math.hypot((tmp.x - x) * this.camera.aspect, tmp.y - y) < 0.24) return true;
    }
    return false;
  }

  overBottle(x, y) {
    if (this.paused || this.away) return false;
    pointing.setFromCamera({ x, y }, this.camera);
    return Boolean(this.bottleAt(pointing.ray));
  }

  setHour(t) {
    this.hour = ((t % 1) + 1) % 1;
  }

  /** The bottle you're pointing at, or at the kite above it. Further off, you needn't be so exact. */
  bottleAt(ray) {
    const by = (at, r) => {
      const d = at.distanceTo(this.camera.position);
      return d < 150 && ray.distanceToPoint(at) < Math.max(r, d * 0.035);
    };
    return this.bottles.find((b) => by(b.m.getWorldPosition(tmp), 2.2) || (!b.read && by(b.kite.at, 2.4)));
  }

  tap(x, y) {
    if (this.paused) return;
    const ray = new THREE.Raycaster();
    ray.setFromCamera({ x, y }, this.camera);
    const hit = (o) => ray.intersectObject(o, true).length > 0;
    const close = (o, r) => ray.ray.distanceToPoint(o.getWorldPosition(tmp)) < r && tmp.distanceTo(this.camera.position) < 110;
    if (this.cat.g.visible && hit(this.cat.g)) {
      this.cat.pet = 1;
      this.sound.meow();
      return;
    }
    if (this.away) return;
    const b = this.bottleAt(ray.ray);
    if (b) return this.open(b);
    for (const s of this.stones) if (hit(s.m)) return this.ring(s);
    if (hit(this.light.t.group.children[0])) return this.kindle();
    const w = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    if (!w || w.distanceTo(this.camera.position) > 130) return;
    this.drop(w.x, w.z, 1.7);
    const step = Math.round(9 - w.distanceTo(this.camera.position) / 10);
    this.sound.pluck(step, 0.12);
    if (P.U.uNight.value > 0.4) this.lantern(w);
  }

  lantern(at) {
    if (this.lanterns.length > 130) this.scene.remove(this.lanterns.shift().g);
    const g = new THREE.Group();
    g.position.set(at.x, 0.4, at.z);
    const h = this.glowSprite(6.5, "#ff9f45");
    h.material.opacity = 0.7;
    g.add(this.mesh(this.lanternGeo), h);
    g.scale.setScalar(0.01);
    this.scene.add(g);
    this.lanterns.push({ g, h, born: this.time, s: Math.random() * 6 });
  }

  ring(s) {
    s.mat.uniforms.uLit.value = 1;
    this.sound.pluck(s.k + 3, 0.2, { len: 4.5 });
    s.m.getWorldPosition(tmp);
    this.drop(tmp.x, tmp.z, 1.6);
  }

  kindle() {
    if (this.light.lit) return;
    this.light.lit = true;
    this.remember({ lit: true });
    this.sound.chord([0, 4, 7, 9, 12]);
  }

  open(b) {
    b.read = true;
    b.armed = false;
    b.m.geometry = this.opened;
    if (!this.memory.read.includes(b.id)) {
      this.remember({ read: [...this.memory.read, b.id] });
    }
    this.sound.chord([5, 7, 9]);
    this.on.letter?.(b.id);
  }

  /** True while the ending has hold of the boat. */
  get away() {
    return Boolean(this.finale?.busy);
  }

  end(heard) {
    if (!this.finale) this.finale = new Finale(this, heard);
  }

  pause(v) {
    const was = this.paused;
    this.paused = v;
    // the last letter closed: see finale.js
    if (was && !v && !this.memory.finished && this.bottles.every((b) => b.read)) this.end();
    this.pointer = null;
    this.keys.clear();
  }

  // -------------------------------------------------------------------- time

  resize() {
    const w = innerWidth;
    const h = innerHeight;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h);
    const W = Math.round(w * this.ratio);
    const H = Math.round(h * this.ratio);
    this.target.samples = this.ratio > 1.7 ? 2 : 4; // pixels this small need less help with their edges
    this.target.setSize(W, H);
    const mirror = this.phone ? 0.6 : 0.8;
    this.water.getRenderTarget().setSize(Math.round(W * mirror), Math.round(H * mirror));
    this.edges.setSize(W, H);
    this.soft.setSize(W, H);
    for (const m of [this.paper, this.edge, this.soften]) {
      m.uniforms.uPixel.value.set(1 / W, 1 / H);
      m.uniforms.uScale.value = Math.max(0.62, this.ratio * 0.62);
    }
    this.paper.uniforms.uTooth.value = Math.max(0.75, this.ratio * 0.85);
    this.drifts.forEach((m) => (m.uniforms.uPx.value = H));
    this.camera.aspect = w / h;
    this.fov = this.camera.fov = w < h ? 62 : 48;
    this.camera.updateProjectionMatrix();
  }

  frame() {
    const now = performance.now();
    const raw = (now - this.last) / 1000;
    this.last = now;
    // if the machine is struggling, paint on smaller paper
    if (raw < 0.5) this.slow = damp(this.slow, raw > 0.022 ? 1 : 0, 0.6, raw);
    if (this.slow > 0.75 && this.ratio > 0.7 && this.time > 4) {
      // if it had only just been put back up, leave it longer before trying that again
      this.patience = this.time - this.restored < 20 ? Math.min(240, this.patience * 2) : 15;
      this.ratio = Math.max(0.7, this.ratio * 0.84);
      this.slow = 0;
      this.changed = this.time;
      this.resize();
    }
    // a passing hiccup shouldn't leave the picture soft for good
    if (this.ratio < this.best && this.slow < 0.05 && this.time - this.changed > this.patience) {
      this.changed = this.restored = this.time;
      this.ratio = this.ratio / 0.84 > this.best * 0.97 ? this.best : this.ratio / 0.84;
      this.resize();
    }
    if (!this.phone) P.U.uFine.value = damp(P.U.uFine.value, this.ratio > Math.min(1, this.best) * 0.9 ? 1 : 0, 1.2, Math.min(raw, 0.05));
    this.update(Math.min(raw, 0.05));
    this.render();
  }

  /** Covers a whole picture with one material. */
  press(material, target) {
    this.sheet.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.paperScene, this.paperCam);
  }

  render() {
    if (P.U.uInk.value > 0) {
      this.bank.uniforms.uEye.value.set(this.camera.position.x, this.camera.position.z);
      this.press(this.bank, this.banks);
    }
    this.trail.draw();
    this.reflect();
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(this.scene, this.camera);
    if (P.U.uInk.value > 0) {
      const { uInv, uLean } = this.edge.uniforms;
      uInv.value.multiplyMatrices(this.camera.matrixWorld, this.camera.projectionMatrixInverse);
      tmp.copy(P.U.uKey.value).transformDirection(this.camera.matrixWorldInverse);
      uLean.value.set(tmp.x, tmp.y).normalize();
      this.press(this.edge, this.edges);
      this.press(this.soften, this.soft);
    }
    this.press(this.paper, null);
  }

  update(dt) {
    const time = (this.time += dt);
    this.dt = dt;
    this.weather(dt);
    P.U.uTime.value = time;
    const ink = damp(P.U.uInk.value, this.ink, 2.2, dt);
    P.U.uInk.value = Math.abs(ink - this.ink) < 0.004 ? this.ink : ink;
    const { z: painted, w: flooding } = P.U.uFlood.value;
    P.U.uMost.value = P.U.uInk.value * (flooding ? 1 - THREE.MathUtils.smoothstep(painted, 40, 460) : 1);

    if (this.hourGoal !== null) {
      const left = this.hourGoal - this.hour;
      this.hour += Math.min(left, dt * (this.hourRate ?? 0.13));
      if (left < 0.001) {
        this.setHour(this.hour);
        this.hourGoal = null;
      }
    } else if (!this.pointer?.sky && !this.paused && !this.away) this.setHour(this.hour + dt / 900);
    P.setHour(this.hour);
    const night = P.U.uNight.value;
    this.on.hour?.(((this.hour % 1) + 1) % 1);

    if (!this.paused) this.finale?.update(dt);
    this.wind.update(dt, night);
    this.sail(dt);
    this.moveWorld(dt, night);
    this.kites.update(dt);
    this.moveCreatures(dt, night);
    this.lamps(night);
    this.wonders.update(dt, night);
    this.cat.update(dt, this.going);
    this.moveCamera(dt);
    this.finale?.film(dt, goal);
    this.stars.update(night);
    if (this.sound.on) this.sound.tick(time, this.speed, night, this.score(), this.wx.rain, this.wonders.level, this.wind.level);
  }

  /** How loudly each landmark plays from here. Once visited, it never quite falls silent. */
  score() {
    const near = {};
    if (this.away) this.sound.next = this.time + 6;
    for (const [id, t] of Object.entries(this.marks)) {
      const dx = wrap(t.x - this.x);
      const dz = wrap(t.z - this.z);
      const d = Math.hypot(dx, dz);
      if (d < 26 && !this.away && !this.memory.heard.includes(id)) this.remember({ heard: [...this.memory.heard, id] });
      const level = THREE.MathUtils.smoothstep(120 - d, 0, 92);
      const pan = (dx * Math.cos(this.camYaw) - dz * Math.sin(this.camYaw)) / Math.max(d, 14);
      const usual = Math.max(level, this.memory.heard.includes(id) ? 0.14 : 0);
      near[id] = { level: this.away ? this.finale.level(id, usual) : usual, pan: pan * 0.7 };
    }
    for (const [id, t] of Object.entries(this.wonders.at)) {
      const dx = wrap(t.x - this.x);
      const dz = wrap(t.z - this.z);
      const d = Math.hypot(dx, dz);
      const pan = (dx * Math.cos(this.camYaw) - dz * Math.sin(this.camYaw)) / Math.max(d, 14);
      near[id] = { level: this.away || !this.wonders.awake(id) ? 0 : Math.max(0.1, THREE.MathUtils.smoothstep(130 - d, 0, 95)), pan: pan * 0.7 };
    }
    return near;
  }

  /** The nearest lights, for everything around them to be lit by. */
  lamps(night) {
    const all = [];
    const add = (o, dx, y, dz, w) => {
      const p = o.position ?? o;
      const x = p.x + dx;
      const z = p.z + dz;
      w *= THREE.MathUtils.smoothstep(p.y + y, -0.4, 0.6); // it may have gone down behind the horizon
      if (w > 0.01) all.push({ x, y: Math.max(0.3, p.y + y), z, w, d: Math.hypot(x - this.camera.position.x, z - this.camera.position.z) });
    };
    if (night > 0.02 && P.U.uInk.value > 0) {
      const li = this.light;
      add(this.boat, 0, 1.5, 0, 0.62);
      add(this.marks.house.group, 0, 5.3, 3.3, 1.15);
      add(li.t.group, 0, li.lamp.position.y, 0, li.on * 1.5);
      for (const b of this.bottles) if (!b.read) add(b.t.group, 0, 1.1, 0, 0.62);
      for (const l of this.lanterns) add(l.g, 0, 0.7, 0, 0.6 * Math.min(1, (this.time - l.born) / 1.5));
      all.sort((a, b) => a.d - b.d);
    }
    // when there are too many, the last one in fades as the next comes near
    const last = all[P.LAMPS]?.d ?? 1e9;
    P.U.uLamp.value.forEach((u, k) => {
      const l = all[k];
      if (l) u.set(l.x, l.y, l.z, l.w * night * THREE.MathUtils.smoothstep(last - l.d, 0, 9) * THREE.MathUtils.smoothstep(255 - l.d, 0, 40));
      else u.w = 0;
    });
  }

  /** "clear", "rain", "fog" or "aurora", for a while */
  brew(kind, seconds = 70) {
    this.wx.kind = kind;
    this.wx.until = this.time + seconds;
  }

  weather(dt) {
    const w = this.wx;
    const night = P.U.uNight.value;
    if (this.finale) this.brew("clear", 60);
    else if (this.time > w.until) {
      if (w.kind !== "clear") this.brew("clear", 70 + Math.random() * 90);
      else {
        const p = Math.random();
        this.brew(night > 0.6 && p < 0.4 ? "aurora" : p < 0.72 ? "rain" : "fog", 50 + Math.random() * 40);
      }
    }
    w.rain = damp(w.rain, w.kind === "rain" ? 1 : 0, 0.32, dt);
    w.fog = damp(w.fog, w.kind === "fog" ? 1 : 0, 0.22, dt);
    w.aurora = damp(w.aurora, w.kind === "aurora" ? 1 : 0, 0.3, dt);
    w.wet = w.rain > 0.6 ? 1 : Math.max(0, w.wet - dt / 38);
    P.U.uRain.value = w.rain;
    P.U.uFog.value = w.fog;
    P.U.uAurora.value = w.aurora * THREE.MathUtils.smoothstep(night, 0.4, 0.9);
    P.U.uBow.value = Math.min(1, w.wet * 2) * (1 - w.rain) * (1 - night) * (w.wet > 0 ? 1 : 0);
    this.rain.visible = w.rain > 0.02;
    // mist comes and goes by itself, and lies thickest at first light
    const h = ((this.hour % 1) + 1) % 1;
    P.U.uMist.value = Math.min(0.94, 0.62 + 0.2 * Math.sin(this.time * 0.037) + 0.22 * Math.exp(-(((h - 0.25) / 0.07) ** 2)) + w.fog * 0.4 + w.rain * 0.12);
    if (w.fog > 0.6 && this.light.lit && this.time > (this.nextHorn ?? 0)) {
      this.nextHorn = this.time + 13;
      this.sound.horn();
    }
  }

  sail(dt) {
    let go = 0;
    let turn = 0;
    const k = this.keys;
    if (!this.paused && !this.away) {
      if (k.has("ArrowUp") || k.has("KeyW")) go = 1;
      if (k.has("ArrowDown") || k.has("KeyS")) go = -0.35;
      if (k.has("ArrowLeft") || k.has("KeyA")) turn = 1;
      if (k.has("ArrowRight") || k.has("KeyD")) turn = -1;
      if (turn && !go) go = 0.35;
      const p = this.pointer;
      // a still hold sails on; once it has begun to, moving steers as usual
      if (p?.ashore && !p.moved && performance.now() - p.t > 350) p.ashore = false;
      if (p && !p.sky && !p.ashore && performance.now() - p.t > 170) {
        go = 1;
        turn = -THREE.MathUtils.clamp(p.x * 1.5, -1, 1);
      }
      if (go && !this.moved) {
        this.moved = true;
        this.on.sail?.();
      }
    }
    const dock = go ? null : this.cat.landing;
    // running before the wind she's a little quicker
    const w = this.wind;
    const with_ = -Math.sin(this.heading) * Math.cos(w.turn) - Math.cos(this.heading) * Math.sin(w.turn);
    this.speed = damp(this.speed, go * 11 * (1 + 0.16 * with_ * Math.min(1, w.level)), go ? 0.9 : dock ? 2.6 : 0.55, dt);
    this.turn = damp(this.turn || 0, turn * 0.85, 2.4, dt);
    this.heading += this.turn * dt;
    this.x -= Math.sin(this.heading) * this.speed * dt;
    this.z -= Math.cos(this.heading) * this.speed * dt;
    if (dock) {
      // draw in alongside
      const { gap, x, z } = this.cat.gapTo(dock.s);
      this.drawn = damp(this.drawn ?? 0, THREE.MathUtils.clamp((gap - 3) * 2.2, 0, 5.5), 4, dt);
      this.x += x * this.drawn * dt;
      this.z += z * this.drawn * dt;
    } else this.drawn = 0;

    const alt = this.finale?.alt ?? 0;
    // when the islands come down again, the sea carries us out from under them first
    const landing = !this.afloat && this.floating > 0.01;
    this.swept = damp(this.swept ?? 0, landing ? 19 : 0, 2.4, dt);
    if (alt < 0.5)
      for (const s of this.solids) {
        if (!landing && s.thing.lift * this.floating > s.thing.deep + 2.5) continue; // room to go under it
        let dx = wrap(this.x - s.thing.x - s.dx);
        let dz = wrap(this.z - s.thing.z - s.dz);
        if (Math.hypot(dx, dz) < 0.5) {
          dx = -Math.sin(this.heading);
          dz = -Math.cos(this.heading);
        }
        const d = Math.hypot(dx, dz);
        const r = s.r + 1.7;
        const way = d < r + 3 && s.gate?.(dx, dz);
        if (way) {
          if (way[0] !== dx || way[1] !== dz) this.speed *= 1 - dt * 0.8;
          this.x += way[0] - dx;
          this.z += way[1] - dz;
          continue;
        }
        if (d < r) {
          const push = Math.min(r - d, (landing ? this.swept : 20) * dt);
          this.x += (dx / d) * push;
          this.z += (dz / d) * push;
          this.speed *= 1 - dt * 1.5;
        }
      }

    this.wake = (this.wake || 0) + Math.abs(this.speed) * dt;
    if (this.wake > 1.9 && alt < 0.5) {
      this.wake = 0;
      this.drop(this.x + Math.sin(this.heading) * 1.6, this.z + Math.cos(this.heading) * 1.6, 0.6);
    }

    const t = this.time;
    const b = this.boat;
    // and across it, she leans
    const across = Math.cos(this.heading) * Math.cos(w.turn) - Math.sin(this.heading) * Math.sin(w.turn);
    this.lean = damp(this.lean ?? 0, -across * Math.min(1.2, w.level) * 0.085 * (1 - P.U.uStill.value), 2, dt);
    // a cat landing in a paper boat is felt
    this.dipV = (this.dipV ?? 0) + (-(this.dip ?? 0) * 60 - (this.dipV ?? 0) * 4.5) * dt;
    this.dip = (this.dip ?? 0) + this.dipV * dt;
    b.position.set(this.x, 0.02 + Math.sin(t * 1.5) * 0.07 * (1 - P.U.uStill.value * 0.7) + this.dip + alt, this.z);
    b.rotation.set(-this.dip * 0.5 + Math.sin(t * 1.1) * 0.025 + this.speed * 0.006 + (this.finale?.pitch ?? 0), this.heading, Math.sin(t * 1.3) * 0.045 + this.turn * 0.17 + this.lean + (this.finale?.bank ?? 0));

    for (const q of this.bottles) {
      const d = Math.hypot(wrap(q.t.x - this.x), wrap(q.t.z - this.z));
      if (d > 14) q.armed = true;
      if (q.read || !q.armed || this.paused || this.away || this.cat.state !== "aboard") continue;
      // it comes to meet you
      if (go > 0 && d < 24) {
        const pull = (3.4 * (1 - d / 24) + 0.8) * dt / Math.max(d, 1);
        q.t.x += wrap(this.x - q.t.x) * pull;
        q.t.z += wrap(this.z - q.t.z) * pull;
      }
      if (d < 5) this.open(q);
    }
    this.going = go !== 0;
    this.boatGlow.material.opacity = P.U.uNight.value * (0.42 - 0.14 * P.U.uMost.value);
  }

  moveWorld(dt, night) {
    const t = this.time;
    this.sky.position.set(this.x, 0, this.z);
    this.water.position.set(this.x, 0, this.z);

    this.floating = damp(this.floating || 0, this.afloat, 0.38, dt);
    P.U.uAloft.value = this.floating;
    // Far islands go down behind the horizon, whole and solid, as ships do. From high up there's
    // no horizon to go behind, and they fade instead (see `rim` in paint.js).
    const low = 1 - THREE.MathUtils.smoothstep(this.camera.position.y, 40, 90);
    for (const o of this.things) {
      const x = this.x + wrap(o.x - this.x);
      const z = this.z + wrap(o.z - this.z);
      o.tall ??= new THREE.Box3().setFromObject(o.group).max.y - o.group.position.y + 2;
      const down = Math.max(0, Math.hypot(x - this.x, z - this.z) - 172) / 92;
      const up = o.lift * this.floating - down * down * (o.tall + o.lift * this.floating) * low;
      o.group.position.set(x, up + Math.sin(t * 0.35 + o.phase) * 0.9 * this.floating, z);
    }

    const day = 1 - 0.8 * P.U.uMost.value * (1 - night); // on white paper a glow is only a smudge
    for (const b of this.bottles) {
      const ph = b.t.phase;
      if (b.read) {
        // an opened bottle bobs out of the boat's way
        const dx = wrap(b.t.x - this.x) || 0.01;
        const dz = wrap(b.t.z - this.z);
        const d = Math.hypot(dx, dz);
        // leave sideways, so it never sits between us and the cat
        const side = Math.sign(dx * Math.cos(this.heading) - dz * Math.sin(this.heading)) || 1;
        const push = Math.max(0, 7 - d) * dt * 1.6;
        b.t.x += Math.cos(this.heading) * side * push;
        b.t.z -= Math.sin(this.heading) * side * push;
      }
      b.m.position.y = 0.35 + Math.sin(t * 1.4 + ph) * 0.16;
      b.m.rotation.set(0.35 + Math.sin(t * 1.1 + ph) * 0.12, t * 0.12 + ph, 0.3 + Math.sin(t * 0.9 + ph) * 0.14);
      b.h.material.opacity = b.read ? 0 : (0.18 * day + night * 0.42 + Math.sin(t * 2) * 0.06 * day) * this.seen(b.m);
      if (Math.random() < dt * 0.35) this.drop(b.t.group.position.x, b.t.group.position.z, 0.5);
    }

    for (const s of this.stones) {
      s.m.getWorldPosition(tmp);
      const d = Math.hypot(tmp.x - this.x, tmp.z - this.z);
      if (d < 5.5 && !s.near) this.ring(s);
      s.near = d < 5.5;
      s.mat.uniforms.uLit.value *= Math.exp(-dt * 1.3);
    }

    // where the falls come down
    if (this.foot && this.floating < 0.2 && Math.random() < dt * 5) {
      const f = this.falls.group.position;
      this.drop(f.x + this.foot.x + (Math.random() - 0.5) * 3, f.z + this.foot.z + (Math.random() - 0.5) * 3, 0.7);
    }

    // the swing hangs still while the cat lines up its jump, then builds slowly
    const riding = this.cat.g.parent === this.swing;
    const waiting = this.cat.state === "going" && this.cat.thing === this.marks.tree && !riding;
    this.push = damp(this.push ?? 0.16, waiting ? 0.004 : riding ? 0.4 : 0.16, waiting ? 1.6 : 0.3, dt);
    this.swing.rotation.x = Math.sin(t * 1.15) * this.push;

    const f = this.friend;
    const walk = this.memory.friend && f.out < 1;
    if (walk) f.out = Math.min(1, f.out + dt * 0.62);
    else if (!this.memory.friend) f.out = 0;
    f.visible = f.out > 0;
    f.position.lerpVectors(f.door, f.spot, f.out);
    f.scale.setScalar(1.4 * Math.min(1, 0.4 + f.out * 3));
    f.rotation.y = Math.PI;
    f.sit = damp(f.sit ?? 1, walk ? 0 : 1, 4, dt);
    f.phase += walk ? dt * 1.1 : 0;
    f.pose({ sit: f.sit, move: walk ? 1 : 0, phase: f.phase, time: t + 1.7 });
    f.head.rotation.y = Math.sin(t * 0.5 + 1) * 0.5;

    const li = this.light;
    if (Math.hypot(wrap(li.t.x - this.x), wrap(li.t.z - this.z)) < 30) this.kindle();
    li.on = damp(li.on, li.lit ? 1 : 0, 0.7, dt);
    const letter = li.seek && this.nearestLetter();
    li.turn = (li.turn ?? 0) + dt * 0.42;
    if (letter) {
      const goal = Math.atan2(-wrap(letter.t.z - li.t.z), wrap(letter.t.x - li.t.x));
      li.turn += Math.atan2(Math.sin(goal - li.turn), Math.cos(goal - li.turn)) * (1 - Math.exp(-2 * dt)) - dt * 0.42;
    }
    li.beam.rotation.y = li.turn;
    li.one = damp(li.one ?? 0, letter ? 1 : 0, 2, dt);
    li.beam.children[0].scale.setScalar(Math.max(0.001, 1 - li.one));
    li.beam.rotation.z = -0.16 * li.one;
    const far = this.seen(li.t.group);
    li.m.uniforms.a.value = li.on * (0.18 * (1 - P.U.uMost.value) + night * 0.95) * (1 - 0.55 * this.cat.gaze * li.one) * far;
    li.lamp.material.opacity = li.on * (0.45 * (1 - 0.7 * P.U.uMost.value * (1 - night)) + night * 0.4) * far;

    // through the door
    const D = this.door;
    const dz = wrap(this.z - D.t.z);
    const dx = wrap(this.x - D.t.x);
    const side = Math.sign(dz);
    if (!this.away && D.side && side !== D.side && Math.abs(dx) < 3.5 && Math.abs(dz) < 6) {
      this.afloat = this.afloat ? 0 : 1;
      this.hourGoal = this.hour + 0.5;
      this.sound.chord([-5, 0, 2, 4, 7, 9, 12], 0.12, 0.2);
    }
    D.side = side;

    this.lanterns = this.lanterns.filter((l) => {
      const a = t - l.born;
      const s = Math.min(1, a * 1.4);
      l.g.scale.setScalar(s * (a > 70 ? Math.max(0.01, 1 - (a - 70) / 6) : 1));
      l.g.position.y += dt * Math.min(1.5, a * 0.35);
      l.g.position.x += dt * (0.35 + Math.sin(t * 0.5 + l.s) * 0.35);
      l.g.rotation.z = Math.sin(t + l.s) * 0.09;
      l.h.material.opacity = 0.2 + night * 0.5 + Math.sin(t * 7 + l.s) * 0.04;
      if (a > 76) this.scene.remove(l.g);
      return a <= 76;
    });
  }

  moveCreatures(dt, night) {
    const t = this.time;
    const fx = -Math.sin(this.heading);
    const fz = -Math.cos(this.heading);

    // the whale keeps to the water, until the ending
    const w = this.whale;
    this.pod ||= new THREE.Vector3(0, 0, -62);
    this.pod.x = damp(this.pod.x, this.x + fx * 62, 0.16, dt);
    this.pod.z = damp(this.pod.z, this.z + fz * 62, 0.16, dt);
    w.a += dt * 0.085;
    if (!this.finale?.carry(w)) {
      w.rise = this.finale ? damp(w.rise ?? -5, -20, 0.42, dt) : damp(w.rise ?? -5, -4.6 + Math.sin(t * 0.33) * 4.4, 0.3, dt);
      const old = w.position.clone();
      w.position.set(this.pod.x + Math.cos(w.a) * 46, w.rise, this.pod.z + Math.sin(w.a) * 30);
      const v = w.position.clone().sub(old);
      w.rotation.set(THREE.MathUtils.clamp((v.y / Math.max(dt, 0.001)) * 0.11, -0.5, 0.5), Math.atan2(Math.sin(w.a) * 46, -Math.cos(w.a) * 30), -0.12);
      if (Math.abs(w.rise + 0.5) < 2.4 && Math.random() < dt * 2) this.drop(w.position.x, w.position.z, 1.8);
    }
    if (t > (this.song ?? 14) && !this.away) {
      this.song = t + 22 + Math.random() * 20;
      this.sound.whale();
    }

    this.birds.forEach((b) => {
      const a = t * 0.17 + b.k * 0.09;
      const c = 26 + 9 * Math.sin(t * 0.11) + ((b.k * 37) % 11) - 5;
      const o = this.roost;
      if (o) {
        const q = t * 0.7 + b.k * 0.62;
        goal.set(o.x + Math.cos(q) * (5 + (b.k % 4) * 1.6) * (o.wide ?? 1), o.y + 2.5 + Math.sin(q * 1.7 + b.k) * 2.4, o.z + Math.sin(q) * (5 + (b.k % 4) * 1.6) * (o.wide ?? 1));
      }
      const gx = o ? goal.x : this.pod.x + Math.cos(a) * c + Math.sin(b.k * 2.4 + t * 0.6) * 4;
      const gz = o ? goal.z : this.pod.z + Math.sin(a) * c + Math.cos(b.k * 1.7 + t * 0.5) * 4;
      const gy = o ? goal.y : 15 + Math.sin(a * 2.3) * 6 + ((b.k * 23) % 9) * 0.8;
      const vx = gx - b.p.x;
      const vz = gz - b.p.z;
      b.p.set(damp(b.p.x, gx, 0.9, dt), damp(b.p.y, gy, 0.9, dt), damp(b.p.z, gz, 0.9, dt));
      b.g.position.copy(b.p);
      b.g.rotation.y = Math.atan2(-vx, -vz);
      const f = Math.sin(t * (6 + (b.k % 3)) + b.k) * 0.55 * (0.55 + 0.45 * Math.sin(t * 0.6 + b.k * 0.4)) + 0.12;
      b.l.rotation.z = -f;
      b.r.rotation.z = f;
    });

    const f = this.fish;
    if (t > f.next && !f.visible) {
      const a = Math.random() * 1.6 - 0.8;
      const d = 9 + Math.random() * 9;
      f.a = this.heading + a;
      f.from = new THREE.Vector3(this.x - Math.sin(f.a) * d, 0, this.z - Math.cos(f.a) * d);
      f.a += Math.PI / 2;
      f.k = 0;
      f.visible = true;
      this.drop(f.from.x, f.from.z, 1.1);
    }
    if (f.visible) {
      f.k += dt * 1.05;
      const q = f.k * 4.6;
      f.position.set(f.from.x - Math.sin(f.a) * q, Math.sin(f.k * Math.PI) * 2.2 - 0.1, f.from.z - Math.cos(f.a) * q);
      f.rotation.set(Math.cos(f.k * Math.PI) * 0.95, f.a, 0, "YXZ");
      if (f.k >= 1) {
        f.visible = false;
        f.next = t + 5 + Math.random() * 11;
        this.drop(f.position.x, f.position.z, 1.3);
        this.sound.pluck(10 + Math.floor(Math.random() * 4), 0.05, { len: 1 });
      }
    }
  }

  moveCamera(dt) {
    // while the cat is ashore the view stays ours: it only turns as far as it
    // must to keep the cat in the picture, and a drag looks around
    const cat = this.cat;
    const g = cat.gaze * cat.gaze * (3 - 2 * cat.gaze);
    const w = cat.world;
    const look = this.look;
    const near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    let want = this.heading;
    if (cat.ashore && Math.hypot(this.x - w.x, this.z - w.z) < 2.6) want = this.camYaw; // still in the boat
    else if (cat.ashore) {
      const off = near(this.camYaw - Math.atan2(this.x - w.x, this.z - w.z));
      const room = Math.min(0.42, this.camera.aspect * 0.35);
      want = this.camYaw - off + THREE.MathUtils.clamp(off, -room, room);
      // never so far round that we would be standing inside the island, unless we're up above it all
      const free = 1.4 + 1.9 * THREE.MathUtils.smoothstep(this.follow ?? 0, 0.5, 0.95) * THREE.MathUtils.smoothstep(w.y, 34, 48);
      look.yaw = THREE.MathUtils.clamp(look.yaw, -free - off, free - off);
    } else {
      look.yaw = damp(look.yaw, 0, 1.6, dt);
      look.up = damp(look.up, 0, 1.6, dt);
    }
    // on a long climb we go with it, keeping to the open side of the hill
    const climbing = cat.gliding ? cat.gliding < 0.96 : Boolean(cat.ashore && cat.thing?.shore.follow && Math.hypot(this.x - w.x, this.z - w.z) > 4);
    this.follow = damp(this.follow ?? 0, climbing && !this.away ? 1 : 0, climbing ? 0.75 : 1.3, dt);
    const f = THREE.MathUtils.smoothstep(this.follow, 0.02, 0.98);
    if (climbing && !cat.gliding) {
      const { x, z } = cat.at;
      want = Math.hypot(x, z) > 5 && cat.state === "going" ? Math.atan2(x, z) : this.camYaw;
      want = this.camYaw + near(want - this.camYaw);
    }
    this.camYaw += (want - this.camYaw) * (1 - Math.exp(-(cat.ashore ? (climbing ? 0.5 : 0.9) : 1.5) * dt));
    this.turned = damp(this.turned ?? 0, look.yaw, 9, dt);
    this.high = damp(this.high ?? 0, g > 0.01 ? (Math.max(0, w.y - 2) * 0.6 + (cat.thing?.shore.above ?? 0) * 0.6) * g : 0, 1.3, dt);
    this.raised = damp(this.raised ?? 0, look.up, 9, dt);
    if (this.keys.has("Minus")) this.zoomBy(Math.exp(dt * 1.2));
    if (this.keys.has("Equal")) this.zoomBy(Math.exp(-dt * 1.2));
    this.zoomed = damp(this.zoomed, this.zoom, 5, dt);
    // stand back a little, unasked, to take in somewhere new
    let z = this.zoomed * (1 + 0.3 * g * THREE.MathUtils.smoothstep(2.2, this.zoomed, 3));
    // and look up, when there's something tall to look at
    this.awed = damp(this.awed ?? 0, cat.ashore || this.away ? 0 : this.wonders.awe, 0.7, dt);
    z *= 1 + this.awed * 0.42 * THREE.MathUtils.smoothstep(2.4, this.zoomed, 3.2);
    z = THREE.MathUtils.lerp(z, Math.min(z, 0.9), this.wonders.indoors);
    // from a long way back, come in under the eaves before we get to them
    this.covered = damp(this.covered ?? 0, this.away ? 0 : this.overhead(), 1.1, dt);
    z = THREE.MathUtils.lerp(z, Math.min(z, 1.9), this.covered);
    const sx = Math.sin(this.camYaw + this.turned);
    const cx = Math.cos(this.camYaw + this.turned);
    const sway = this.calm ? 0 : Math.sin(this.time * 0.35) * 0.22;
    const lift = this.floating * 0.4;
    const rise = (z < 1 ? 4.1 - (1 - z) * 3.4 : 4.1 + (z - 1) * 4.7) + this.high * (1 - f) + this.raised;
    let back = (12.2 + this.speed * 0.13) * z;
    // what we're standing back from: the boat, or a cat a long way up
    this.eye ||= w.clone();
    this.eye.set(damp(this.eye.x, w.x, 5, dt), damp(this.eye.y, w.y, 5, dt), damp(this.eye.z, w.z, 5, dt));
    const px = THREE.MathUtils.lerp(this.x, this.eye.x, f);
    const pz = THREE.MathUtils.lerp(this.z, this.eye.z, f);
    const py = Math.max(0, this.eye.y - 1.4) * f;
    // come in closer rather than stand inside a hill, or behind one
    const way = this.wonders.behind(this.x + sx * back, this.z + cx * back) ? 1 : this.sight(sx * back, rise, cx * back, px, py, pz);
    this.pull = damp(this.pull ?? 1, way, way < (this.pull ?? 1) ? 5.5 : 1.8, dt); // quickly in, and gently out again
    back *= this.pull;
    const tall = this.wonders.ceiling(this.room(px + sx * back, py + 2.2 + (rise - 2.2) * this.pull, pz + cx * back, 6 + 90 * Math.max(f, g)));
    this.stand = damp(this.stand ?? tall, tall, 6, dt);
    this.camera.position.set(px + sx * back + cx * sway, this.stand + sway * 0.5 - lift, pz + cx * back - sx * sway);
    P.U.uInside.value = this.wonders.indoors > 0.35 ? Math.hypot(this.camera.position.x - this.x, this.camera.position.z - this.z) : 0;
    // drawn back, the air stays as clear around the boat as it was close to
    P.U.uBack.value = this.finale ? 0 : Math.max(0, back - 14) * 0.85;
    goal.set(px - sx * 14, py + 3.9 + this.floating * 1.9 + this.awed * 2.2, pz - cx * 14);
    // look further towards the cat the higher it has climbed, and while looking around
    goal.lerp(this.eye, g * (0.5 + 0.35 * Math.min(1, Math.abs(this.turned) + Math.abs(this.raised) * 0.12 + Math.max(0, this.eye.y - 4) * 0.09)));
    this.camera.lookAt(goal);
    this.camera.updateMatrixWorld();
  }

  /** The height of the land at a point in the sea. */
  terrainAt(x, z) {
    let top = -9;
    for (const q of this.terrain) {
      const dx = wrap(x - q.thing.x - (q.dx ?? 0));
      const dz = wrap(z - q.thing.z - (q.dz ?? 0));
      if (Math.abs(dx) < q.reach && Math.abs(dz) < q.reach) top = Math.max(top, q.height(dx, dz) + q.thing.group.position.y);
    }
    return top;
  }

  /**
   * How high the camera can be at a point, if it would like to be at `y`: above the land, or under it once it's in
   * the air. It goes over a hill, but no more than `climb` up a cliff: `sight` brings it in from those.
   */
  room(x, y, z, climb = 6) {
    for (const q of this.terrain) {
      const dx = wrap(x - q.thing.x - (q.dx ?? 0));
      const dz = wrap(z - q.thing.z - (q.dz ?? 0));
      if (Math.abs(dx) > q.reach || Math.abs(dz) > q.reach) continue;
      const at = q.thing.group.position.y;
      const top = q.height(dx, dz) + at + 1.6;
      if (y >= top) continue;
      const low = q.under(dx, dz) + at - 1.4;
      if (low < 1.4) y = top - y < climb ? top : y;
      else if (q.coast(dx, dz) > -1) y = Math.min(y, low);
    }
    return y;
  }

  /** Whether there's an island in the air above the boat, or about to be: from 0 to 1. */
  overhead() {
    let near = -99;
    for (const q of this.terrain) {
      if (q.thing.group.position.y < q.thing.deep + 3) continue;
      near = Math.max(near, q.coast(wrap(this.x - q.thing.x - (q.dx ?? 0)), wrap(this.z - q.thing.z - (q.dz ?? 0))));
    }
    return THREE.MathUtils.smoothstep(near, -44, -12);
  }

  /** How much of the way back from the boat to the camera is clear, from 0.3 to 1. */
  sight(bx, by, bz, px = this.x, py = 0, pz = this.z) {
    const back = Math.hypot(bx, bz);
    const near_ = this.terrain.filter((q) => Math.hypot(wrap(px - q.thing.x - (q.dx ?? 0)), wrap(pz - q.thing.z - (q.dz ?? 0))) < q.reach * 1.5 + back);
    for (let k = 3; k <= 16; k++) {
      const u = k / 16;
      const y = py + 2.2 + (by - 2.2) * u;
      for (const q of near_) {
        const x = wrap(px + bx * u - q.thing.x - (q.dx ?? 0));
        const z = wrap(pz + bz * u - q.thing.z - (q.dz ?? 0));
        const h = y - q.thing.group.position.y;
        if (Math.hypot(x, z) > q.reach * 1.5 || h < q.under(x, z) - 0.7) continue; // or it's over our heads
        if (q.height(x, z) > h - 0.7 || q.block?.(x, h, z)) return Math.max(0.3, u - 0.09);
      }
    }
    return 1;
  }

  /** Lights have no shape to dissolve, so they go out before the rim of the world. */
  seen(o) {
    return 1 - THREE.MathUtils.smoothstep(o.getWorldPosition(tmp).distanceTo(this.camera.position), 200, 258);
  }

  dispose() {
    this.gone = true;
    this.renderer.setAnimationLoop(null);
    this.off.forEach((f) => f());
    this.sound.dispose();
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose?.();
    });
    for (const t of [this.target, this.edges, this.soft, this.banks]) t.dispose();
    this.trail.dispose();
    this.water.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
