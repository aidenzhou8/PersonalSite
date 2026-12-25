import * as THREE from "three";
import * as T from "./things";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const mix = THREE.MathUtils.lerp;
const ease = (k) => THREE.MathUtils.smoothstep(k, 0, 1);
const UP = V(0, 1, 0);
const a = V();
const b = V();
const c = V();

/** A bone: a mesh one unit tall, stretched between two joints. */
function span(mesh, from, to) {
  c.subVectors(to, from);
  const len = c.length() || 0.001;
  mesh.position.addVectors(from, to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP, c.divideScalar(len));
  mesh.scale.set(1, len, 1);
}

/** Where the knee goes, for two bones that must reach from hip to foot. */
function knee(hip, foot, l1, l2, bend, out) {
  c.subVectors(foot, hip);
  const full = (l1 + l2) * 0.995;
  if (c.length() > full) foot.copy(hip).add(c.setLength(full));
  const d = Math.max(c.length(), 0.05);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  c.divideScalar(d);
  // perpendicular to the leg, in the plane the cat walks in
  return out.copy(hip).addScaledVector(c, along).add(b.set(0, -c.z * bend, c.y * bend).normalize().multiplyScalar(off));
}

/** A jointed cat, facing -z, standing on y = 0. */
export class Rig extends THREE.Group {
  constructor(sea, fur) {
    super();
    this.rotation.order = "YXZ";
    const g = T.catParts(fur);
    this.spine = sea.mesh(g.torso);
    this.neck = sea.mesh(g.neck);
    this.head = sea.mesh(T.catHeadGeometry(fur));
    this.add(this.spine, this.neck, this.head);
    this.legs = [
      [-1, true, 0],
      [1, true, 0.5],
      [-1, false, 0.5],
      [1, false, 0],
    ].map(([side, front, beat]) => {
      const leg = { side, front, beat, upper: sea.mesh(front ? g.arm : g.thigh), lower: sea.mesh(g.shin), paw: sea.mesh(g.paw), foot: V(), hip: V(), knee: V() };
      this.add(leg.upper, leg.lower, leg.paw);
      return leg;
    });
    this.tail = [];
    let parent = this;
    for (let k = 0; k < 6; k++) {
      const s = sea.mesh(g.tail[k]);
      if (k) s.position.z = 0.125;
      parent.add(s);
      this.tail.push((parent = s));
    }
    this.hips = V();
    this.chest = V();
    this.phase = 0;
  }

