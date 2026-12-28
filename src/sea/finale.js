import * as THREE from "three";
import * as P from "./paint";
import { CENTRE, HALF, ORDER, outline, placeAt } from "./drawing";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const DIM = 0.26; // how brightly a place shows if you never went there
const STARS_AT = -0.2; // the constellation's bearing from north
const SUN_AT = 0.6; // and the rising sun's
const FIRST_LIGHT = 0.235;
// In paint, it goes high enough for the whole drawing. In ink it's shorter, and stays low enough for the sea.
const PAINTED = { rise: 36, hold: 27, fall: 34, tilt: 1.36, centre: CENTRE, half: HALF };
const INKED = { rise: 22, hold: 11, fall: 22, tilt: 1.1, centre: { x: 0, z: -18 }, half: { x: 78, z: 92 } };

/** The drawing itself: once laid out on the sea, once hung in the night sky. */
export class Stars {
  constructor(sea) {
    this.sea = sea;
    const line = outline();
    const marks = ORDER.map((id) => ({ ...placeAt(id), at: -1, id }));
    const closest = (p) => ORDER.reduce((b, id) => (gap(p, id) < gap(p, b) ? id : b), ORDER[0]);
    const gap = (p, id) => Math.hypot(p.x - placeAt(id).x, p.z - placeAt(id).z);
    this.all = [...line.map((p) => ({ ...p, id: closest(p) })), ...marks.map((m) => ({ ...m, big: 1 }))];
    this.ground = this.build(1, 9.5, 80);
    this.above = this.build(1.5, 6.5, 1);
    this.above.m.uniforms.uDraw.value = 2;
    this.fade = 0;

    // where in the sky it hangs: north, a little to the left of the moon
    const az = STARS_AT;
    const el = 0.265;
    this.dir = V(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    const right = V(Math.cos(az), 0, Math.sin(az));
    const up = right.clone().cross(this.dir);
    this.above.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, this.dir.clone().negate(), up.negate()));
    this.above.g.scale.setScalar(0.56);
  }

  build(y, size, bias) {
    const geo = new THREE.BufferGeometry();
    const put = (name, n, f) => geo.setAttribute(name, new THREE.Float32BufferAttribute(this.all.flatMap(f), n));
    put("position", 3, (p) => [p.x, y, p.z]);
    put("at", 1, (p) => p.at);
    put("lit", 1, () => 0);
    put("big", 1, (p) => p.big ?? 0);
    const m = P.lightsMaterial(size, bias);
    this.sea.drifts.push(m); // told the height of the screen along with the petals
    const pts = new THREE.Points(geo, m);
    pts.frustumCulled = false;
    const g = new THREE.Group();
    g.add(pts);
    g.visible = false;
    this.sea.scene.add(g);
    return { g, m, pts };
  }

  /** f(place) says how bright its light is, and the line around it. */
  light({ pts }, mark, line = mark) {
    const a = pts.geometry.attributes.lit;
    this.all.forEach((p, k) => (a.array[k] = p.big ? mark(p.id) : line(p.id)));
    a.needsUpdate = true;
  }

  update(night) {
    const { sea, above } = this;
    const { sky } = sea.memory;
    const heard = sea.finale?.heard ?? sea.memory.heard;
    // places you find after the ending still light up
    const key = `${heard}`;
    if (key !== this.key) {
      this.key = key;
      this.light(above, (id) => (heard.includes(id) ? 1 : DIM));
    }
    if (!sea.finale) this.fade = sky ? 1 : 0;
    const show = this.fade * smoothstep(night, 0.5, 0.95) * (1 - sea.wx.rain) * (1 - sea.wx.fog);
    above.m.uniforms.uShow.value = show;
    above.g.visible = show > 0.01;
    above.pts.position.set(-CENTRE.x, 0, -CENTRE.z);
    above.g.position.copy(sea.camera.position).addScaledVector(this.dir, 620);
    above.g.updateMatrixWorld(true);
  }
}

