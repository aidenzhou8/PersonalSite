import * as THREE from "three";
import * as P from "./paint";
import * as T from "./things";
import * as K from "./creatures";
import { feeler, stroll } from "./cat";

// Some of the islands are asleep. Each wakes in its own way, stays awake for
// good, and joins in the music. When the first five have, so does the sixth.

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const FIRST = ["falls", "peak", "sheep", "deer", "harp"];
const CLUES = {
  falls: "The cat hears water falling",
  peak: "There's a mountain the cat would like to climb",
  sheep: "Somewhere there are sheep looking up at the clouds",
  deer: "There are hills where the fireflies gather after dark",
  harp: "The wind is humming between some towers",
};

export class Wonders {
  /** `found`: what Sea made for each name in the chart. */
  constructor(sea, found) {
    this.sea = sea;
    this.at = Object.fromEntries(Object.entries(found).map(([id, f]) => [id, f.t]));
    this.rand = T.rng(77);
    this.indoors = 0;
    this.clue = 55;
    this.level = { falls: { level: 0, pan: 0 }, wind: 0 };
    this.makeCave(found.falls);
    this.makePeak(found.peak);
    this.makeFlock(found.sheep);
    this.makeDeer(found.deer);
    this.makeHarp(found.harp);
    this.makeTurtle(found.turtle);
  }

  awake(id) {
    return this.sea.memory.awake.includes(id);
  }

  wake(id, words) {
    const { sea } = this;
    if (words) sea.on.say?.(words);
    if (this.awake(id)) return;
    sea.remember({ awake: [...sea.memory.awake, id] });
    sea.sound.chord([0, 4, 7, 9, 12, 14], 0.1, 0.14);
    this.clue = Math.max(this.clue, sea.time + 80);
    this.stir = sea.time + 14;
  }

  /** From the boat: how far, and which way. */
  to(t) {
    const { sea } = this;
    const dx = sea.wrap(t.x - sea.x);
    const dz = sea.wrap(t.z - sea.z);
    return { dx, dz, d: Math.hypot(dx, dz) };
  }

  update(dt, night) {
    this.awe = 0; // how much there is to look up at
    this.cave(dt, night);
    this.peak(dt, night);
    this.flock(dt);
    this.deer(dt, night);
    this.harp(dt, night);
    this.turtle(dt, night);
    this.hint();
  }

  /** Every so often, if there's something still to find, the cat has an idea about it. */
  hint() {
    const { sea } = this;
    if (sea.time < this.clue || !sea.moved || sea.away || sea.paused || sea.cat.ashore) return;
    this.clue = sea.time + 110;
    const left = FIRST.filter((id) => !this.awake(id)).map((id) => ({ id, ...this.to(this.at[id]) })).sort((a, b) => a.d - b.d);
    if (!left.length || left[0].d < 60) return;
    const { id, dx, dz } = left[0];
    const a = near(Math.atan2(-dx, -dz) - sea.heading);
    sea.on.say?.(`${CLUES[id]}, ${Math.abs(a) < 0.5 ? "straight ahead" : Math.abs(a) > 2.4 ? "somewhere behind you" : a > 0 ? "off to the left" : "off to the right"}.`);
  }

  // ------------------------------------------------- the cave under the falls

  makeCave({ t, isle, falls, solid }) {
    const { sea } = this;
    const { den } = isle;
    this.den = den;
    this.falls = falls;
    this.pictures = P.paintingsMaterial(K.figureTexture(), den);
    const wall = new THREE.Mesh(K.paintingsGeometry(this.rand), this.pictures);
    const [x, z] = den.world(den.s, 0);
    wall.position.set(x, 0, z);
    wall.rotation.y = -isle.stream;
    wall.frustumCulled = false;
    wall.renderOrder = 2;
    const motes = sea.drift(46, () => {
      const a = this.rand() * 6.28;
      const r = Math.sqrt(this.rand()) * den.r * 0.8;
      return [x + Math.cos(a) * r, 0.2, z + Math.sin(a) * r];
    }, P.driftMaterial({ color: "#ffe2a6", rise: true, size: 0.34, height: 8 }));
    this.glowIn = sea.glowSprite(24, "#ffb45e");
    this.glowIn.position.set(x, 4, z);
    t.group.add(wall, motes, this.glowIn);
    this.part = 0;
    this.lit = this.awake("falls") ? 0.35 : 0;
    // the boat may go in: anywhere in the hall or the room, and nowhere else
    const half = den.w - 1.75;
    const wide = den.r - 2.3;
    this.inside = (dx, dz) => {
      const [s, u] = den.local(dx, dz);
      return Math.hypot(s - den.s, u) <= wide + 0.1 || (s >= den.s && s < den.edge - 0.5 && Math.abs(u) <= half + 0.1);
    };
    solid.gate = (dx, dz) => {
      const [s, u] = den.local(dx, dz);
      if (s > den.edge + 3 || s < den.s - den.r) return null;
      const off = Math.hypot(s - den.s, u);
      if (off <= wide || (s >= den.s && Math.abs(u) <= half)) return [dx, dz];
      const hall = [Math.max(s, den.s), clamp(u, -half, half)];
      const room = [den.s + ((s - den.s) * wide) / off, (u * wide) / off];
      const far = (q) => Math.hypot(q[0] - s, q[1] - u);
      const best = far(hall) < far(room) ? hall : room;
      return far(best) > 2.6 ? null : den.world(...best);
    };
  }

