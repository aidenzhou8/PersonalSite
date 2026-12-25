import * as THREE from "three";
import * as T from "./things";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const SEAT = V(0, 0.52, 1.02);
const doubleSided = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });

export function makeCat(sea, fur) {
  const g = new THREE.Group();
  g.rotation.order = "YXZ";
  g.head = sea.mesh(T.catHeadGeometry(fur));
  g.head.position.set(0, 0.8, -0.06);
  g.tail = sea.mesh(T.catTailGeometry(fur));
  g.tail.position.set(0, 0.08, 0.2);
  g.add(sea.mesh(T.catBodyGeometry(fur)), g.head, g.tail);
  return g;
}

/** Lets a route feel for the ground under it, in the island's own coordinates. */
export function feeler(geo) {
  const mesh = new THREE.Mesh(geo, doubleSided);
  const ray = new THREE.Raycaster();
  const down = V(0, -1, 0);
  const cast = (from, dir) => {
    ray.set(from, dir);
    return ray.intersectObject(mesh)[0]?.point ?? null;
  };
  return { cast, y: (x, z) => cast(V(x, 90, z), down)?.y ?? -9 };
}

/**
 * The cat. It rides in the boat until the boat rests against somewhere
 * interesting; then it goes and has a look. Sail off and it leaps back aboard.
 */
export class Cat {
  constructor(sea) {
    this.sea = sea;
    this.g = makeCat(sea);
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
    this.pet = 0;
    this.curl = 0;
    this.gaze = 0;
    this.world = V(0, 0, 0);
    this.queue = [];
    this.hop = null;
  }

  /** Move to another parent without appearing to move. */
  into(parent) {
    if (this.g.parent === parent) return;
    this.g.getWorldPosition(this.world);
    parent.updateWorldMatrix(true, false);
    parent.add(this.g);
    this.at.copy(parent.worldToLocal(this.world.clone()));
    this.g.position.copy(this.at);
  }

  shoreNear() {
    const { sea } = this;
    let best = null;
    let gap = 5;
    for (const s of sea.solids) {
      if (!s.thing.shore || s.thing.lift * sea.floating > 1) continue;
      const d = Math.hypot(sea.wrap(sea.x - s.thing.x - s.dx), sea.wrap(sea.z - s.thing.z - s.dz)) - s.r;
      if (d < gap) [gap, best] = [d, s.thing];
    }
    return best;
  }

  leave(thing) {
    thing.group.updateWorldMatrix(true, false);
    const boat = thing.group.worldToLocal(this.sea.boat.getWorldPosition(V(0, 0, 0)));
    const path = thing.shore.route(boat);
    if (!path?.length) return;
    this.into(thing.group);
    this.thing = thing;
    this.queue = path;
    this.state = "going";
    this.sea.on.ashore?.();
  }

  comeBack() {
    this.thing.shore.leave?.();
    this.g.visible = true;
    this.wait = 0;
    this.into(this.sea.boat);
    this.queue = [{ p: SEAT.clone(), leap: true }];
    this.hop = null;
    this.state = "coming";
    this.pose = null;
    this.sea.sound.meow();
  }

  /** One step along the route: a bound, a climb or a long flying leap. */
  walk(dt) {
    if (this.wait > 0) {
      this.wait -= dt;
      return;
    }
    if (!this.hop) {
      const next = this.queue.shift();
      if (!next) {
        if (this.state === "coming") {
          this.state = "aboard";
          this.idle = -4;
          this.sea.drop(this.sea.x, this.sea.z, 1.4);
        } else if (this.state === "going") {
          this.state = "there";
          this.since = 0;
          this.thing.shore.arrive?.(this);
        }
        return;
      }
      if (next.into) this.into(next.into);
      if (next.appear) {
        this.at.copy(next.p);
        this.g.visible = true;
        this.sea.sound.pluck(9, 0.06);
        return;
      }
      const from = this.at.clone();
      const d = from.distanceTo(next.p);
      this.hop = { from, ...next, k: 0, len: next.leap ? THREE.MathUtils.clamp(0.55 + d * 0.035, 0.6, 1.7) : 0.1 + d * 0.062, high: 0.12 + d * (next.leap ? 0.3 : 0.16) };
    }
    const h = this.hop;
    h.k = Math.min(1, h.k + dt / h.len);
    this.at.lerpVectors(h.from, h.p, h.k);
    this.at.y += Math.sin(h.k * Math.PI) * h.high;
    const dx = h.p.x - h.from.x;
    const dz = h.p.z - h.from.z;
    if (Math.hypot(dx, dz) > 0.1) this.face(Math.atan2(-dx, -dz), dt, 16);
    this.pitch = Math.cos(h.k * Math.PI) * Math.min(0.55, h.high * 0.5);
    if (h.k < 1) return;
    this.hop = null;
    h.land?.();
    if (h.hide) {
      this.g.visible = false;
      this.wait = 0.9;
    }
  }

