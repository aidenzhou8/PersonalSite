import * as THREE from "three";
import * as T from "./things";
import { Rig } from "./rig";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = THREE.MathUtils.clamp;
const SEAT = V(0, 0.5, 0.92);
const REACH = 9; // how near land has to be for going ashore to be offered
const GRAVITY = 19;
const doubleSided = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const turnOf = (o) => new THREE.Euler().setFromQuaternion(o.getWorldQuaternion(new THREE.Quaternion()), "YXZ").y;

/**
 * How high the ground is at any point. A route asks this a thousand times over, so the triangles are
 * sorted into squares first, and only the few in the right square are looked at.
 */
function heights(geo) {
  const p = geo.attributes.position.array;
  const idx = geo.index?.array ?? Uint32Array.from({ length: p.length / 3 }, (_, k) => k);
  if (!geo.boundingBox) geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const N = 80;
  const sx = N / (max.x - min.x || 1);
  const sz = N / (max.z - min.z || 1);
  const cell = (v, from, s) => clamp(Math.floor((v - from) * s), 0, N - 1);
  const start = new Uint32Array(N * N + 1);
  const each = (f) => {
    for (let k = 0; k < idx.length; k += 3) {
      const a = idx[k] * 3;
      const b = idx[k + 1] * 3;
      const c = idx[k + 2] * 3;
      const x1 = cell(Math.max(p[a], p[b], p[c]), min.x, sx);
      const z1 = cell(Math.max(p[a + 2], p[b + 2], p[c + 2]), min.z, sz);
      const x0 = cell(Math.min(p[a], p[b], p[c]), min.x, sx);
      for (let z = cell(Math.min(p[a + 2], p[b + 2], p[c + 2]), min.z, sz); z <= z1; z++) for (let x = x0; x <= x1; x++) f(z * N + x, k);
    }
  };
  each((q) => start[q + 1]++);
  for (let q = 0; q < N * N; q++) start[q + 1] += start[q];
  const at = start.slice();
  const tri = new Uint32Array(start[N * N]);
  each((q, k) => (tri[at[q]++] = k));
  return (x, z) => {
    let top = -9;
    if (x < min.x || x > max.x || z < min.z || z > max.z) return top;
    const q = cell(z, min.z, sz) * N + cell(x, min.x, sx);
    for (let n = start[q]; n < start[q + 1]; n++) {
      const a = idx[tri[n]] * 3;
      const b = idx[tri[n] + 1] * 3;
      const c = idx[tri[n] + 2] * 3;
      const d = (p[b + 2] - p[c + 2]) * (p[a] - p[c]) + (p[c] - p[b]) * (p[a + 2] - p[c + 2]);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((p[b + 2] - p[c + 2]) * (x - p[c]) + (p[c] - p[b]) * (z - p[c + 2])) / d;
      const v = ((p[c + 2] - p[a + 2]) * (x - p[c]) + (p[a] - p[c]) * (z - p[c + 2])) / d;
      if (u < -1e-5 || v < -1e-5 || u + v > 1.00001) continue;
      top = Math.max(top, u * p[a + 1] + v * p[b + 1] + (1 - u - v) * p[c + 1]);
    }
    return top;
  };
}

/** Lets a route feel for the ground under it, in the island's own coordinates. */
export function feeler(geo) {
  const mesh = new THREE.Mesh(geo, doubleSided);
  const ray = new THREE.Raycaster();
  const cast = (from, dir) => {
    ray.set(from, dir);
    return ray.intersectObject(mesh)[0]?.point ?? null;
  };
  let map = null;
  return { cast, y: (x, z) => (map ??= heights(geo))(x, z) };
}

/**
 * The cat. It rides in the boat until the boat rests against somewhere
 * interesting; then it goes and has a look. Sail off and it leaps back aboard.
 *
 * A route is a list of points. Plain points are walked, as one smooth line;
 * points marked `leap` are jumped to.
 */