  cave(dt, night) {
    const { sea, den } = this;
    const t = this.at.falls;
    const { dx, dz, d } = this.to(t);
    const [s, u] = den.local(-dx, -dz);
    const mouth = Math.hypot(s - den.edge, u);
    const grounded = sea.floating < 0.3 && !sea.away;
    const inside = grounded && d < 40 && this.inside(-dx, -dz);
    this.indoors = damp(this.indoors, inside ? 1 : 0, inside ? 1.6 : 2.4, dt);
    const want = grounded && (inside || (mouth < 30 && s > den.s)) ? 1 : 0;
    if (want && this.part < 0.05 && !this.opened) sea.sound.chord([2, 4, 7, 11], 0.06, 0.2);
    this.opened = want > 0;
    this.part = damp(this.part, want, 0.9, dt);
    const [cx, cz] = den.world(den.s, 0);
    P.U.uDen.value.set(t.group.position.x + cx, t.group.position.z + cz, grounded ? den.r : 0, den.edge - den.s);
    P.U.uDenWay.value.set(den.ca, den.sa, den.w);
    const f = this.falls.material.uniforms;
    f.uPart.value = this.part;
    const woken = this.awake("falls");
    f.uGlow.value = damp(f.uGlow.value, woken ? 1 : 0, 0.5, dt);
    this.lit = damp(this.lit, inside ? 1 : woken ? 0.4 : 0, inside ? 0.33 : 0.2, dt);
    this.pictures.uniforms.uWake.value = this.lit;
    this.glowIn.material.opacity = this.lit * (0.16 + 0.03 * Math.sin(sea.time * 1.7)) * sea.seen(t.group);
    if (inside && this.lit > 0.72 && !this.shown) {
      this.shown = true;
      this.wake("falls", "Somebody painted you here, a long time ago.");
    }
    if (!inside && d > 60) this.shown = false;
    // the ending can't start in here
    if (sea.finale?.busy && d < 40 && this.inside(-dx, -dz)) {
      const [x, z] = den.world(s + dt * 5, damp(u, 0, 1, dt));
      sea.x += x + dx;
      sea.z += z + dz;
    }
    const pan = (dx * Math.cos(sea.camYaw) - dz * Math.sin(sea.camYaw)) / Math.max(d, 14);
    this.level.falls = { level: sea.away ? 0 : smoothstep(150 - mouth, 0, 146) ** 1.6 * (1 - this.indoors * 0.55), pan: clamp(pan * 0.8, -1, 1) };
  }

  /** How high the camera may go. */
  /** In the cave we look in through the wall, which can't be seen from behind. */
  behind(x, z) {
    const t = this.at.falls;
    return this.indoors > 0.4 && Math.hypot(this.sea.wrap(x - t.x), this.sea.wrap(z - t.z)) < this.den.edge - 2;
  }

  ceiling(tall) {
    return this.indoors > 0.02 ? lerp(tall, Math.min(tall, 5.6), Math.min(1, this.indoors * 1.6)) : tall;
  }

  // ---------------------------------------------------------- the mountaintop

  makePeak({ t, isle, tops }) {
    const { sea } = this;
    const feel = feeler(tops.ground);
    const p = tops.ground.attributes.position;
    let top = V(0, -9, 0);
    for (let k = 0; k < p.count; k++) if (p.getY(k) > top.y) top = V().fromBufferAttribute(p, k);
    this.top = top;
    let trail;
    t.shore = {
      follow: true,
      route: (boat) => {
        trail ??= trailTo(isle, top);
        const a = Math.atan2(boat.z, boat.x);
        let r = Math.hypot(boat.x, boat.z);
        while (r > 2 && isle.height(Math.cos(a) * r, Math.sin(a) * r) < 1.1) r -= 0.3;
        const way = trail(Math.cos(a) * r, Math.sin(a) * r);
        if (!way) return null;
        const land = V(Math.cos(a) * r, feel.y(Math.cos(a) * r, Math.sin(a) * r), Math.sin(a) * r);
        return [{ p: land, leap: true }, ...way.map(([x, z]) => ({ p: V(x, feel.y(x, z) + 0.02, z), brisk: true })), { p: top.clone(), brisk: true }];
      },
      arrive: () => (this.call = 0),
      leave: () => (this.call = null),
      stay: (cat, dt) => cat.face(this.elder.visible ? Math.atan2(cat.world.x - this.elder.position.x, cat.world.z - this.elder.position.z) : cat.yaw, dt),
    };
    this.clouds = new THREE.Mesh(K.cloudsGeometry(), P.cloudsMaterial());
    this.clouds.frustumCulled = false;
    this.clouds.renderOrder = 4;
    this.clouds.visible = false;
    sea.scene.add(this.clouds);
    this.elder = sea.mesh(K.whiten(T.whaleGeometry()), P.gouache({ swim: true, cloud: 0.45 }));
    this.elder.rotation.order = "YXZ";
    this.elder.scale.setScalar(1.7);
    this.elder.visible = false;
    this.elder.frustumCulled = false;
    sea.scene.add(this.elder);
    this.call = null;
  }

  peak(dt, night) {
    const { sea } = this;
    const { cat } = sea;
    const t = this.at.peak;
    const eye = sea.camera.position.y;
    const up = sea.away ? 0 : smoothstep(eye, 31, 50) * (sea.follow > 0.02 || this.clouds.visible ? 1 : 0);
    const m = this.clouds.material.uniforms.uShow;
    m.value = damp(m.value, up, 1.6, dt);
    this.clouds.visible = m.value > 0.01;
    if (this.clouds.visible) this.clouds.position.set(sea.camera.position.x, 25 + (sea.floating > 0.02 ? 22 * sea.floating : 0), sea.camera.position.z);
    this.level.wind = sea.away ? 0 : smoothstep(cat.world.y, 14, 60) * (sea.follow ?? 0) * 0.5;

    // it calls; there's a silence; and something answers
    if (this.call !== null) {
      const was = this.call;
      this.call += dt;
      const at = (s) => was < s && this.call >= s;
      if (at(1.6)) {
        cat.pet = 1;
        sea.sound.meow();
      }
      for (const [s, vol] of [[2.5, 0.024], [3.3, 0.011]]) if (at(s) && sea.sound.on) sea.sound.slide(520, 800, 0.5, vol, "triangle");
      if (at(5.6)) {
        sea.sound.slide(58, 104, 6, 0.16);
        sea.sound.slide(116, 208, 5.6, 0.05);
      }
      if (at(7)) this.rise();
      if (at(16)) this.wake("peak", "It has been waiting for someone to call.");
    }
    // after that, some evenings, you can see it from the water
    if (this.awake("peak") && !this.elder.visible && !sea.away && this.to(t).d < 190 && sea.time > (this.again ?? 25)) this.rise();
    if (this.elder.visible) this.swim(dt, t);
  }