/**
 * The ending. The sea goes still, and the whale comes up beneath the boat. In paint it's midnight, and from high
 * enough the places you sailed between turn out to be one drawing. In ink it's first light, and the paint comes
 * back: it spreads from where you left the water, under every line you drew.
 */
export class Finale {
  /** `heard`: the places that light up, normally the ones you've been to. */
  constructor(sea, heard = sea.memory.heard) {
    this.sea = sea;
    this.heard = heard;
    this.phase = "hush";
    this.t = 0;
    this.alt = 0;
    this.pitch = 0;
    this.bank = 0;
    this.look = { yaw: 0, up: 0 };
    this.seen = { yaw: 0, up: 0 };
    this.lit = {};
    this.queue = ORDER.filter((id) => heard.includes(id));
    this.count = this.queue.length;
    this.weight = 0;
    this.reveal = 0;
    this.climb = 0;
    this.yaw = sea.heading;
    this.low = 0.13;
    this.depth = -26;
    sea.afloat = 0;
    sea.hour = ((sea.hour % 1) + 1) % 1;
    // seen it in ink before? then it's in ink that you'll see it again
    this.inky = sea.ink > 0 || sea.memory.inky;
    this.plot = this.inky ? INKED : PAINTED;
    if (this.inky) {
      sea.ink = 1;
      const wait = (FIRST_LIGHT - sea.hour + 1) % 1; // however much of a day and a night that is
      sea.hourRate = Math.max(0.05, wait / 12);
      sea.hourGoal = wait > 0.96 ? null : sea.hour + wait;
      P.U.uFlood.value.set(sea.x, sea.z, -40, 1);
    } else {
      sea.hourRate = Math.max(0.05, (1 - sea.hour) / 9);
      sea.hourGoal = P.U.uNight.value > 0.97 ? null : 1;
    }
    if (sea.cat.ashore) sea.cat.comeBack();
    sea.sound.hush();
    sea.on.ending?.(true);

    // the copy of the world we're already in
    const { centre } = this.plot;
    const x = sea.x + sea.wrap(centre.x - sea.x);
    const z = sea.z + sea.wrap(centre.z - sea.z);
    this.centre = V(x, 0, z);
    this.home = V(x - centre.x, 0, z - centre.z);
    const { g, m } = sea.stars.ground;
    g.position.copy(this.home);
    m.uniforms.uDraw.value = 0;
    m.uniforms.uRise.value = 0;
    m.uniforms.uShow.value = 0;
    this.relight();
  }

  get busy() {
    return this.phase !== "farewell";
  }

  level(id, usual) {
    if (this.phase === "hush") return usual * Math.max(0, 1 - this.t / 5);
    return this.lit[id] ? 0.85 : 0;
  }

  relight() {
    const { heard } = this;
    this.sea.stars.light(this.sea.stars.ground, (id) => this.lit[id] ?? 0, (id) => (heard.includes(id) ? 0.8 : DIM));
  }

  enter(phase) {
    this.phase = phase;
    this.t = 0;
  }

  skip() {
    if (this.phase === "hush" || this.phase === "call") this.finish();
    else if (this.phase === "rise" || this.phase === "hold") this.descend();
  }

  // ------------------------------------------------------------------ route

  /** Room between a point and the nearest rock. */
  room(x, z) {
    const { sea } = this;
    let best = { d: 1e9 };
    for (const s of sea.solids) {
      const dx = sea.wrap(x - s.thing.x - s.dx);
      const dz = sea.wrap(z - s.thing.z - s.dz);
      const d = Math.hypot(dx, dz) - s.r;
      if (d < best.d) best = { d, dx, dz };
    }
    return best;
  }