export class Cat {
  constructor(sea) {
    this.sea = sea;
    this.g = new Rig(sea);
    this.g.scale.setScalar(1.15);
    this.umbrella = sea.mesh(T.umbrellaGeometry());
    this.umbrella.position.set(0.24, 0.1, 0.05);
    this.umbrella.scale.setScalar(0);
    this.g.add(this.umbrella);
    this.at = SEAT.clone();
    this.g.position.copy(this.at);
    sea.boat.add(this.g);
    this.state = "aboard";
    this.idle = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.pet = 0;
    this.gaze = 0;
    this.speed = 0;
    this.phase = 0;
    this.turning = 0;
    this.body = { sit: 1, curl: 0, crouch: 0, air: 0, move: 0, run: 0, tuck: 1, huddle: 1 };
    this.world = V();
    this.queue = [];
    this.act = null;
    this.offer = null; // the piece of land there's a way onto from here
    this.landing = null; // the one we're drawing in to
    this.asked = 0;
  }

  get ashore() {
    return this.state === "going" || this.state === "there";
  }

  get busy() {
    return Boolean(this.act || this.queue.length);
  }

  /** Move to another parent without appearing to move or turn. */
  into(parent) {
    const from = this.g.parent;
    if (from === parent) return;
    parent.updateWorldMatrix(true, false);
    from.updateWorldMatrix(true, false);
    this.at.copy(parent.worldToLocal(from.localToWorld(this.at.clone())));
    this.yaw += turnOf(from) - turnOf(parent);
    parent.add(this.g);
    this.g.position.copy(this.at);
  }

  /** How far off a piece of land is, and which way. */
  gapTo(s) {
    const { sea } = this;
    const x = sea.wrap(s.thing.x + s.dx - sea.x);
    const z = sea.wrap(s.thing.z + s.dz - sea.z);
    const d = Math.hypot(x, z) || 1;
    return { gap: d - s.r, x: x / d, z: z / d };
  }

  shoreNear(reach = 5) {
    const { sea } = this;
    let best = null;
    let gap = reach;
    for (const s of sea.solids) {
      if (!s.thing.shore || s.thing.lift * sea.floating > 1) continue;
      const d = this.gapTo(s).gap;
      if (d < gap) [gap, best] = [d, s];
    }
    return best;
  }

  /** From here, or nothing if it's all cliff on this side. */
  wayOnto(thing) {
    thing.group.updateWorldMatrix(true, false);
    const path = thing.shore.route(thing.group.worldToLocal(this.sea.boat.getWorldPosition(V())));
    return path?.length ? path : null;
  }

  /** Whether going ashore can be offered. Asked a few times a second, which is often enough. */
  look(dt) {
    const { sea } = this;
    this.asked -= dt;
    if (this.asked > 0) return;
    this.asked = 0.2;
    const free = this.state === "aboard" && !this.landing && !sea.finale && !sea.paused && sea.moved;
    const s = free ? this.shoreNear(this.offer ? REACH + 1.5 : REACH) : null;
    const offer = s && this.wayOnto(s.thing) ? s : null;
    if (Boolean(offer) !== Boolean(this.offer)) sea.on.land?.(Boolean(offer));
    this.offer = offer;
  }

  /** Go ashore now, without waiting to be at rest: the boat draws in alongside, and the cat is off. */
  land() {
    const { sea } = this;
    if (!this.offer || this.state !== "aboard" || sea.paused || sea.finale) return;
    this.landing = { s: this.offer, t: 0 };
    this.asked = 0;
    // whatever was being held down to sail is let go of
    sea.keys.clear();
    sea.pointer = null;
  }

  leave(thing) {
    const path = this.wayOnto(thing);
    if (!path) return;
    path[0].into = thing.group;
    this.thing = thing;
    this.queue = path;
    this.state = "going";
    this.sea.on.ashore?.();
  }

  comeBack() {
    this.thing.shore.leave?.();
    this.g.visible = true;
    // from high enough up, there's a better way down
    this.queue = [{ p: SEAT.clone(), leap: true, into: this.sea.boat, quick: true, glide: this.world.y > 13 }];
    this.act = null;
    this.speed = 0;
    this.state = "coming";
    this.pose = null;
    this.sea.sound.meow();
  }