  /** Up out of the clouds, past the summit, and down into them again. */
  rise() {
    const { sea } = this;
    const yaw = sea.camYaw + (sea.turned ?? 0);
    this.arc = { k: 0, a: Math.atan2(-Math.cos(yaw), -Math.sin(yaw)) };
    this.elder.visible = true;
  }

  swim(dt, t) {
    const { sea, elder, arc } = this;
    arc.k += dt / 30;
    const place = (k) => {
      const a = arc.a + (k - 0.42) * 3.5;
      const r = 38 + 16 * Math.abs(k - 0.45);
      return V(this.top.x + Math.cos(a) * r, this.top.y - 58 + 64 * Math.sin(Math.PI * clamp(k, 0, 1)) ** 0.8, this.top.z + Math.sin(a) * r);
    };
    const p = place(arc.k);
    const v = place(arc.k + 0.01).sub(p);
    elder.position.copy(p).add(t.group.position);
    elder.rotation.set(Math.atan2(v.y, Math.hypot(v.x, v.z)) * 0.8, Math.atan2(-v.x, -v.z), -0.2);
    elder.scale.setScalar(1.7 * smoothstep(arc.k, 0, 0.05) * smoothstep(1 - arc.k, 0, 0.05) + 0.001);
    if (arc.k < 1) return;
    elder.visible = false;
    this.again = sea.time + 70 + Math.random() * 60;
    if (this.call !== null) this.call = 4.4; // stay, and it comes round again
  }

  // ----------------------------------------------------------------- the sheep

  makeFlock({ t, isle }) {
    const { sea, rand } = this;
    const { turn, R, long } = isle;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const spot = (u, v) => V(u * c - v * s, 0, u * s + v * c);
    const geo = K.sheepGeometry();
    const wooly = P.gouache({ cloud: 0.8 });
    this.sheep = Array.from({ length: 7 }, (_, k) => {
      const across = (k - 3) * 1.55;
      const home = spot((rand() - 0.35) * R * long * 0.8, across * 1.5 + rand());
      // the last place on this line with ground under it
      let u = 0;
      while (isle.coast(...pair(spot(u, across))) > 1.5) u += 0.2;
      const brink = spot(u, across);
      const g = new THREE.Group();
      g.rotation.order = "YXZ";
      const wool = sea.mesh(geo.wool, wooly);
      const face = sea.mesh(geo.face);
      const legs = sea.mesh(geo.legs);
      g.add(wool, face, legs);
      sea.scene.add(g);
      return { k, g, wool, face, legs, home, brink, state: "graze", at: home.clone(), v: V(), up: 0, yaw: rand() * 6.28, graze: rand() * 9, lag: k * 0.75 + rand() * 0.3 };
    });
    this.meadow = isle;
    const { shore } = t;
    const stay = shore.stay;
    shore.stay = (cat, dt) => {
      if (this.sheep.every((q) => q.state === "sky")) return stay(cat, dt);
      cat.pose = "stand";
      const q = this.sheep.find((o) => o.state !== "sky").g.position;
      cat.face(Math.atan2(cat.world.x - q.x, cat.world.z - q.z), dt);
      if (cat.since > 1.4 && !this.leaving) {
        this.leaving = sea.time;
        sea.sound.baa(1);
      }
    };
    const { arrive } = shore;
    shore.arrive = (cat) => {
      arrive(cat);
      if (this.sheep.some((q) => q.state !== "sky")) cat.pose = "stand";
    };
    if (this.awake("sheep"))
      for (const q of this.sheep) {
        q.state = "sky";
        q.up = 1;
        q.at.set(sea.x + (rand() - 0.5) * 60, 14 + rand() * 9, sea.z + 40 + rand() * 30);
      }
  }