  /** How far off the last picture is taken from, so that all of it fits. */
  measure() {
    const { camera, fov } = this.sea;
    const tall = camera.aspect < 0.8; // a phone held upright: from higher, and looking further down
    if (this.inky) this.plot = { ...INKED, tilt: tall ? 1.32 : INKED.tilt };
    const { tilt, half } = this.plot;
    const f = Math.tan((fov * Math.PI) / 360);
    if (this.inky) {
      // much further and it would be lost in the haze
      this.far = clamp(Math.max((half.z * Math.sin(tilt) + 14) / f, (half.x + 14) / (f * camera.aspect)), 150, tall ? 320 : 205);
      this.top = 70;
    } else {
      this.far = Math.max((half.z + 50) / f, (half.x + 46) / (f * camera.aspect));
      this.top = this.far * 0.7;
    }
    // the whale swims around the edge of it all, as seen from up there
    const k = 1 - this.top / Math.sin(tilt) / this.far;
    const out = this.inky ? [6, -14] : [27, 27];
    this.ring = { x: (half.x + out[0]) * k, z: (half.z + out[1]) * k, cz: this.centre.z + (this.inky ? 0 : 10.5) + this.top / Math.tan(tilt) };
  }

  onRing(a) {
    return V(this.centre.x + Math.cos(a) * this.ring.x, 0, this.ring.cz + Math.sin(a) * this.ring.z);
  }

  way(heading) {
    const { sea } = this;
    const from = V(sea.x, 0, sea.z);
    this.angle = Math.atan2(sea.z - this.ring.cz, sea.x - this.centre.x);
    const to = this.onRing(this.angle);
    const along = this.onRing(this.angle + 0.02).sub(to).normalize();
    return new THREE.CubicBezierCurve3(from, from.clone().add(V(-Math.sin(heading) * 70, 0, -Math.cos(heading) * 70)), to.clone().addScaledVector(along, -90), to);
  }

  /** How high it has got, so far through the climb. */
  height(u) {
    const k = smoothstep(u, 0, 1);
    return this.top * (this.inky ? k ** 0.66 : k);
  }

  /** The heading that climbs away with the most open water under it. */
  plan() {
    this.measure();
    const { sea } = this;
    let best = -1e9;
    for (let k = 0; k < 32; k++) {
      const h = sea.heading + (k / 32) * Math.PI * 2;
      const curve = this.way(h);
      let gap = 40;
      for (let u = 0; u < 0.5; u += 0.02) {
        const p = curve.getPoint(u * u * (2 - u));
        if (this.height(u) < 66) gap = Math.min(gap, this.room(p.x, p.z).d);
      }
      const score = Math.min(gap, 14) - Math.abs(near(h - sea.heading)) * 1.2;
      if (score > best) [best, this.heading] = [score, h];
    }
  }

  // ------------------------------------------------------------- each frame

  update(dt) {
    const { sea } = this;
    this.t += dt;
    const { t } = this;
    const k = sea.keys;
    if (this.busy) {
      this.look.yaw += ((k.has("ArrowLeft") || k.has("KeyA") ? 1 : 0) - (k.has("ArrowRight") || k.has("KeyD") ? 1 : 0)) * dt;
      this.look.up = clamp(this.look.up + ((k.has("ArrowUp") || k.has("KeyW") ? 1 : 0) - (k.has("ArrowDown") || k.has("KeyS") ? 1 : 0)) * dt * 7, -14, 12);
    }
    const { fall } = this.plot;
    const flying = this.phase === "rise" || this.phase === "hold" || this.phase === "fall";
    const still = this.phase === "farewell" || (this.inky && flying) ? 0 : this.phase === "fall" ? 1 - smoothstep(t, fall * 0.7, fall) : 1;
    P.U.uStill.value = damp(P.U.uStill.value, still, 0.55, dt);
    this[this.phase](dt, t);
    if (this.poured !== undefined) this.pour(dt);
  }