  // ---------------------------------------------------------------- moving

  next() {
    const n = this.queue[0];
    if (!n) {
      if (this.state === "coming") {
        this.state = "aboard";
        this.idle = -4;
      } else if (this.state === "going") {
        this.state = "there";
        this.since = 0;
        this.thing.shore.arrive?.(this);
      }
      return;
    }
    if (n.leap) {
      this.queue.shift();
      this.act = { kind: "jump", ...n, stage: "ready", t: 0 };
      return;
    }
    if (n.appear) {
      this.queue.shift();
      this.at.copy(n.p);
      this.yaw = Math.atan2(-n.p.x, -n.p.z);
      this.g.visible = true;
      this.sea.sound.pluck(9, 0.06);
      return;
    }
    const pts = [this.at.clone()];
    const marks = [];
    let hide = false;
    let climb = false;
    let brisk = false;
    while (this.queue.length && !this.queue[0].leap && !this.queue[0].appear) {
      const q = this.queue.shift();
      if (q.p.distanceTo(pts[pts.length - 1]) > 0.15) pts.push(q.p);
      if (q.land) marks.push([pts.length - 1, q.land]);
      hide ||= q.hide;
      climb ||= q.climb;
      brisk ||= q.brisk;
    }
    if (pts.length < 2) return;
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    curve.arcLengthDivisions = pts.length * 10;
    const len = curve.getLength();
    // on a climb it keeps facing the rock, even where the rock leans out
    const last = pts[pts.length - 1];
    const heading = climb ? Math.atan2(pts[0].x - last.x, pts[0].z - last.z) : null;
    this.act = { kind: "walk", heading, curve, len, d: 0, hide, marks: marks.map(([i, f]) => [(i / (pts.length - 1)) * len, f]), top: brisk ? 8.4 : len > 26 ? 6.6 : len > 14 ? 5 : 3.5 };
  }

  step(dt) {
    if (this.wait > 0) {
      this.wait -= dt;
      return;
    }
    if (!this.act) this.next();
    if (this.act?.kind === "walk") this.walk(dt);
    else if (this.act) this.jump(dt);
  }

  walk(dt) {
    const w = this.act;
    const u = clamp(w.d / w.len, 0, 1);
    const ahead = w.curve.getPointAt(Math.min(1, u + 0.5 / w.len));
    const behind = w.curve.getPointAt(Math.max(0, u - 0.35 / w.len));
    const dir = ahead.sub(behind);
    const climbing = w.heading !== null;
    const flat = climbing ? -dir.x * Math.sin(w.heading) - dir.z * Math.cos(w.heading) : Math.hypot(dir.x, dir.z);
    let off = 0;
    if (climbing || flat > 0.03) {
      off = near((climbing ? w.heading : Math.atan2(-dir.x, -dir.z)) - this.yaw);
      this.yaw += clamp(off * 9, -7, 7) * dt;
    }
    this.pitch = damp(this.pitch, clamp(Math.atan2(dir.y, flat), -0.9, climbing ? 2 : 1.35), climbing ? 14 : 9, dt);
    // slow for corners, and ease to a stop
    const limit = Math.min(w.top, Math.sqrt(2 * 7 * Math.max(0, w.len - w.d)) + 0.35) * Math.max(0.12, Math.cos(Math.min(1.5, Math.abs(off))));
    this.speed = this.speed < limit ? Math.min(limit, this.speed + 9 * dt) : damp(this.speed, limit, 14, dt);
    w.d += this.speed * dt;
    w.curve.getPointAt(clamp(w.d / w.len, 0, 1), this.at);
    while (w.marks.length && w.marks[0][0] <= w.d) w.marks.shift()[1]();
    if (w.d < w.len) return;
    this.act = null;
    this.speed = 0;
    if (w.hide) {
      this.g.visible = false;
      this.wait = 1.1;
    }
  }