  flock(dt) {
    const { sea, meadow } = this;
    const base = this.at.sheep.group.position;
    const time = sea.time;
    const far = this.to(this.at.sheep).d;
    // under the cliff there's no way ashore, so it calls up to them instead
    const waiting = !this.leaving && far < 46 && sea.cat.state === "aboard" && Math.abs(sea.speed) < 1.6 && !sea.away && !sea.paused && this.sheep.some((q) => q.state === "graze");
    this.patience = waiting ? (this.patience ?? 0) + dt : 0;
    if (this.patience > 3.4) {
      this.leaving = time + 0.6;
      sea.sound.meow();
      sea.sound.baa(1);
    }
    this.hide = damp(this.hide ?? 0, sea.away || this.indoors > 0.5 ? 1 : 0, 1.4, dt);
    for (const q of this.sheep) {
      const { g } = q;
      let pitch = 0;
      let step = 0;
      if (q.state === "graze") {
        q.at.y = meadow.height(q.at.x, q.at.z);
        if (Math.sin(time * 0.13 + q.graze) > 0.96) q.yaw += dt * 0.5;
        pitch = -0.1 - 0.16 * smoothstep(Math.sin(time * 0.5 + q.graze), -0.2, 0.3);
        if (far < 60 && Math.random() < dt * 0.02) sea.sound.baa(0.9 + Math.random() * 0.4, 0.05 * (1 - far / 60));
        if (this.leaving && time > this.leaving + 0.8 + q.lag) q.state = "run";
      } else if (q.state === "run") {
        const to = q.brink.clone().sub(q.at).setY(0);
        const left = to.length();
        q.v.x = damp(q.v.x, (to.x / (left || 1)) * 7, 4, dt);
        q.v.z = damp(q.v.z, (to.z / (left || 1)) * 7, 4, dt);
        q.at.x += q.v.x * dt;
        q.at.z += q.v.z * dt;
        step = Math.abs(Math.sin(time * 9 + q.k));
        q.at.y = meadow.height(q.at.x, q.at.z) + step * 0.5;
        q.yaw += near(Math.atan2(-q.v.x, -q.v.z) - q.yaw) * (1 - Math.exp(-8 * dt));
        if (left < 0.9 || meadow.coast(q.at.x, q.at.z) < 1.2) {
          // and over
          q.state = "sky";
          q.at.add(base);
          q.v.set(q.v.x * 1.15, 7.5, q.v.z * 1.15);
          sea.sound.baa(1.1 + q.k * 0.07, 0.05);
          sea.sound.pluck(q.k + 4, 0.09, { len: 4 });
          if (this.sheep.every((o) => o.state === "sky")) this.wake("sheep", "So that's where clouds come from.");
        }
      } else {
        q.up = Math.min(1, q.up + dt * 0.3);
        // loosely about the boat, each at its own height, in no hurry
        const a = time * 0.035 + (q.k / 7) * 6.283;
        const r = 15 + (q.k % 3) * 6;
        const ahead = sea.moved ? 9 : -55; // not across the title
        const goal = V(sea.x + Math.cos(a) * r - Math.sin(sea.heading) * ahead, 13.5 + ((q.k * 3) % 7) * 1.5 + Math.sin(time * 0.4 + q.k * 2) * 0.9, sea.z + Math.sin(a) * r - Math.cos(sea.heading) * ahead);
        goal.y = Math.max(goal.y, sea.terrainAt(q.at.x, q.at.z) + 3);
        const pull = goal.sub(q.at);
        const len = pull.length();
        if (len > 260) q.at.add(pull); // left behind by a turn of the world
        pull.multiplyScalar(Math.min(0.42, 15 / (len || 1)));
        const ease = q.up < 0.5 ? 0.5 : 0.8;
        q.v.x = damp(q.v.x, pull.x, ease, dt);
        q.v.z = damp(q.v.z, pull.z, ease, dt);
        q.v.y = damp(q.v.y, pull.y, q.up < 0.5 ? 1.1 : 0.7, dt);
        q.at.addScaledVector(q.v, dt);
        if (Math.hypot(q.v.x, q.v.z) > 0.6) q.yaw += near(Math.atan2(-q.v.x, -q.v.z) - q.yaw) * (1 - Math.exp(-1.2 * dt));
        pitch = clamp(q.v.y * 0.04, -0.25, 0.5) * (1 - q.up * 0.6);
      }
      const land = q.state !== "sky";
      g.visible = land ? far < 250 : this.hide < 0.98;
      if (!g.visible) continue;
      g.position.copy(q.at);
      if (land) g.position.add(base).setY(base.y + q.at.y + 0.68);
      g.rotation.set(pitch, q.yaw, Math.sin(time * 0.7 + q.k) * 0.06 * q.up);
      // the wool goes on growing until there's hardly any sheep in it
      const big = q.up * q.up * (3 - 2 * q.up);
      g.scale.setScalar(land ? 1.12 : 1.12 * (1 - this.hide));
      const puff = 1 + 0.05 * Math.sin(time * 0.9 + q.k * 1.7);
      q.wool.scale.set(1 + big * 2.7 * puff, 1 + big * 1.35, 1 + big * 2.1 * puff);
      q.face.position.set(0, big * 0.1, -big * 0.85);
      q.legs.scale.set(1 + big, 1 - big * 0.35 - step * 0.2, 1 + big);
      q.legs.position.y = -big * 0.35;
    }
  }

  // ------------------------------------------------------------------ the deer

  makeDeer({ t, isle }) {
    const { sea, rand } = this;
    const mat = P.deerMaterial();
    const home = () => {
      const a = rand() * 6.28;
      const r = Math.sqrt(rand()) * isle.R * 1.1;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      return [x, Math.max(0.6, isle.height(x, z)) + 0.6 + rand() * 2.4, z];
    };
    this.stag = new THREE.Points(K.deerGeometry(3600, home, rand), mat);
    this.stag.frustumCulled = false;
    this.stag.visible = false;
    sea.drifts.push(mat);
    sea.scene.add(this.stag);
    this.hoof = { x: 0, z: 0, yaw: 0, v: 0, walk: 0, form: 0, fade: 0, wait: 0, y: 0 };
  }