  hush(dt, t) {
    const { sea } = this;
    sea.stars.fade = damp(sea.stars.fade, 0, 0.6, dt); // seen before? it comes down first
    // drift clear of the rocks, and turn to face the way out
    const r = this.room(sea.x, sea.z);
    if (r.d < 15) {
      const n = Math.hypot(r.dx, r.dz) || 1;
      sea.x += (r.dx / n) * dt * 2.4;
      sea.z += (r.dz / n) * dt * 2.4;
    }
    if (t > 5 && this.heading === undefined) this.plan();
    if (this.heading !== undefined) sea.heading += clamp(near(this.heading - sea.heading), -0.36, 0.36) * dt;
    // the last colour gets where it's going, and then the night takes all of them away again
    if (this.inky) this.stain(1 - smoothstep(t, 7.5, 12.5));
    const hour = this.inky ? sea.hourGoal === null : P.U.uNight.value > 0.95;
    const ready = hour && sea.cat.state === "aboard" && sea.whale.rise < -7 && (r.d > 11 || t > 15) && Math.abs(near((this.heading ?? 0) - sea.heading)) < 0.3;
    if (!this.inky && t > 13 && P.U.uNight.value < 0.95 && sea.hourGoal === null) sea.hourGoal = sea.hour < 0.3 ? 0 : 1;
    if (t < (this.inky ? 13 : 9.5) || !ready) return;
    if (sea.calm) return this.enter("quiet");
    this.plan();
    sea.sound.whale();
    this.enter("call");
  }

  /** For anyone who'd rather things didn't fly about: it just appears overhead. */
  quiet(dt, t) {
    if (this.inky) {
      P.U.uFlood.value.w = 0; // and the paint comes up everywhere at once
      this.sea.ink = 1 - smoothstep(t, 1, 12);
    } else {
      this.sea.stars.fade = smoothstep(t, 0, 7);
      while (this.queue.length && t > 1 + (this.count - this.queue.length) * 1.2) this.kindle();
    }
    if (t > 8 && !this.told) this.tell();
    if (t > (this.inky ? 14 : 22)) this.finish();
  }

  /** How much of the letters' colours there is in the ink. */
  stain(k) {
    for (const { b, bloom } of this.sea.wind.letters) if (b.read && bloom.z > 0) bloom.w = k;
  }

  /** The paint, on its way. Each place joins in the music as it's reached. */
  pour(dt) {
    const { sea } = this;
    const { uFlood } = P.U;
    const t = (this.poured += dt);
    const far = (uFlood.value.z = -40 + 9 * t + 0.4 * t * t);
    for (const [id, thing] of Object.entries(sea.marks)) {
      if (this.lit[id] || Math.hypot(sea.wrap(thing.x - uFlood.value.x), sea.wrap(thing.z - uFlood.value.y)) > far - 8) continue;
      this.lit[id] = 1;
      const n = Object.keys(this.lit).length;
      sea.sound.chord([n, n + 2, n + 4], 0.08, 0.09);
    }
    if (far > 500) this.dry();
  }

  /** It has got everywhere. */
  dry() {
    const { sea } = this;
    this.poured = undefined;
    sea.ink = P.U.uInk.value = P.U.uMost.value = P.U.uFlood.value.w = 0;
    this.stain(1);
    P.setHour(sea.hour);
  }

  call(dt, t) {
    const { sea } = this;
    sea.heading += near(this.heading - sea.heading) * (1 - Math.exp(-1.2 * dt));
    this.depth = lerp(-26, 0, smoothstep(t, 0, 7.5));
    P.U.uGuest.value.set(sea.x + Math.sin(sea.heading) * 3, sea.z + Math.cos(sea.heading) * 3, sea.heading, smoothstep(t, 0.4, 7));
    if (t > 5 && Math.random() < dt * 3) sea.drop(sea.x + (Math.random() - 0.5) * 9, sea.z + (Math.random() - 0.5) * 18, 0.45);
    if (t < 7.6) return;
    this.path = this.way(sea.heading);
    sea.nudge(1.4);
    sea.drop(sea.x, sea.z, 2.4);
    sea.sound.chord([-5, 0, 4, 7], 0.1, 0.3);
    sea.roost = { ...V(), wide: 2.6 };
    if (!sea.memory.looked) sea.on.say?.("Drag to look around.");
    sea.wind.burst(sea.x, sea.z);
    if (this.inky) {
      P.U.uFlood.value.set(sea.x, sea.z, -40, 1);
      this.poured = 0;
      // and the sun comes up while we're in the air
      this.dawn = true;
      sea.hourRate = 0.0018;
      sea.hourGoal = 0.33;
    }
    this.enter("rise");
  }