  jump(dt) {
    const j = this.act;
    j.t += dt;
    if (j.stage === "ready") {
      // face it, gather, wiggle, go
      const to = j.p.clone();
      if (j.into && j.into !== this.g.parent) {
        j.into.updateWorldMatrix(true, false);
        this.g.parent.worldToLocal(j.into.localToWorld(to));
      }
      const off = near(Math.atan2(this.at.x - to.x, this.at.z - to.z) - this.yaw);
      this.yaw += clamp(off * 10, -8, 8) * dt;
      this.turning = Math.abs(off) > 0.2 ? 1 : 0;
      this.pitch = damp(this.pitch, 0, 10, dt);
      if (Math.abs(off) > 0.25 && !j.quick) j.t = Math.min(j.t, 0.12);
      j.crouch = clamp((j.t - 0.08) / 0.2, 0, 1);
      j.wiggle = j.t > 0.26 && !j.quick ? Math.sin(j.t * 34) * 0.05 : 0;
      if (j.t < (j.quick ? 0.16 : 0.52)) return;
      const boat = this.g.parent === this.sea.boat;
      if (j.into) this.into(j.into);
      if (boat) this.sea.nudge(-1.1);
      j.from = this.at.clone();
      const d = Math.hypot(j.p.x - j.from.x, j.p.z - j.from.z);
      const rise = Math.max(0, j.p.y - j.from.y);
      const fall = Math.max(0, j.from.y - j.p.y);
      const over = 0.25 + d * 0.13;
      j.v = Math.sqrt(2 * GRAVITY * (rise + over));
      j.len = j.v / GRAVITY + Math.sqrt((2 * (fall + over)) / GRAVITY);
      j.flat = d / j.len;
      j.stage = "air";
      j.t = 0;
      if (j.glide) {
        j.stage = "glide";
        j.start = this.g.parent.localToWorld(this.at.clone());
        j.len = 2.4 + j.start.y * 0.075;
        this.sea.sound.chord([4, 7, 9, 12], 0.06, 0.1);
      }
    }
    if (j.stage === "glide") {
      // one hop off the top, the umbrella opens, and the air does the rest
      const k = (j.k = Math.min(1, j.t / j.len));
      this.gliding = Math.max(0.001, k);
      const e = k * k * (3 - 2 * k);
      const boat = this.sea.boat;
      const to = boat.localToWorld(j.p.clone());
      const p = j.start.clone().lerp(to, e);
      p.y = THREE.MathUtils.lerp(j.start.y, to.y, k ** 1.25) + 11 * k * (1 - k) ** 6;
      const sway = Math.sin(k * 15) * (1 - k) * Math.min(1, k * 6);
      p.x += sway * 1.1;
      p.z += Math.cos(k * 11) * sway * 0.7;
      const dx = to.x - j.start.x;
      const dz = to.z - j.start.z;
      this.at.copy(boat.worldToLocal(p));
      this.yaw += near(Math.atan2(-dx, -dz) - turnOf(boat) - this.yaw) * (1 - Math.exp(-3 * dt));
      this.pitch = damp(this.pitch, k > 0.93 ? 0 : 0.95 + sway * 0.25, k > 0.93 ? 12 : 5, dt);
      if (k < 1) return;
      this.gliding = 0;
      this.at.copy(j.p);
      j.stage = "land";
      j.t = 0;
      this.sea.nudge(-1.4);
      this.sea.drop(this.sea.x, this.sea.z, 1.2);
    }
    if (j.stage === "air") {
      const t = Math.min(j.t, j.len);
      const k = (j.k = t / j.len);
      this.at.lerpVectors(j.from, j.p, k);
      this.at.y = j.from.y + j.v * t - 0.5 * GRAVITY * t * t;
      const dx = j.p.x - j.from.x;
      const dz = j.p.z - j.from.z;
      if (Math.hypot(dx, dz) > 0.2) this.yaw += near(Math.atan2(-dx, -dz) - this.yaw) * (1 - Math.exp(-10 * dt));
      // nose follows the arc, and comes level just before the paws touch
      const nose = Math.atan2(j.v - GRAVITY * t, Math.max(j.flat, 3)) * 0.75 * (1 - THREE.MathUtils.smoothstep(k, 0.78, 1) * 0.75);
      this.pitch = damp(this.pitch, clamp(nose, -0.75, 0.95), 16, dt);
      if (k < 1) return;
      this.at.copy(j.p);
      j.stage = "land";
      j.t = 0;
      j.land?.();
      if (this.g.parent === this.sea.boat) {
        this.sea.nudge(-2.2);
        this.sea.drop(this.sea.x, this.sea.z, 1.5);
      }
    }
    this.pitch = damp(this.pitch, 0, 12, dt);
    if (j.t > 0.2) this.act = null;
  }