  deer(dt, night) {
    const { sea, stag, hoof: h } = this;
    const t = this.at.deer;
    const { d } = this.to(t);
    const dark = night > 0.62 && !sea.away;
    const u = stag.material.uniforms;
    // how much of the view there is to either side: not much, on a phone
    const wide = Math.min(1, Math.atan(Math.tan((sea.fov * Math.PI) / 360) * sea.camera.aspect) / 0.6);
    if (!dark && d < 46 && !this.awake("deer") && !this.told && sea.cat.state !== "going" && !sea.away) {
      this.told = true;
      sea.on.say?.("The grass here is full of fireflies, asleep. Come back after dark.");
    }
    if (!stag.visible) {
      const known = this.awake("deer");
      if (!dark || (!known && d > 58)) return;
      stag.visible = true;
      Object.assign(h, { form: 0, fade: 0, v: 0, wait: known && d > 58 ? 0 : 2.2 });
      if (known && d > 58) {
        // it comes to find you
        const a = sea.heading + 0.45 * wide;
        [h.x, h.z] = [sea.x - Math.sin(a) * 66, sea.z - Math.cos(a) * 66];
        h.yaw = sea.heading - 0.5;
        h.home = null;
      } else {
        // it takes shape out on the water, wherever there's room for it in the view
        const hill = [sea.x + sea.wrap(t.x - sea.x), sea.z + sea.wrap(t.z - sea.z)];
        const open = [0.42, -0.42, 0.26, -0.26, 0.55, -0.55, 0].flatMap((a) => [46, 38, 54].map((r) => {
          const w = sea.camYaw + a * wide;
          const x = sea.x - Math.sin(w) * r;
          const z = sea.z - Math.cos(w) * r;
          const land = Math.max(0, ...[[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]].map(([i, j]) => sea.terrainAt(x + i, z + j)));
          return { a, x, z, cost: Math.min(land, 6) + Math.abs(r - 46) * 0.05 + Math.abs(Math.abs(a) - 0.42) * 2 + Math.hypot(x - hill[0], z - hill[1]) * 0.015 };
        })).sort((p, q) => p.cost - q.cost)[0];
        [h.x, h.z] = [open.x, open.z];
        h.side = open.a < 0 ? -1 : 1;
        h.yaw = sea.camYaw - h.side * 1.15;
        h.home = hill;
      }
    }
    h.fade = damp(h.fade, dark ? 1 : 0, dark ? 0.9 : 0.6, dt);
    if (h.wait > 0) h.wait -= dt;
    else {
      const was = h.form;
      h.form = clamp(h.form + (dark ? dt / 6.5 : -dt / 7), 0, 1);
      if (was < 0.12 && h.form >= 0.12) sea.sound.chord([5, 7, 9, 10, 12, 14, 15], 0.07, 0.55);
      if (was < 1 && h.form >= 1) this.wake("deer", this.awake("deer") ? null : "It will walk with you until morning.");
    }
    if (!dark && h.form <= 0.02 && h.fade < 0.03) {
      stag.visible = false;
      return;
    }
    // it keeps to one side of you, a little ahead, and never hurries
    const side = h.side ?? (h.side = 1);
    const fx = -Math.sin(sea.heading);
    const fz = -Math.cos(sea.heading);
    const gx = sea.x + fx * 48 + fz * 24 * wide * side - h.x;
    const gz = sea.z + fz * 48 - fx * 24 * wide * side - h.z;
    const left = Math.hypot(gx, gz);
    if (left > 270) [h.x, h.z] = [h.x + gx, h.z + gz];
    const go = h.form >= 1 && left > 9 ? clamp((left - 9) * 0.42, 1.8, 15) : 0;
    h.v = damp(h.v, go, 0.7, dt);
    if (go) h.yaw += clamp(near(Math.atan2(-gx, -gz) - h.yaw), -0.5, 0.5) * dt;
    h.x -= Math.sin(h.yaw) * h.v * dt;
    h.z -= Math.cos(h.yaw) * h.v * dt;
    const old = h.walk;
    h.walk += (h.v * dt * 6.2832) / 13.4;
    h.y = damp(h.y, Math.max(0, sea.terrainAt(h.x, h.z)), 1.4, dt);
    // wherever a hoof comes down there's a ring on the water, and a note
    if (h.v > 0.5)
      [[-0.9, 0, 2.7], [0.9, Math.PI, 2.7], [-1, Math.PI * 1.45, -3], [1, Math.PI * 0.45, -3]].forEach(([x, phase, z], k) => {
        const turn = (w) => Math.floor((w + phase - Math.PI / 2) / (Math.PI * 2));
        if (turn(h.walk) === turn(old) || h.y > 0.6) return;
        const s = Math.sin(h.yaw);
        const c = Math.cos(h.yaw);
        const f = z + 3.2;
        sea.drop(h.x - s * f + c * x, h.z - c * f - s * x, 1.3);
        sea.sound.pluck([9, 12, 10, 14][k] + (Math.floor(h.walk / 12.57) % 2), 0.05 * clamp(1.4 - left / 80, 0.3, 1), { len: 3, bright: 0.4 });
      });
    stag.position.set(h.x, h.y, h.z);
    stag.rotation.y = h.yaw;
    // they go home to the hill if it's near, and otherwise into the air around him
    const back = h.home && Math.hypot(h.home[0] - h.x, h.home[1] - h.z) < 110;
    u.uHome.value.set(back ? h.home[0] - h.x : 0, -h.y, back ? h.home[1] - h.z : 0, h.yaw);
    this.awe = Math.max(this.awe, left < 90 && h.fade > 0.2 ? smoothstep(h.form, 0.05, 0.5) * (h.v > 6 ? 0.6 : 1) : 0);
    u.uForm.value = h.form;
    u.uFade.value = h.fade * (0.75 + 0.25 * night);
    u.uWalk.value = h.walk;
    u.uStep.value = clamp(h.v / 2.6, 0, 1);
  }

  // ------------------------------------------------------------------ the harp

  makeHarp({ t, spec }) {
    const { sea } = this;
    const [a, b, c, d] = spec.pillars;
    const lines = [];
    this.spans = [];
    let step = 0;
    for (const [p, q, ys, zs] of [
      [a, c, [5, 10, 16], [4.4, 8.6, 13]], [a, d, [6, 12, 19], [5, 9.5, 15]], [a, b, [5.5, 13, 21], [4.6, 11, 19]],
      [b, c, [7, 15, 24], [5, 10, 15.5]], [b, d, [6, 13, 22], [5, 10, 16]],
    ]) {
      this.spans.push({ a: [p[0], p[1]], b: [q[0], q[1]], ids: ys.map((_, k) => lines.length + k), step });
      ys.forEach((y, k) => lines.push([V(p[0], y, p[1]), V(q[0], zs[k], q[1])]));
      step += 2;
    }
    this.strings = new THREE.Mesh(K.stringsGeometry(lines), P.stringsMaterial(lines.length));
    this.strings.frustumCulled = false;
    this.strings.renderOrder = 3;
    t.group.add(this.strings);
    this.played = new Set();
    // cranes, folded from the same paper as the boat
    const wl = T.wingGeometry(-1);
    const wr = T.wingGeometry(1);
    this.cranes = Array.from({ length: 10 }, (_, k) => {
      const g = new THREE.Group();
      const l = sea.mesh(wl);
      const r = sea.mesh(wr);
      g.add(l, r);
      g.scale.setScalar(0.001);
      t.group.add(g);
      return { g, l, r, k };
    });
    this.out = this.awake("harp") ? 1 : 0;
  }