  /** Follow the path to p at height y, leaning the way a whale would. */
  fly(p, y, dt) {
    const { sea } = this;
    const dx = p.x - sea.x;
    const dz = p.z - sea.z;
    const run = Math.hypot(dx, dz);
    const climb = (y - this.alt) / dt;
    if (run > 0.004) {
      const turn = near(Math.atan2(-dx, -dz) - sea.heading) * (1 - Math.exp(-4 * dt));
      sea.heading += turn;
      this.bank = damp(this.bank, clamp((turn / dt) * 0.7, -0.35, 0.35), 1.2, dt);
    }
    this.pitch = damp(this.pitch, clamp(Math.atan2(climb, Math.max(run / dt, 9)), -0.2, 0.4), 1.3, dt);
    sea.x = p.x;
    sea.z = p.z;
    this.alt = y;
    if (sea.roost) Object.assign(sea.roost, { x: p.x, y: y + 1, z: p.z });
  }

  kindle() {
    const id = this.queue.shift();
    const n = this.count - this.queue.length;
    this.lit[id] = 0.001;
    this.sea.sound.chord([n, n + 2, n + 4], 0.08, 0.09);
  }

  glow(dt) {
    let busy = false;
    for (const id in this.lit)
      if (this.lit[id] < 1) {
        this.lit[id] = Math.min(1, this.lit[id] + dt * 0.7);
        busy = true;
      }
    if (busy) this.relight();
  }

  rise(dt, t) {
    const u = Math.min(1, t / this.plot.rise);
    this.climb = u;
    this.fly(this.path.getPoint(u * u * (2 - u)), this.height(u) + Math.sin(t * 0.7) * 0.5 * Math.min(1, t / 3), dt);
    const { sea } = this;
    P.U.uGuest.value.w = Math.max(0, 1 - this.alt / 3);
    if (this.alt < 9 && Math.random() < dt * 14) sea.drop(sea.x + (Math.random() - 0.5) * 7, sea.z + (Math.random() - 0.5) * 9, 0.8);
    if (this.inky) {
      P.U.uVoyage.value = smoothstep(u, 0.2, 0.6);
      P.U.uClear.value = smoothstep(u, 0.1, 0.5);
      this.reveal = smoothstep(u, 0.36, 1) * 0.8;
    } else {
      sea.stars.ground.g.visible = true;
      sea.stars.ground.m.uniforms.uShow.value = 1;
      while (this.queue.length && u > 0.32 + ((this.count - this.queue.length) / this.count) * 0.56) this.kindle();
      this.glow(dt);
      this.reveal = smoothstep(u, 0.62, 1) * 0.5;
    }
    if (u < 1) return;
    sea.sound.whale();
    this.enter("hold");
  }