  /** Turn on the spot, getting up to do it if it's more than a glance. */
  face(yaw, dt) {
    const off = near(yaw - this.yaw);
    if (Math.abs(off) > (this.turning ? 0.06 : 0.45)) {
      this.turning = 1;
      if (this.body.sit < 0.45) this.yaw += clamp(off * 5, -3.2, 3.2) * dt;
    } else this.turning = 0;
  }

  // -------------------------------------------------------------- each frame

  update(dt, going) {
    const { sea, g, body } = this;
    const t = sea.time;
    this.turning = this.state === "aboard" || this.state === "there" ? this.turning : 0;
    this.chasing = false;

    if (this.state === "aboard") {
      const resting = !going && Math.abs(sea.speed) < 1.6 && !sea.paused;
      this.idle = resting ? this.idle + dt : Math.min(this.idle, 0);
      const { landing } = this;
      if (landing) {
        landing.t += dt;
        const { gap } = this.gapTo(landing.s);
        if (going || gap > REACH + 4) this.landing = null; // changed your mind
        else if ((gap < 4 && Math.abs(sea.speed) < 2.4) || landing.t > 3) {
          this.landing = null;
          this.leave(landing.s.thing);
        }
      } else if (this.idle > 0.9) {
        this.idle = 0;
        const shore = this.shoreNear();
        if (shore && !sea.finale) this.leave(shore.thing);
      }
      this.at.copy(SEAT);
      if (this.state === "aboard") this.face(0, dt);
    } else {
      if (this.state !== "coming" && going && Math.abs(sea.speed) > 1.2) this.comeBack();
      if (this.state === "there") {
        this.since += dt;
        if (this.busy) this.step(dt);
        else this.thing.shore.stay?.(this, dt);
      } else this.step(dt);
    }

    this.look(dt);

    // what the body is doing, eased so one thing flows into the next
    const j = this.act?.kind === "jump" ? this.act : null;
    const walking = this.act?.kind === "walk";
    const napping = this.pose === "nap" && !this.busy;
    const settled = !this.busy && !this.turning && !this.chasing && this.pose !== "stand" && this.state !== "coming" && this.state !== "going";
    if (!j && !walking) this.pitch = damp(this.pitch, 0, 9, dt);
    body.sit = damp(body.sit, settled && !napping ? 1 : 0, settled ? 5 : 10, dt);
    body.curl = damp(body.curl, napping ? 1 : 0, napping ? 2.6 : 8, dt);
    const crouch = j ? (j.stage === "ready" ? j.crouch : j.stage === "land" ? Math.sin(Math.min(1, j.t / 0.2) * Math.PI) * 0.85 : 0) : 0;
    body.crouch = damp(body.crouch, crouch, j?.stage === "air" ? 30 : 18, dt);
    body.air = damp(body.air, j?.stage === "air" ? 1 : 0, j?.stage === "air" ? 20 : 26, dt);
    const aboard = g.parent === sea.boat && !(j?.stage === "air" && j.k < 0.45);
    const tight = this.state === "there" && this.thing.shore.tight;
    body.tuck = damp(body.tuck, aboard || tight ? 1 : 0, 11, dt);
    body.huddle = damp(body.huddle, aboard ? 1 : 0, 14, dt);
    const pace = walking ? this.speed : this.chasing ? 3.4 : this.turning ? 1.3 : 0;
    body.move = damp(body.move, clamp(pace / 1.2, 0, 1), 12, dt);
    body.run = damp(body.run, pace > 4.4 ? 1 : 0, 6, dt);
    // a stride covers the ground the paws say it does, so they never skate
    this.phase += (pace * dt) / (THREE.MathUtils.lerp(0.8, 1.2, body.run) * g.scale.x);
    g.pose({ ...body, k: j?.k ?? 1, phase: this.phase, time: t });

    this.pet = Math.max(0, this.pet - dt * 2);
    g.scale.setScalar(damp(g.scale.x, this.state === "aboard" || this.state === "coming" ? 1.15 : 1.5, 4, dt));
    g.position.copy(this.at);
    g.position.y += 4 * this.pet * (1 - this.pet) * 0.55;
    g.rotation.set(this.pitch, this.yaw + (j?.stage === "ready" ? j.wiggle : 0), 0);
    g.getWorldPosition(this.world);

    const wet = sea.wx.rain > 0.3 && !this.busy && Math.max(body.sit, body.curl) > 0.7 ? 1 : 0;
    const fly = this.gliding ? 1 : 0;
    this.umbrella.scale.setScalar(Math.max(0.0001, damp(this.umbrella.scale.x, Math.max(wet, fly * 1.35), wet || fly ? 5 : 12, dt)));
    this.umbrella.rotation.z = Math.sin(t * 1.4) * 0.07 - 0.08;
    this.umbrella.rotation.x = -this.pitch * fly; // it hangs from the handle

    // at rest it looks towards the nearest unopened letter; moving, where it's going
    const best = sea.nearestLetter();
    let look = Math.sin(t * 0.4) * 0.6;
    if (this.busy || napping || this.turning || this.chasing) look = 0;
    else if (best) look = near(Math.atan2(-sea.wrap(best.t.x - this.world.x), -sea.wrap(best.t.z - this.world.z)) - turnOf(g));
    const head = g.head.rotation;
    head.y = damp(head.y, clamp(look, -1.5, 1.5), 3.5, dt);
    head.z = damp(head.z, napping ? 0.22 : Math.sin(t * 0.7) * 0.06, 3, dt);
    head.x = damp(head.x, clamp(-this.pitch * 0.7, -0.6, 0.6) - (napping ? 0.18 : 0), 9, dt);

    this.gaze = damp(this.gaze, this.state === "going" || this.state === "there" ? 1 : 0, this.state === "coming" ? 2.4 : 1.1, dt);
  }
}