  /**
   * sit, curl, crouch, air, move, run: how much of each, 0..1
   * tuck: hold the tail upright, where there's no room behind
   * huddle: all four feet close together, for standing in a very small boat
   * k: progress through a jump. phase: strides walked.
   */
  pose({ sit = 0, curl = 0, crouch = 0, air = 0, k = 0, move = 0, run = 0, phase = 0, time = 0, tuck = 0, huddle = 0 }) {
    const { hips, chest } = this;
    const breath = Math.sin(time * (curl > 0.5 ? 1.3 : 2.1)) * 0.006;
    const beat = phase * Math.PI * 2;

    // spine
    const bounce = move * (run * 0.045 * Math.sin(beat) + (1 - run) * 0.014 * Math.sin(beat * 2));
    let hy = mix(0.47, 0.17, sit);
    hy = mix(hy, 0.16, curl) * (1 - crouch * 0.42) + bounce;
    let tilt = sit * 1.08 * (1 - curl);
    tilt += move * run * Math.sin(beat + 0.6) * 0.2;
    tilt += crouch * (1 - sit) * -0.1;
    tilt += air * mix(0.12, -0.12, k);
    const len = 0.48 * (1 + air * 0.12 - crouch * 0.12 - curl * 0.12);
    hips.set(0, hy + breath, mix(mix(0.24, 0.17, huddle), 0.17, sit));
    chest.set(0, hips.y + Math.sin(tilt) * len, hips.z - Math.cos(tilt) * len);
    this.spine.position.copy(hips);
    this.spine.rotation.x = tilt;
    this.spine.scale.set(1 + breath * 2, 1 + breath * 2, len / 0.48);

    // head: carried level, whatever the back is doing
    a.set(0, mix(0.21, 0.27, sit), mix(-0.2, -0.085, sit));
    a.lerp(b.set(0, 0.07, -0.25), Math.max(curl, crouch * 0.55));
    a.y += air * mix(0.03, -0.06, k);
    this.head.position.copy(chest).add(a);
    this.head.position.y += move * Math.sin(beat * 2 + 1) * 0.008;
    span(this.neck, chest, this.head.position);

    // legs
    const half = mix(0.2, 0.3, run);
    for (const leg of this.legs) {
      const { side, front, foot, hip } = leg;
      const s = side * (front ? 0.095 : 0.115);
      hip.copy(front ? chest : hips);
      hip.x = s;
      hip.y -= 0.03;
      // standing, then sitting
      foot.set(s, 0, front ? -0.25 : 0.25);
      foot.lerp(a.set(side * (front ? 0.075 : 0.17), 0, front ? -0.13 : -0.03), sit);
      // walking: planted feet travel back at exactly walking speed, then swing through
      const gallop = front ? 0.5 + (side > 0 ? 0.12 : 0) : side > 0 ? 0.1 : 0;
      const p = (((phase + mix(leg.beat, gallop, run > 0.5 ? 1 : 0)) % 1) + 1) % 1;
      const planted = p < 0.5;
      const swing = (p - 0.5) * 2;
      const z = planted ? mix(-half, half, p * 2) : mix(half, -half, ease(swing));
      foot.z += z * move;
      foot.y += planted ? 0 : Math.sin(swing * Math.PI) * mix(0.1, 0.17, run) * move;
      // crouching: back feet stay, elbows come up
      foot.z += crouch * (front ? -0.05 : 0.03);
      const close = huddle * (1 - sit);
      foot.z *= 1 - close * 0.72;
      foot.x *= 1 - close * 0.3;
      foot.lerp(a.set(side * (front ? 0.09 : 0.16), 0.03, front ? chest.z - 0.16 : hips.z - 0.16), curl);
      if (air > 0) {
        // pushing off with legs trailing, gathering, then reaching for the ground
        const reach = ease((k - 0.35) / 0.5);
        if (front) a.set(s, mix(-0.2, -0.44, reach), mix(-0.47, -0.27, reach));
        else a.set(s, mix(-0.26, -0.33, reach), mix(0.46, -0.08, reach));
        // a small boat is no place to land at full stretch
        foot.lerp(a.add(hip), air * (1 - huddle * ease((k - 0.7) / 0.28)));
      }
      const l1 = front ? 0.27 : 0.26;
      const l2 = front ? 0.29 : 0.28;
      knee(hip, foot, l1, l2, front ? -1 : 1, leg.knee);
      span(leg.upper, hip, leg.knee);
      span(leg.lower, leg.knee, foot);
      leg.paw.position.copy(foot);
      leg.paw.position.y += 0.035;
      leg.paw.position.z -= 0.025;
    }

    // tail: aloft when walking, streaming in a jump, round the side when settled
    this.tail[0].position.set(0, hips.y + mix(0.07, mix(-0.08, 0.02, tuck), sit), hips.z + mix(0.16, 0.12, tuck));
    const lazy = time * mix(1.7, 0.7, curl);
    this.tail.forEach((s, i) => {
      const up = i === 0 ? -0.75 : -0.2 - i * 0.04;
      const rest = i === 0 ? 0.05 : -0.07 * i;
      let x = mix(up, rest, sit);
      let y = mix(Math.sin(beat * 1 - i * 0.6) * 0.1 * move + Math.sin(lazy - i * 0.7) * 0.09, 0.3 + Math.sin(lazy - i * 0.55) * 0.13, sit);
      x = mix(x, i === 0 ? -0.1 : -0.03 + Math.sin(time * 6 - i) * 0.05, Math.max(air, crouch * 0.7));
      x = mix(x, 0.02, curl);
      y = mix(y, 0.52 + Math.sin(lazy - i * 0.5) * 0.04, curl);
      // straight up, with a lazy crook at the tip
      x = mix(x, [-1.42, -0.12, -0.08, 0.06, 0.24, 0.38][i], tuck);
      y = mix(y, i ? Math.sin(lazy - i * 0.6) * 0.09 : 0, tuck);
      s.rotation.set(x, y, 0);
    });
  }
}