  hold(dt, t) {
    const { sea } = this;
    this.angle += (dt * 7.5) / Math.hypot(Math.sin(this.angle) * this.ring.x, Math.cos(this.angle) * this.ring.z);
    this.fly(this.onRing(this.angle), this.top + Math.sin(t * 0.7) * 0.5, dt);
    this.reveal = Math.max(this.reveal, this.inky ? 0.8 + 0.2 * Math.min(1, t / 4) : 0.5 + 0.5 * Math.min(1, t / 7));
    // let go, and the view comes back round: from anywhere else the whale is out of the picture
    if (!sea.pointer) {
      this.look.yaw = damp(this.look.yaw, Math.PI * 2 * Math.round(this.look.yaw / (Math.PI * 2)), 0.6, dt);
      this.look.up = damp(this.look.up, 0, 0.6, dt);
    }
    if (t > this.plot.hold) return this.descend();
    if (this.inky) {
      if (t > 3 && !this.told) this.tell();
      return;
    }
    this.glow(dt);
    // the line runs from place to place, a note for every few lights
    const m = sea.stars.ground.m.uniforms.uDraw;
    m.value = clamp((t - 2.5) / 10, 0, 1) * 1.06;
    const note = Math.floor(m.value * 24);
    if (note !== this.note && m.value > 0 && m.value < 1) sea.sound.pluck(3 + (note % 11), 0.07, { len: 4 });
    this.note = note;
    if (t > 13.5 && !this.told) this.tell();
  }

  tell() {
    this.told = true;
    const { sea } = this;
    sea.sound.chord([-5, 0, 4, 7, 9, 12, 14], 0.1, 0.16);
    sea.sound.meow();
    if (this.inky) return; // it needs no words
    sea.on.say?.(this.count < ORDER.length ? "You were sailing around it all along. Some of its lights are still waiting to be found." : "You were sailing around it all along.");
  }

  descend() {
    const { sea } = this;
    const from = V(sea.x, 0, sea.z);
    const dir = V(-Math.sin(sea.heading), 0, -Math.cos(sea.heading));
    // round to the south, then north over open water, to where the voyage began
    this.path = new THREE.CubicBezierCurve3(from, from.clone().addScaledVector(dir, 55), this.home.clone().add(V(0, 0, 150)), this.home.clone());
    this.start = { alt: this.alt, reveal: this.reveal, climb: this.climb };
    const turns = this.look.yaw - near(this.look.yaw); // forget whole turns, without spinning back through them
    this.look.yaw -= turns;
    this.seen.yaw -= turns;
    this.enter("fall");
  }

  fall(dt, t) {
    const { sea } = this;
    const u = Math.min(1, t / this.plot.fall);
    const down = 1 - smoothstep(u, 0, 0.97);
    this.fly(this.path.getPoint(2 * u - u * u), this.start.alt * down, dt);
    this.climb = this.start.climb * down * down;
    this.reveal = this.start.reveal * (1 - smoothstep(u, 0, 0.42));
    this.look.yaw = damp(this.look.yaw, 0, u > 0.5 ? 0.6 : 0, dt);
    this.look.up = damp(this.look.up, 0, u > 0.5 ? 0.6 : 0, dt);
    if (this.inky) {
      P.U.uVoyage.value = Math.min(P.U.uVoyage.value, 1 - smoothstep(u, 0.45, 0.85));
      P.U.uClear.value = Math.min(P.U.uClear.value, 1 - smoothstep(u, 0.15, 0.7));
    } else {
      // the lights let go of the water and climb into the sky, to stay
      const m = sea.stars.ground.m.uniforms;
      const up = smoothstep(u, 0.02, 0.36);
      m.uRise.value = up * up;
      m.uShow.value = 1 - smoothstep(u, 0.16, 0.36);
      sea.stars.fade = Math.max(sea.stars.fade, smoothstep(u, 0.28, 0.5));
    }
    if (u > 0.66 && !this.dawn) {
      this.dawn = true;
      sea.hourRate = 0.025;
      sea.hourGoal = sea.hour > 0.5 ? 1.29 : 0.29;
    }
    if (u < 1) return;
    sea.nudge(-1.6);
    sea.drop(sea.x, sea.z, 2.4);
    sea.sound.whale();
    this.finish();
  }