/** From the boat to a landing place, then an easy curve round to the spot. */
export function stroll(feel, boat, spot, { trees = [], reach = 22 } = {}) {
  const a0 = Math.atan2(boat.z, boat.x);
  const r1 = Math.hypot(spot.x, spot.z);
  const land = (r, a) => feel.y(Math.cos(a) * r, Math.sin(a) * r);
  let r0 = Math.min(Math.hypot(boat.x, boat.z), reach);
  while (r0 > 1 && land(r0, a0) < 1) r0 -= 0.3;
  r0 = Math.max(1, r0 - 0.7);
  const path = [{ p: V(Math.cos(a0) * r0, land(r0, a0), Math.sin(a0) * r0), leap: true }];
  const turn = near(Math.atan2(spot.z, spot.x) - a0);
  const n = Math.max(2, Math.ceil((Math.abs(turn) * (r0 + r1) * 0.5 + Math.abs(r0 - r1)) / 1.1));
  for (let k = 1; k <= n; k++) {
    const u = k / n;
    const a = a0 + turn * u;
    let r = r1 + (r0 - r1) * (1 - u) ** 1.6;
    while (r > r1 && land(r, a) < 1) r -= 0.3;
    const p = V(Math.cos(a) * r, 0, Math.sin(a) * r);
    if (k < n)
      for (const q of trees) {
        const dx = p.x - q.x;
        const dz = p.z - q.z;
        const d = Math.hypot(dx, dz) || 0.01;
        if (d < 1) p.set(q.x + dx / d, 0, q.z + dz / d);
      }
    p.y = feel.y(p.x, p.z);
    // stepping round a tree must not mean stepping off the edge
    if (p.y > 0.8) path.push({ p });
  }
  return path;
}