  /** Has the boat just sailed under this span? */
  crossed({ a, b }, x0, z0, x1, z1) {
    const side = (x, z) => (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
    if (side(x0, z0) * side(x1, z1) >= 0) return false;
    const u = ((x1 - a[0]) * (b[0] - a[0]) + (z1 - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2);
    return u > 0 && u < 1;
  }

  harp(dt, night) {
    const { sea } = this;
    const t = this.at.harp;
    const { dx, dz, d } = this.to(t);
    const u = this.strings.material.uniforms;
    const ring = u.uRing.value;
    for (let k = 0; k < ring.length; k++) ring[k] *= Math.exp(-dt * 0.9);
    const woken = this.awake("harp");
    u.uShow.value = damp(u.uShow.value, woken ? 1 : 0.5, 0.6, dt);
    this.out = damp(this.out, woken ? 1 : 0, 0.35, dt);
    const old = this.was;
    this.was = [-dx, -dz];
    if (d < 70 && old && Math.hypot(old[0] + dx, old[1] + dz) < 4 && !sea.away)
      for (const s of this.spans) {
        if (!this.crossed(s, ...old, -dx, -dz)) continue;
        s.ids.forEach((id, k) => {
          ring[id] = 1;
          sea.sound.twang(s.step + [0, 2, 4][k], 0.1, k * 0.09);
          sea.sound.twang(s.step + [5, 7, 9][k], 0.05, 0.3 + k * 0.09);
        });
        sea.drop(sea.x, sea.z, 1.8);
        if (this.played.has(s)) continue;
        this.played.add(s);
        if (this.played.size === 3) this.wake("harp", "The towers remember their tune now.");
        else if (!woken && this.played.size < 3) sea.on.say?.(this.played.size === 1 ? "The strings are still in tune. Try another gap." : "One more.");
      }
    // when nobody's playing, the wind does
    if (d < 120 && Math.random() < dt * (woken ? 0.9 : 0.4)) {
      const k = Math.floor(Math.random() * ring.length);
      ring[k] = Math.max(ring[k], 0.35);
      if (d < 90) sea.sound.twang(Math.floor(k / 3) * 2 + (k % 3) * 2, 0.028 * (1 - d / 90));
    }
    if (woken) this.awe = Math.max(this.awe, 0.7 * (1 - smoothstep(d, 60, 80)));
    if (this.out < 0.01 || d > 260) return;
    const { time } = sea;
    for (const { g, l, r, k } of this.cranes) {
      const a = time * (0.16 + (k % 3) * 0.02) + k * 0.63;
      // some above the towers, some low and wide around them
      const low = k % 2;
      const R = low ? 34 + (k % 3) * 4 : 13 + (k % 4) * 4.5;
      const y = (low ? 9 + (k % 5) * 3 : 28 + (k % 5) * 5) + Math.sin(time * 0.5 + k * 1.9) * 2.6;
      g.position.set(4 + Math.cos(a) * R * this.out, lerp(34, y, this.out), 2 + Math.sin(a) * R * this.out);
      g.rotation.set(0, -a - Math.PI, 0.22);
      g.scale.setScalar(3.4 * smoothstep(this.out, 0, 0.4));
      const f = Math.sin(time * 3.4 + k * 1.3) * 0.5 * (0.5 + 0.5 * Math.sin(time * 0.5 + k)) + 0.16;
      l.rotation.z = -f;
      r.rotation.z = f;
    }
  }

  // ---------------------------------------------------------------- the turtle

  makeTurtle({ t, isle, solid }) {
    const { sea } = this;
    const R = isle.R;
    const geo = K.turtleGeometry(R);
    const g = new THREE.Group();
    const part = (name, x, y, z, flip = 1) => {
      const m = sea.mesh(geo[name]);
      const o = new THREE.Group();
      m.scale.x = flip;
      o.add(m);
      o.position.set(x, y, z);
      g.add(o);
      return o;
    };
    part("rim", 0, 0, 0);
    this.head = part("head", 0, -4.6, -R * 1.36);
    this.head.rotation.order = "YXZ";
    this.lids = [-1, 1].map((s) => {
      const m = sea.mesh(geo.lid);
      m.position.set(s * 1.34, 1, -1.95);
      this.head.add(m);
      return m;
    });
    this.fins = [part("fore", R * 0.92, -1.5, -R * 0.72), part("fore", -R * 0.92, -1.5, -R * 0.72, -1), part("hind", R * 0.8, -1.5, R * 1.02), part("hind", -R * 0.8, -1.5, R * 1.02, -1)];
    g.visible = false;
    t.group.add(g);
    this.beast = { g, t, solid, small: solid.r, wide: R * 1.52, up: this.awake("turtle") ? 1 : 0, open: this.awake("turtle") ? 1 : 0, yaw: 0, v: 0, beat: 0, next: 0 };
    const { route, stay } = t.shore;
    t.shore.route = (boat) => route(boat);
    t.shore.stay = (cat, dt) => {
      if (this.beast.open < 1) return stay(cat, dt);
      cat.pose = null;
      cat.face(0, dt); // looking where it's going
    };
    t.shore.leave = () => (this.beast.tow = null);
  }

  turtle(dt) {
    const { sea, beast: b } = this;
    const { t } = b;
    const { d } = this.to(t);
    if (b.up === 0 && !b.waking) {
      if (!FIRST.every((id) => this.awake(id)) || sea.time < (this.stir ?? 0) || sea.away || sea.cat.state !== "aboard" || sea.floating > 0.1) return;
      // the others are up. From wherever you are, you feel it
      if (!this.felt) {
        this.felt = true;
        sea.sound.slide(41, 52, 7, 0.2);
        sea.nudge(1.6);
        sea.on.say?.("Something large has just woken up. One of the islands by where you started isn't quite where it was.");
      }
      if (d > 62) return;
      b.waking = 0.001;
      sea.sound.slide(49, 74, 8, 0.18);
    }
    b.g.visible = true;
    if (b.open < 1) {
      b.waking += dt;
      b.up = smoothstep(b.waking, 0.5, 8);
      b.open = smoothstep(b.waking, 7.5, 9);
      if (Math.random() < dt * 9) {
        const a = Math.random() * 6.28;
        sea.drop(t.group.position.x + Math.cos(a) * 11, t.group.position.z + Math.sin(a) * 11, 1.8);
      }
      if (b.open >= 1) {
        this.wake("turtle", "It was never an island. Let the cat ashore, and it will take you somewhere.");
        sea.sound.chord([-5, 0, 2, 5, 7, 10, 12, 15], 0.12, 0.24);
      }
    }
    b.solid.r = lerp(b.small, b.wide, b.up); // the shell reaches further than the grass did
    t.rise = b.up * 1.35 + Math.sin(sea.time * 0.8) * 0.12 * b.up;
    if (b.open === 1 && !sea.away) this.wander(dt, b, d);
    // blinks, breathes, looks about; the flippers row
    const { time } = sea;
    const blink = Math.sin(time * 0.61) > 0.995 || Math.sin(time * 0.37 + 2) > 0.996 ? 1 : 0;
    const shut = Math.max(1 - b.open, blink);
    this.blink = damp(this.blink ?? 1, shut, 14, dt);
    for (const m of this.lids) m.scale.set(1, lerp(0.42, 1, this.blink), 1).multiplyScalar(lerp(0.96, 1.04, this.blink)), (m.position.y = lerp(1.42, 1, this.blink));
    this.head.position.y = lerp(-4.6, 0.55, b.up) + Math.sin(time * 0.8 + 0.8) * 0.16;
    const eye = b.tow ? 0 : clamp(near(Math.atan2(t.group.position.x - sea.x, t.group.position.z - sea.z) - b.yaw), -0.6, 0.6);
    this.head.rotation.y = damp(this.head.rotation.y, eye * (d < 60 ? 1 : 0) + Math.sin(time * 0.23) * 0.12, 0.8, dt);
    this.head.rotation.x = 0.06 + Math.sin(time * 0.8) * 0.03;
    b.beat += dt * (0.5 + b.v * 0.34);
    this.fins.forEach((f, k) => {
      const s = k % 2 ? -1 : 1;
      const w = Math.sin(b.beat - (k > 1 ? 1.2 : 0));
      f.rotation.set(Math.cos(b.beat) * 0.25, s * (w * 0.42 - 0.1), s * (w * 0.2 - 0.08));
    });
  }

  /** It goes round and about, never far away. With the cat on its back, it takes you with it. */
  wander(dt, b, d) {
    const { sea } = this;
    const { t } = b;
    const riding = sea.cat.state === "there" && sea.cat.thing === t;
    if (riding && !b.tow) {
      const p = t.group.worldToLocal(sea.boat.position.clone());
      b.tow = { x: p.x, z: p.z, turn: near(sea.heading - b.yaw) };
      const places = [...sea.bottles.filter((q) => !q.read).map((q) => q.t), ...Object.values(sea.marks)];
      const seen = (b.been ||= new Set());
      const next = places.filter((q) => !seen.has(q)).sort((x, y) => this.to(x).d - this.to(y).d);
      b.goal = next.find((q) => this.to(q).d > 55) ?? next[0];
      if (!b.goal) seen.clear();
      sea.sound.slide(62, 88, 4, 0.12);
      if (!this.rode) sea.on.say?.("Rest. It knows the way.");
      this.rode = true;
    }
    const pos = [t.x, t.z];
    let gx;
    let gz;
    if (b.tow && b.goal) {
      gx = sea.wrap(b.goal.x - t.x);
      gz = sea.wrap(b.goal.z - t.z);
      if (Math.hypot(gx, gz) < 34) {
        b.been.add(b.goal);
        b.goal = null;
        b.rest = sea.time + 14;
      }
    }
    if (!b.tow || !b.goal) {
      // a slow circle about the boat
      const a = Math.atan2(sea.wrap(t.z - sea.z), sea.wrap(t.x - sea.x)) + 0.35;
      gx = sea.wrap(sea.x + Math.cos(a) * 44 - t.x);
      gz = sea.wrap(sea.z + Math.sin(a) * 44 - t.z);
      if (b.tow) {
        gx = gz = 0;
        if (sea.time > (b.rest ?? 0)) b.tow = null; // and, after a while, on to the next
      }
    }
    // round things, not through them
    const len = Math.hypot(gx, gz) || 1;
    let wx = gx / len;
    let wz = gz / len;
    let tight = 1;
    for (const s of sea.solids) {
      if (s.thing === t) continue;
      const dx = sea.wrap(t.x - s.thing.x - s.dx);
      const dz = sea.wrap(t.z - s.thing.z - s.dz);
      const gap = Math.hypot(dx, dz) - s.r - (b.tow ? 19 : 15);
      if (gap > 15) continue;
      const k = (1 - Math.max(-0.6, gap) / 15) ** 2 * 1.5;
      const m = Math.hypot(dx, dz) || 1;
      const way = Math.sign(dx * wz - dz * wx) || 1;
      wx += ((dx / m) * 1.1 + (dz / m) * 0.8 * -way) * k;
      wz += ((dz / m) * 1.1 - (dx / m) * 0.8 * -way) * k;
      if (gap < 0) tight = 0.6;
    }
    const near_ = !b.tow && d < 24 && sea.cat.state !== "aboard"; // holds still to be boarded
    const waits = !b.tow && d < 21;
    const pace = near_ || waits || (gx === 0 && gz === 0) ? 0 : b.tow ? 7.2 : clamp(len * 0.12, 1.2, 4.2);
    b.v = damp(b.v, pace * tight, 0.5, dt);
    if (pace) b.yaw += clamp(near(Math.atan2(-wx, -wz) - b.yaw) * 0.8, -0.34, 0.34) * dt;
    t.x -= Math.sin(b.yaw) * b.v * dt;
    t.z -= Math.cos(b.yaw) * b.v * dt;
    // never up against anything, with room for the boat when there's one alongside
    for (const s of sea.solids) {
      if (s.thing === t) continue;
      const dx = sea.wrap(t.x - s.thing.x - s.dx);
      const dz = sea.wrap(t.z - s.thing.z - s.dz);
      const m = Math.hypot(dx, dz) || 1;
      const short = s.r + (b.tow ? 17.5 : 13.5) - m;
      if (short <= 0) continue;
      const k = Math.min(short, dt * (1.5 + short)) / m;
      t.x += dx * k;
      t.z += dz * k;
    }
    t.group.rotation.y = b.yaw;
    if (b.v > 0.8 && Math.random() < dt * b.v * 0.7) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const c = Math.cos(b.yaw);
      const s = Math.sin(b.yaw);
      sea.drop(t.group.position.x + c * side * 11 + s * 4, t.group.position.z - s * side * 11 + c * 4, 1.2);
    }
    if (!b.tow) return;
    // the boat goes along beside it
    const c = Math.cos(b.yaw);
    const s = Math.sin(b.yaw);
    if (!riding) return;
    sea.x += t.x - pos[0] + (b.tow.x * c + b.tow.z * s) - sea.wrap(sea.x - pos[0]);
    sea.z += t.z - pos[1] + (-b.tow.x * s + b.tow.z * c) - sea.wrap(sea.z - pos[1]);
    b.tow.turn = damp(b.tow.turn, 0, 0.25, dt);
    const turn = near(b.yaw + b.tow.turn - sea.heading) * (1 - Math.exp(-2 * dt));
    sea.heading += turn;
    sea.camYaw += turn * 0.6;
  }
}

const pair = (p) => [p.x, p.z];

/**
 * The way up. Works outward from the top over a grid, counting steep ground as
 * long, so that what's left is a path a cat would take. Returns the path from anywhere.
 */
function trailTo(isle, top) {
  const S = 1.4;
  const n = Math.ceil((isle.R * 1.4) / S);
  const N = n * 2 + 1;
  const h = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = isle.height((i - n) * S, (j - n) * S);
  const cost = new Float32Array(N * N).fill(Infinity);
  const next = new Int32Array(N * N).fill(-1);
  const steps = [[1, 0], [0, 1], [1, 1], [1, -1], [2, 1], [1, 2], [2, -1], [1, -2]].flatMap(([x, y]) => [[x, y], [-x, -y]]);
  const heap = [];
  const push = (c, at) => {
    let k = heap.push([c, at]) - 1;
    while (k && heap[(k - 1) >> 1][0] > heap[k][0]) {
      const up = (k - 1) >> 1;
      [heap[k], heap[up]] = [heap[up], heap[k]];
      k = up;
    }
  };
  const pop = () => {
    const first = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let k = 0; ; ) {
        let c = k * 2 + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[c][0] >= heap[k][0]) break;
        [heap[k], heap[c]] = [heap[c], heap[k]];
        k = c;
      }
    }
    return first;
  };
  const cell = (x, z) => (clamp(Math.round(z / S) + n, 0, N - 1)) * N + clamp(Math.round(x / S) + n, 0, N - 1);
  const goal = cell(top.x, top.z);
  cost[goal] = 0;
  push(0, goal);
  while (heap.length) {
    const [c, at] = pop();
    if (c > cost[at]) continue;
    const i = at % N;
    const j = (at - i) / N;
    for (const [x, y] of steps) {
      const a = i + x;
      const b = j + y;
      if (a < 0 || b < 0 || a >= N || b >= N) continue;
      const q = b * N + a;
      if (h[q] < 0.7) continue;
      const run = Math.hypot(x, y) * S;
      const steep = Math.abs(h[q] - h[at]) / run;
      const total = c + run * (1 + (steep / 0.62) ** 2.4);
      if (total >= cost[q]) continue;
      cost[q] = total;
      next[q] = at;
      push(total, q);
    }
  }
  return (x, z) => {
    let at = cell(x, z);
    if (cost[at] === Infinity) {
      // the nearest place the path does go
      let best = 1e9;
      const from = at;
      for (let q = 0; q < N * N; q++) {
        const d = Math.hypot((q % N) - (from % N), Math.floor(q / N) - Math.floor(from / N));
        if (cost[q] < Infinity && d < best) [best, at] = [d, q];
      }
      if (best > 5) return null;
    }
    let way = [];
    for (; at !== goal && at >= 0; at = next[at]) way.push([((at % N) - n) * S, (Math.floor(at / N) - n) * S]);
    // paths have no corners
    for (let k = 0; k < 2; k++) way = way.map((p, i) => (i && i < way.length - 1 ? [0, 1].map((a) => (way[i - 1][a] + 2 * p[a] + way[i + 1][a]) / 4) : p));
    return way.slice(1);
  };
}