  /** Back to the ordinary sea. The whale slips away underneath. */
  finish() {
    const { sea } = this;
    if (this.inky) {
      sea.remember({ finished: true, inky: true });
      P.U.uVoyage.value = 0;
      // the paint may still have some way to go. If it never set out, it's everywhere at once
      if (this.poured === undefined) {
        sea.ink = P.U.uFlood.value.w = 0;
        this.stain(1);
      }
      P.U.uClear.value = 0;
    } else {
      sea.remember({ finished: true, sky: true });
      sea.stars.fade = 1;
    }
    sea.stars.ground.g.visible = false;
    sea.roost = null;
    sea.pointer = null;
    this.alt = 0;
    this.from = this.depth;
    this.guest = P.U.uGuest.value.w || (this.from > -5 ? 0.8 : 0);
    if (!this.dawn) {
      sea.hourRate = 0.025;
      sea.hourGoal = sea.hour > 0.3 ? 1.29 : 0.29;
    }
    sea.on.ending?.(false);
    this.enter("farewell");
  }

  farewell(dt, t) {
    const { sea } = this;
    this.pitch = damp(this.pitch, 0, 2, dt);
    this.bank = damp(this.bank, 0, 2, dt);
    this.depth = lerp(this.from, -26, smoothstep(t, 0, 7));
    this.spot ??= [sea.x, sea.z, sea.heading];
    const [x, z, h] = this.spot;
    P.U.uGuest.value.set(x + Math.sin(h) * 3, z + Math.cos(h) * 3, h, this.guest * (1 - smoothstep(t, 1, 6.5)));
    if (t < 13) return;
    if (this.poured !== undefined) this.dry();
    P.U.uStill.value = 0;
    P.U.uGuest.value.w = 0;
    sea.whale.rise = -18;
    sea.hourRate = undefined;
    sea.finale = null;
  }

  // ------------------------------------------------------------------- whale

  /** Puts the whale under the boat. False while it's still off on its own. */
  carry(w) {
    if (this.phase === "hush" || this.phase === "quiet" || (this.phase === "farewell" && this.from < -25)) return false;
    const { sea } = this;
    const [x, z, h] = this.phase === "farewell" && this.spot ? this.spot : [sea.x, sea.z, sea.heading];
    w.rotation.set(this.pitch, h, this.bank);
    w.position.set(0, -2.78, 3).applyEuler(w.rotation);
    w.position.x += x;
    w.position.y += this.alt + this.depth;
    w.position.z += z;
    return true;
  }

  // ------------------------------------------------------------------ camera

