import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import * as P from "./paint";
import * as T from "./things";
import { Sound } from "./sound";

// The sea is a torus: sail far enough in any direction and you come home.
const L = 560;
const wrap = (d) => d - L * Math.round(d / L);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const tmp = new THREE.Vector3();

export class Sea {
  constructor(el, on = {}) {
    this.el = el;
    this.on = on;
    this.sound = new Sound();
    this.time = 0;
    this.hour = 0.685;
    this.hourGoal = null;
    this.x = 0;
    this.z = 0;
    this.heading = 0;
    this.camYaw = 0;
    this.speed = 0;
    this.afloat = 0;
    this.keys = new Set();
    this.pointer = null;
    this.paused = false;
    this.things = [];
    this.solids = [];
    this.lanterns = [];
    this.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.renderer = new THREE.WebGLRenderer({ powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.ratio = this.best = Math.min(devicePixelRatio || 1, 1.5);
    this.retries = 2;
    el.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.3, 1400);
    this.target = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType });
    this.target.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.paper = P.paperMaterial();
    this.paper.uniforms.tDepth.value = this.target.depthTexture;
    this.paper.uniforms.tScene.value = this.target.texture;
    this.paperScene = new THREE.Scene();
    this.paperScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.paper));
    this.paperCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.solid = P.gouache();
    this.stone = P.gouache({ stone: true });
    this.halo = P.haloTexture();

    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 24), P.skyMaterial());
    this.sky.frustumCulled = false;
    this.sky.renderOrder = 1; // last of the solid things, so hidden sky is never painted
    this.scene.add(this.sky);

    this.ripples = Array.from({ length: P.RIPPLES }, () => new THREE.Vector4(0, 0, -99, 0));
    this.ripple = 0;
    this.water = new Reflector(new THREE.PlaneGeometry(1500, 1500), { shader: P.waterShader, textureWidth: 1024, textureHeight: 640, multisample: 2 });
    Object.assign(this.water.material.uniforms, P.U, { uRipples: { value: this.ripples } });
    this.water.rotation.x = -Math.PI / 2;
    this.scene.add(this.water);

    this.makeLand();
    this.makeBoat();
    this.makeCreatures();
    this.listen();
    this.resize();
    P.setHour(this.hour);
    this.last = performance.now();
    this.slow = 0;
    this.renderer.setAnimationLoop(() => this.frame());
  }

  mesh(geo, mat = this.solid) {
    return new THREE.Mesh(geo, mat);
  }

  glowSprite(size, color = "#ffc36b") {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.halo, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    s.scale.setScalar(size);
    return s;
  }

  /** Put something in the world. `lift` things rise into the air when the world turns over. */
  place(x, z, { lift = 0, solids = [], ...rest } = {}) {
    const group = new THREE.Group();
    this.scene.add(group);
    const thing = { x, z, group, lift, phase: Math.abs(x * 0.7 + z) % 6.28, ...rest };
    this.things.push(thing);
    for (const [dx, dz, r] of solids) this.solids.push({ thing, dx, dz, r });
    return thing;
  }

  makeLand() {
    const rand = T.rng(20);

    // the old tree and its swing
    {
      const t = this.place(26, -62, { lift: 24, solids: [[0, 0, 15.5]] });
      const p = new T.Pile();
      const tops = T.addRock(p, { r: 15, h: 4.2, depth: 13, seed: 0.41, dome: 4 });
      for (let k = 0; k < 170; k++) T.addReeds(p, tops[Math.floor(rand() * tops.length)], rand);
      const hang = T.addGreatTree(p, 3.8, rand);
      t.group.add(this.mesh(p.build(), this.stone));
      this.swing = this.mesh(T.swingGeometry(5.4));
      this.swing.position.copy(hang);
      t.group.add(this.swing);
      t.group.add(this.drift(150, () => [(rand() - 0.5) * 18, 19 + rand() * 3, (rand() - 0.5) * 18], P.driftMaterial({ color: "#f7b3a0", size: 0.42, height: 19 })));
    }
    // the arch
    {
      const t = this.place(-34, -92, { lift: 13, solids: [[-15, 0, 5.4], [15, 0, 5.4]] });
      t.group.rotation.y = 0.2;
      const p = new T.Pile();
      p.add(T.archGeometry(1.7), new THREE.Matrix4(), (col, v, n) => col.set(n.y > 0.55 && v.y > 8 ? "#7fa588" : "#dcc6b6"));
      for (const [x, y] of [[-3, 25.4], [1.5, 26], [5, 25]]) T.addTree(p, new THREE.Vector3(x, y, 0), 1.3, rand, rand() > 0.6);
      t.group.add(this.mesh(p.build(), this.stone));
    }
    // somebody's house, somebody's kite
    {
      const t = this.place(-88, -30, { lift: 18, solids: [[0, 0, 11.5]] });
      const p = new T.Pile();
      const tops = T.addRock(p, { r: 11, h: 3.4, depth: 10, seed: 0.77, dome: 5 });
      T.addHouse(p, 3.1);
      for (let k = 0; k < 5; k++) {
        const a = tops[Math.floor(rand() * tops.length)];
        if (Math.hypot(a.x, a.z) > 4.5) T.addTree(p, a, 1 + rand() * 0.6, rand, k === 0);
      }
      for (let k = 0; k < 90; k++) T.addReeds(p, tops[Math.floor(rand() * tops.length)], rand);
      t.group.add(this.mesh(p.build(), this.stone));
      t.group.add(this.drift(16, () => [1.3, 8.7, -0.6], P.driftMaterial({ color: "#fff4e6", rise: true, size: 0.9, height: 8 })));
      this.kite = this.mesh(T.kiteGeometry());
      t.group.add(this.kite);
      const line = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(3.5, 3.8, 3), new THREE.Vector3()]);
      this.kiteLine = new THREE.Line(line, new THREE.LineBasicMaterial({ color: "#f4ead8", transparent: true, opacity: 0.5 }));
      this.kiteLine.frustumCulled = false;
      t.group.add(this.kiteLine);
    }
    // the lighthouse, waiting for someone to come near
    {
      const t = this.place(96, -128, { lift: 10, solids: [[0, 0, 7.6]] });
      const p = new T.Pile();
      T.addRock(p, { r: 7, h: 4, depth: 9, seed: 0.13, dome: 3 });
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
      this.light = { t, lamp, beam, m, on: 0, lit: false };
    }
    // stairs to nowhere in particular
    {
      const t = this.place(62, 70, { solids: [[0, 0, 7.8]] });
      t.group.add(this.mesh(T.stairsGeometry()));
    }
    // singing stones
    {
      const t = this.place(-52, 62);
      this.stones = [];
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 1.75 + 0.5;
        const mat = P.gouache({ stone: true });
        const m = this.mesh(T.stoneGeometry(6.8 - k * 0.5, 0.1 + k * 0.09), mat);
        m.position.set(Math.cos(a) * 13, 0, Math.sin(a) * 13);
        t.group.add(m);
        this.solids.push({ thing: t, dx: m.position.x, dz: m.position.z, r: 1.6 });
        this.stones.push({ t, m, mat, k, near: false });
      }
    }
    // the door
    {
      const t = this.place(6, -176);
      t.group.add(this.mesh(T.doorGeometry()));
      const v = new THREE.PlaneGeometry(6.8, 11.6);
      v.translate(0, 5.6, 0);
      t.group.add(new THREE.Mesh(v, P.elsewhereMaterial()));
      this.door = { t, side: 0 };
    }

    // and everything in between
    const taken = this.things.map((t) => [t.x, t.z, 34]);
    taken.push([0, 0, 40], [0, -40, 26], [2, -120, 34]);
    let made = 0;
    for (let tries = 0; tries < 900 && made < 30; tries++) {
      const x = (rand() - 0.5) * L;
      const z = (rand() - 0.5) * L;
      const tall = rand() > 0.38;
      const R = tall ? 24 : 17;
      if (taken.some(([a, b, r]) => Math.hypot(wrap(a - x), wrap(b - z)) < r + R)) continue;
      taken.push([x, z, R]);
      made++;
      const p = new T.Pile();
      const solids = [];
      const n = tall ? 1 + Math.floor(rand() * 4) : 1;
      for (let k = 0; k < n; k++) {
        const a = rand() * 6.28;
        const d = k ? 7 + rand() * 8 : 0;
        const r = tall ? (k ? 3 + rand() * 4 : 6 + rand() * 5) : 6 + rand() * 8;
        const h = tall ? (k ? 7 + rand() * 20 : 24 + rand() * 32) : 1.8 + rand() * 2.6;
        const at = [Math.cos(a) * d, 0, Math.sin(a) * d];
        const tops = T.addRock(p, { r, h, depth: tall ? 9 + r : r * 0.8, seed: rand(), dome: tall ? 7 + rand() * 5 : 4, crag: tall ? 1 : 0 }, at);
        solids.push([at[0], at[2], r * 1.12]);
        if (!tops.length) continue;
        const trees = tall ? 6 + Math.floor(rand() * 6) : 1 + Math.floor(rand() * 5);
        for (let q = 0; q < trees; q++) T.addTree(p, tops[Math.floor(rand() * tops.length)], tall ? 1.1 + rand() : 0.9 + rand() * 1.3, rand, rand() > 0.82);
        if (!tall) for (let q = 0; q < 60; q++) T.addReeds(p, tops[Math.floor(rand() * tops.length)], rand);
      }
      const t = this.place(x, z, { lift: 9 + rand() * 34, solids });
      t.group.add(this.mesh(p.build(), this.stone));
    }

    // letters
    const spots = [["hello", 5, -30], ["work", -58, -58], ["papers", 58, -96], ["writing", 38, 46], ["chess", -52, 62]];
    this.bottles = spots.map(([id, x, z]) => {
      const t = this.place(x, z);
      const m = this.mesh(T.bottleGeometry());
      m.scale.setScalar(1.25);
      const h = this.glowSprite(7, "#ffd9a0");
      h.position.y = 0.6;
      t.group.add(m, h);
      return { id, t, m, h, read: false, armed: true };
    });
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
    this.cat = new THREE.Group();
    this.cat.position.set(0, 0.52, 1.02);
    this.cat.scale.setScalar(1.15);
    this.catHead = this.mesh(T.catHeadGeometry());
    this.catHead.position.set(0, 0.8, -0.06);
    this.catTail = this.mesh(T.catTailGeometry());
    this.catTail.position.set(0, 0.08, 0.2);
    this.cat.add(this.mesh(T.catBodyGeometry()), this.catHead, this.catTail);
    this.boat.add(this.cat);
    this.boatGlow = this.glowSprite(9);
    this.boatGlow.position.y = 1;
    this.boat.add(this.boatGlow);
    this.scene.add(this.boat);
    this.hop = 0;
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
      return { g, l, r, k, p: new THREE.Vector3(k * 2 - 60, 16, -60) };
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
    add(el, "pointerdown", (e) => {
      if (e.button) return;
      el.setPointerCapture(e.pointerId);
      const [x, y] = at(e);
      this.pointer = { x, y, t: performance.now(), sx: e.clientX, sy: e.clientY, sky: this.overOrb(x, y), moved: false, h0: this.hour, x0: x };
    });
    add(el, "pointermove", (e) => {
      const [x, y] = at(e);
      if (!this.pointer) {
        el.style.cursor = this.overOrb(x, y) ? "grab" : "";
        return;
      }
      const p = this.pointer;
      p.x = x;
      p.y = y;
      if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) p.moved = true;
      // the sun crosses from right to left as the day goes on
      if (p.sky) {
        el.style.cursor = "grabbing";
        this.hourGoal = null;
        this.setHour(p.h0 - (x - p.x0) * 0.42);
      }
    });
    const up = () => {
      const p = this.pointer;
      this.pointer = null;
      el.style.cursor = "";
      if (p && !p.sky && !p.moved && performance.now() - p.t < 260) this.tap(p.x, p.y);
    };
    add(el, "pointerup", up);
    add(el, "pointercancel", () => (this.pointer = null));
    add(window, "keydown", (e) => {
      if (e.target.closest?.("input, a, button, dialog") || e.metaKey || e.ctrlKey) return;
      this.keys.add(e.code);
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

  overOrb(x, y) {
    for (const [d, up] of [[P.U.uSun.value, 1 - P.U.uNight.value], [P.U.uMoon.value, P.U.uNight.value]]) {
      if (up < 0.4) continue;
      tmp.copy(d).multiplyScalar(500).add(this.camera.position).project(this.camera);
      if (tmp.z < 1 && Math.hypot((tmp.x - x) * this.camera.aspect, tmp.y - y) < 0.24) return true;
    }
    return false;
  }

  setHour(t) {
    this.hour = ((t % 1) + 1) % 1;
  }

  tap(x, y) {
    if (this.paused) return;
    const ray = new THREE.Raycaster();
    ray.setFromCamera({ x, y }, this.camera);
    const hit = (o) => ray.intersectObject(o, true).length > 0;
    const close = (o, r) => ray.ray.distanceToPoint(o.getWorldPosition(tmp)) < r && tmp.distanceTo(this.camera.position) < 110;
    if (hit(this.cat)) {
      this.hop = 1;
      this.sound.meow();
      return;
    }
    for (const b of this.bottles) if (close(b.m, 2.2)) return this.open(b);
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
    this.sound.chord([0, 4, 7, 9, 12]);
  }

  open(b) {
    b.read = true;
    b.armed = false;
    this.sound.chord([5, 7, 9]);
    this.on.letter?.(b.id);
  }

  pause(v) {
    this.paused = v;
    // the last letter closed: night comes, and lanterns with it
    if (!v && this.festival === undefined && this.bottles.every((b) => b.read)) {
      this.festival = 24;
      this.hourGoal = P.U.uNight.value > 0.9 ? null : 1;
      this.sound.chord([0, 4, 7, 9, 12, 14], 0.12, 0.25);
    }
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
    this.target.setSize(W, H);
    this.water.getRenderTarget().setSize(Math.round(W * 0.6), Math.round(H * 0.6));
    this.paper.uniforms.uPixel.value.set(1 / W, 1 / H);
    this.paper.uniforms.uScale.value = Math.max(0.75, this.ratio * 0.85);
    this.drifts.forEach((m) => (m.uniforms.uPx.value = H));
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 62 : 48;
    this.camera.updateProjectionMatrix();
  }

  frame() {
    const now = performance.now();
    const raw = (now - this.last) / 1000;
    this.last = now;
    // if the machine is struggling, paint on smaller paper
    if (raw < 0.5) this.slow = damp(this.slow, raw > 0.022 ? 1 : 0, 0.6, raw);
    if (this.slow > 0.75 && this.ratio > 0.7 && this.time > 4) {
      this.ratio = Math.max(0.7, this.ratio * 0.78);
      this.slow = 0;
      this.dropped = this.time;
      this.resize();
    }
    // a passing hiccup shouldn't leave the picture soft for good
    if (this.ratio < this.best && this.retries && this.slow < 0.05 && this.time - this.dropped > 20) {
      this.retries--;
      this.dropped = this.time;
      this.ratio = Math.min(this.best, this.ratio / 0.78);
      this.resize();
    }
    this.update(Math.min(raw, 0.05));
    this.render();
  }

  render() {
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.paperScene, this.paperCam);
  }

  update(dt) {
    const time = (this.time += dt);
    P.U.uTime.value = time;

    if (this.hourGoal !== null) {
      const left = this.hourGoal - this.hour;
      this.hour += Math.min(left, dt * 0.13);
      if (left < 0.001) {
        this.setHour(this.hour);
        this.hourGoal = null;
      }
    } else if (!this.pointer?.sky && !this.paused) this.setHour(this.hour + dt / 900);
    P.setHour(this.hour);
    const night = P.U.uNight.value;
    this.on.hour?.(((this.hour % 1) + 1) % 1);

    this.sail(dt);
    this.moveWorld(dt, night);
    this.moveCreatures(dt, night);
    this.moveCamera(dt);
    this.sound.tick(time, this.speed, night);
  }

  sail(dt) {
    let go = 0;
    let turn = 0;
    const k = this.keys;
    if (!this.paused) {
      if (k.has("ArrowUp") || k.has("KeyW")) go = 1;
      if (k.has("ArrowDown") || k.has("KeyS")) go = -0.35;
      if (k.has("ArrowLeft") || k.has("KeyA")) turn = 1;
      if (k.has("ArrowRight") || k.has("KeyD")) turn = -1;
      if (turn && !go) go = 0.35;
      const p = this.pointer;
      if (p && !p.sky && performance.now() - p.t > 170) {
        go = 1;
        turn = -THREE.MathUtils.clamp(p.x * 1.5, -1, 1);
      }
      if (go && !this.moved) {
        this.moved = true;
        this.on.sail?.();
      }
    }
    this.speed = damp(this.speed, go * 11, go ? 0.9 : 0.55, dt);
    this.turn = damp(this.turn || 0, turn * 0.85, 2.4, dt);
    this.heading += this.turn * dt;
    this.x -= Math.sin(this.heading) * this.speed * dt;
    this.z -= Math.cos(this.heading) * this.speed * dt;

    if (this.afloat < 0.25)
      for (const s of this.solids) {
        const dx = wrap(this.x - s.thing.x - s.dx);
        const dz = wrap(this.z - s.thing.z - s.dz);
        const d = Math.hypot(dx, dz) || 1;
        const r = s.r + 1.7;
        if (d < r) {
          this.x += (dx / d) * (r - d);
          this.z += (dz / d) * (r - d);
          this.speed *= 1 - dt * 1.5;
        }
      }

    this.wake = (this.wake || 0) + Math.abs(this.speed) * dt;
    if (this.wake > 1.9) {
      this.wake = 0;
      this.drop(this.x + Math.sin(this.heading) * 1.6, this.z + Math.cos(this.heading) * 1.6, 0.6);
    }

    const t = this.time;
    const b = this.boat;
    b.position.set(this.x, 0.02 + Math.sin(t * 1.5) * 0.07, this.z);
    b.rotation.set(Math.sin(t * 1.1) * 0.025 + this.speed * 0.006, this.heading, Math.sin(t * 1.3) * 0.045 + this.turn * 0.17);

    // the cat always looks towards the nearest unopened letter
    let best = null;
    let bd = 1e9;
    for (const q of this.bottles) {
      const d = Math.hypot(wrap(q.t.x - this.x), wrap(q.t.z - this.z));
      if (!q.read && d < bd) [bd, best] = [d, q];
      if (d > 14) q.armed = true;
      if (d < 3.4 && q.armed && !this.paused) this.open(q);
    }
    let look = Math.sin(t * 0.4) * 0.6;
    if (best) look = Math.atan2(-wrap(best.t.x - this.x), -wrap(best.t.z - this.z)) - this.heading;
    look = Math.atan2(Math.sin(look), Math.cos(look));
    this.catHead.rotation.y = damp(this.catHead.rotation.y, THREE.MathUtils.clamp(look, -2.1, 2.1), 3, dt);
    this.catHead.rotation.z = Math.sin(t * 0.7) * 0.07;
    this.catTail.rotation.z = Math.sin(t * 1.9) * 0.3;
    this.catTail.rotation.y = Math.sin(t * 1.2) * 0.35;
    this.hop = Math.max(0, this.hop - dt * 2);
    this.cat.position.y = 0.52 + Math.sin(this.hop * Math.PI) * 0.7;
    this.boatGlow.material.opacity = P.U.uNight.value * 0.42;
  }

  moveWorld(dt, night) {
    const t = this.time;
    this.sky.position.set(this.x, 0, this.z);
    this.water.position.set(this.x, 0, this.z);

    this.floating = damp(this.floating || 0, this.afloat, 0.38, dt);
    for (const o of this.things) {
      const x = this.x + wrap(o.x - this.x);
      const z = this.z + wrap(o.z - this.z);
      const up = o.lift * this.floating;
      o.group.position.set(x, up + Math.sin(t * 0.35 + o.phase) * 0.9 * this.floating, z);
    }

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
      b.h.material.opacity = b.read ? 0 : 0.18 + night * 0.42 + Math.sin(t * 2) * 0.06;
      if (Math.random() < dt * 0.35) this.drop(b.t.group.position.x, b.t.group.position.z, 0.5);
    }

    for (const s of this.stones) {
      s.m.getWorldPosition(tmp);
      const d = Math.hypot(tmp.x - this.x, tmp.z - this.z);
      if (d < 5.5 && !s.near) this.ring(s);
      s.near = d < 5.5;
      s.mat.uniforms.uLit.value *= Math.exp(-dt * 1.3);
    }

    if (this.festival > 0 && night > 0.6) {
      this.festival -= dt;
      if (Math.random() < dt * 5) {
        const a = this.camYaw + (Math.random() - 0.5) * 1.7;
        const d = 14 + Math.random() * 75;
        const at = { x: this.x - Math.sin(a) * d, z: this.z - Math.cos(a) * d };
        this.lantern(at);
        this.drop(at.x, at.z, 0.9);
        if (Math.random() < 0.4) this.sound.pluck(Math.floor(Math.random() * 12), 0.05);
      }
    }

    this.swing.rotation.x = Math.sin(t * 1.15) * 0.24;
    const kx = 11 + Math.sin(t * 0.5) * 3;
    const ky = 14.5 + Math.sin(t * 0.83) * 2;
    const kz = 5 + Math.cos(t * 0.4) * 3;
    this.kite.position.set(kx, ky, kz);
    this.kite.rotation.set(0.3, 0.3 + Math.sin(t) * 0.25, Math.sin(t * 1.3) * 0.25 - 0.3);
    this.kiteLine.geometry.attributes.position.setXYZ(1, kx, ky, kz);
    this.kiteLine.geometry.attributes.position.needsUpdate = true;

    const li = this.light;
    if (Math.hypot(wrap(li.t.x - this.x), wrap(li.t.z - this.z)) < 30) this.kindle();
    li.on = damp(li.on, li.lit ? 1 : 0, 0.7, dt);
    li.beam.rotation.y = t * 0.42;
    li.m.uniforms.a.value = li.on * (0.18 + night * 0.95);
    li.lamp.material.opacity = li.on * (0.45 + night * 0.4);

    // through the door
    const D = this.door;
    const dz = wrap(this.z - D.t.z);
    const dx = wrap(this.x - D.t.x);
    const side = Math.sign(dz);
    if (D.side && side !== D.side && Math.abs(dx) < 3.5 && Math.abs(dz) < 6) {
      this.afloat = this.afloat ? 0 : 1;
      this.hourGoal = this.hour + 0.5;
      this.sound.chord([-5, 0, 2, 4, 7, 9, 12], 0.12, 0.2);
      this.on.door?.();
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

    // By day the whale keeps to the water. At night it doesn't.
    const w = this.whale;
    this.pod ||= new THREE.Vector3(0, 0, -62);
    this.pod.x = damp(this.pod.x, this.x + fx * 62, 0.16, dt);
    this.pod.z = damp(this.pod.z, this.z + fz * 62, 0.16, dt);
    w.a += dt * 0.085;
    const aloft = THREE.MathUtils.smoothstep(night, 0.35, 0.9);
    w.rise = damp(w.rise ?? -5, aloft ? 25 * aloft + Math.sin(t * 0.21) * 5 : -4.6 + Math.sin(t * 0.33) * 4.4, 0.3, dt);
    const old = w.position.clone();
    w.position.set(this.pod.x + Math.cos(w.a) * 46, w.rise, this.pod.z + Math.sin(w.a) * 30);
    const v = w.position.clone().sub(old);
    w.rotation.set(THREE.MathUtils.clamp((v.y / Math.max(dt, 0.001)) * 0.11, -0.5, 0.5), Math.atan2(Math.sin(w.a) * 46, -Math.cos(w.a) * 30), -0.12);
    if (Math.abs(w.rise + 0.5) < 2.4 && Math.random() < dt * 2) this.drop(w.position.x, w.position.z, 1.8);
    if (t > (this.song ?? 14)) {
      this.song = t + 22 + Math.random() * 20;
      this.sound.whale();
    }

    this.birds.forEach((b) => {
      const a = t * 0.17 + b.k * 0.09;
      const c = 26 + 9 * Math.sin(t * 0.11) + ((b.k * 37) % 11) - 5;
      const gx = this.pod.x + Math.cos(a) * c + Math.sin(b.k * 2.4 + t * 0.6) * 4;
      const gz = this.pod.z + Math.sin(a) * c + Math.cos(b.k * 1.7 + t * 0.5) * 4;
      const gy = 15 + Math.sin(a * 2.3) * 6 + ((b.k * 23) % 9) * 0.8;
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
    let d = this.heading - this.camYaw;
    this.camYaw += d * (1 - Math.exp(-1.5 * dt));
    const back = 12.2 + this.speed * 0.13;
    const sx = Math.sin(this.camYaw);
    const cx = Math.cos(this.camYaw);
    const sway = this.calm ? 0 : Math.sin(this.time * 0.35) * 0.22;
    const lift = this.floating * 0.4;
    this.camera.position.set(this.x + sx * back + cx * sway, 4.1 + sway * 0.5 - lift, this.z + cx * back - sx * sway);
    this.camera.lookAt(this.x - sx * 14, 3.9 + this.floating * 1.9, this.z - cx * 14);
    this.camera.updateMatrixWorld();
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.off.forEach((f) => f());
    this.sound.dispose();
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose?.();
    });
    this.target.dispose();
    this.water.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