  face(yaw, dt, k = 4) {
    this.yaw += near(yaw - this.yaw) * (1 - Math.exp(-k * dt));
  }

  update(dt, going) {
    const { sea, g } = this;
    const t = sea.time;

    if (this.state === "aboard") {
      const resting = !going && Math.abs(sea.speed) < 1.6 && !sea.paused;
      this.idle = resting ? this.idle + dt : Math.min(this.idle, 0);
      if (this.idle > 0.9) {
        this.idle = 0;
        const shore = this.shoreNear();
        if (shore) this.leave(shore);
      }
      this.at.copy(SEAT);
      this.face(0, dt, 5);
    } else {
      if (this.state !== "coming" && going && Math.abs(sea.speed) > 1.2) this.comeBack();
      this.walk(dt);
      if (this.state === "there") {
        this.since += dt;
        this.thing.shore.stay?.(this, dt);
      }
    }
    if (!this.hop) this.pitch = damp(this.pitch || 0, 0, 10, dt);

    this.pet = Math.max(0, this.pet - dt * 2);
    this.curl = damp(this.curl, this.pose === "nap" ? 1 : 0, 3, dt);
    const size = this.state === "aboard" ? 1.15 : 1.5;
    const s = damp(g.scale.x, size, 4, dt);
    g.scale.set(s, damp(g.scale.y, size * (1 - this.curl * 0.36), 5, dt), s);
    g.position.copy(this.at);
    g.position.y += Math.sin(this.pet * Math.PI) * 0.7;
    g.rotation.set(this.pitch, this.yaw, 0);
    g.getWorldPosition(this.world);

    const wet = sea.wx.rain > 0.3 && !this.hop ? 1 : 0;
    this.umbrella.scale.setScalar(Math.max(0.0001, damp(this.umbrella.scale.x, wet, 5, dt)));
    this.umbrella.rotation.z = Math.sin(t * 1.4) * 0.07 - 0.08;

    // it always looks towards the nearest unopened letter
    const best = sea.nearestLetter();
    let look = Math.sin(t * 0.4) * 0.6;
    if (best && this.pose !== "nap") {
      const e = new THREE.Euler().setFromQuaternion(g.getWorldQuaternion(new THREE.Quaternion()), "YXZ").y;
      look = near(Math.atan2(-sea.wrap(best.t.x - this.world.x), -sea.wrap(best.t.z - this.world.z)) - e);
    }
    g.head.rotation.y = damp(g.head.rotation.y, THREE.MathUtils.clamp(look, -2.1, 2.1), 3, dt);
    g.head.rotation.z = Math.sin(t * 0.7) * 0.07;
    g.head.position.set(0, 0.8 - this.curl * 0.36, -0.06 - this.curl * 0.24);
    g.tail.rotation.z = Math.sin(t * (this.pose === "nap" ? 0.6 : 1.9)) * 0.3;
    g.tail.rotation.y = Math.sin(t * 1.2) * 0.35;

    this.gaze = damp(this.gaze, this.state === "going" || this.state === "there" ? 1 : 0, this.state === "coming" ? 2.4 : 1.1, dt);
  }
}

/** Shore, then a stroll around the middle of an island, then the spot itself. */
export function stroll(feel, boat, ring, spot, reach = 22) {
  const a0 = Math.atan2(boat.z, boat.x);
  const path = [];
  const step = (r, a, leap) => path.push({ p: V(Math.cos(a) * r, feel.y(Math.cos(a) * r, Math.sin(a) * r), Math.sin(a) * r), leap });
  let r = Math.min(Math.hypot(boat.x, boat.z), reach);
  while (r > ring && feel.y(Math.cos(a0) * r, Math.sin(a0) * r) < 0.9) r -= 0.4;
  step(r, a0, true);
  while (r - 1.3 > ring) step((r -= 1.3), a0);
  const turn = near(Math.atan2(spot.z, spot.x) - a0);
  const n = Math.ceil((Math.abs(turn) * ring) / 1.3);
  for (let k = 1; k <= n; k++) step(ring, a0 + (turn * k) / n);
  const last = path[path.length - 1].p;
  const m = Math.floor(Math.hypot(spot.x - last.x, spot.z - last.z) / 1.4);
  for (let k = 1; k < m; k++) {
    const x = last.x + ((spot.x - last.x) * k) / m;
    const z = last.z + ((spot.z - last.z) * k) / m;
    path.push({ p: V(x, feel.y(x, z), z) });
  }
  return path;
}