  /** Called after the usual camera, whose aim is `goal`; eases away from it and back. */
  film(dt, goal) {
    const { sea } = this;
    const { camera } = sea;
    const flying = this.phase === "rise" || this.phase === "hold" || this.phase === "fall";
    this.weight = clamp(this.weight + (flying || this.phase === "call" ? dt / 5 : -dt / 4), 0, 1);
    // looking about works from the very start of the stillness
    this.seen.yaw = damp(this.seen.yaw, this.busy ? this.look.yaw : 0, this.busy ? 7 : 1.2, dt);
    this.seen.up = damp(this.seen.up, this.busy ? this.look.up : 0, this.busy ? 7 : 1.2, dt);

    const w = smoothstep(this.weight, 0, 1);
    const r = smoothstep(this.reveal, 0, 1);
    const c = this.climb;
    const boat = sea.boat.position;
    // follow the boat at first, then turn to face the places as they light
    const mid = this.centre;
    const facing = Math.atan2(boat.x - mid.x, boat.z - mid.z + 70);
    const want = sea.heading + near(facing - sea.heading) * smoothstep(c, 0.1, 0.4);
    this.pan = damp(this.pan ?? 0, clamp(near(want - this.yaw) * 0.9, -0.36, 0.36), 2, dt);
    this.yaw += this.pan * dt;
    if (r === 0) this.north = Math.PI * 2 * Math.round(this.yaw / (Math.PI * 2));
    this.low = damp(this.low, this.phase === "call" || this.phase === "rise" ? 0.5 : 0.13, 0.7, dt);
    // on the way down, look up: that's where the lights went, or where the sun is
    const { fall, tilt } = this.plot;
    this.gaze = damp(this.gaze ?? 0, this.phase === "fall" ? smoothstep(this.t, fall * 0.3, fall * 0.5) * (1 - smoothstep(this.t, fall * 0.8, fall)) : 0, 1.2, dt);
    // beside the whale, then so far off that it's a small thing going round a large one
    const focus = V(boat.x, boat.y + lerp(1.6, 0, smoothstep(c, 0, 0.3)), boat.z).lerp(this.centre.clone().setZ(this.centre.z + (this.inky ? 2 : 15)), r * (this.inky ? 0.8 : 1)); // leaving room for any words underneath
    const dive = Math.max(0, -this.pitch); // its tail comes up as its nose goes down: stay clear
    const ride = lerp(13, 56, smoothstep(c, 0.02, 0.4)) + dive * 24;
    const dist = (r > 0 ? Math.exp(lerp(Math.log(ride), Math.log(this.far), r)) : ride) * lerp(clamp(sea.zoomed, 0.9, 1.7), clamp(sea.zoomed, 0.9, 1.15), r);
    let yaw = lerp(this.yaw, this.north ?? 0, r);
    // the sky cat goes left of the middle, with the moon beside it, on any shape of screen
    const across = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
    const aim = this.inky ? -SUN_AT + Math.atan(across * 0.2) : -STARS_AT - Math.atan(across * 0.32);
    yaw += near(aim - yaw) * this.gaze + this.seen.yaw;
    const pitch = clamp(lerp(lerp(this.low, 0.86, smoothstep(c, 0.1, 0.6)), tilt, r) + this.seen.up * 0.06, 0.1, 1.5) + dive * 0.55 * (1 - r);
    const eye = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist).add(focus);
    eye.y = Math.max(eye.y, 1.6);
    // and never through the whale
    if (this.phase !== "hush" && this.phase !== "quiet") {
      const whale = sea.whale.position;
      const along = V(0, 0, 1).applyEuler(sea.whale.rotation);
      const spine = whale.clone().addScaledVector(along, clamp(eye.clone().sub(whale).dot(along), -13, 14));
      const off = eye.clone().sub(spine);
      const d = off.length();
      if (d < 8) eye.copy(spine).addScaledVector(off.setY(off.y + 0.5).normalize(), 4 + d / 2);
    }
    // on the way up, hold the whale high in the picture so the places show beneath it
    const lean = smoothstep(c, 0.12, 0.45) * (1 - r) * (1 - this.gaze);
    if (lean > 0.001) {
      const a = focus.clone().sub(eye);
      const b = this.centre.clone().sub(eye);
      const between = a.angleTo(b);
      const half = (camera.fov * Math.PI) / 360;
      const turn = Math.min(between * 0.6, Math.min(half, Math.atan(Math.tan(half) * camera.aspect)) * 0.5) * lean;
      if (between > 0.01) focus.copy(eye).add(a.applyAxisAngle(a.clone().cross(b).normalize(), turn));
    }
    // on the way down, just above level: the cat low in the picture and the stars over it
    focus.y = lerp(focus.y, eye.y + Math.hypot(focus.x - eye.x, focus.z - eye.z) * 0.035, this.gaze);

    if (w < 1) {
      // the ordinary view, turned by any looking about
      const turn = this.seen.yaw * (1 - w);
      const at = camera.position.clone().sub(boat).applyAxisAngle(V(0, 1, 0), turn).add(boat);
      const to = goal.clone().sub(boat).applyAxisAngle(V(0, 1, 0), turn).add(boat);
      at.y = Math.max(1.6, at.y + this.seen.up * 0.5);
      eye.lerpVectors(at, eye, w);
      focus.lerpVectors(to, focus, w);
    }
    camera.position.copy(eye);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
  }
}
