import * as THREE from "three";
import * as P from "./paint";

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const fract = (v) => v - Math.floor(v);
const LONG = 72; // how far a ribbon of wind goes before it gives out
const EVERYWHERE = 1e4;

// the same patches of wind as `gust` in paint.js
function hash(x, y) {
  const a = fract(x * 0.1031);
  const b = fract(y * 0.1031);
  const d = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33);
  return fract((a + b + 2 * d) * (a + d));
}
function noise(x, y) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = smoothstep(x - i, 0, 1);
  const v = smoothstep(y - j, 0, 1);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}

/**
 * The wind blows towards the nearest letter you haven't opened, and carries that letter's colour with it.
 * When one is opened the wind bursts outwards, and in ink, its colour soaks across the world behind it.
 */
export class Wind {
  constructor(sea) {
    this.sea = sea;
    this.turn = this.want();
    this.force = 0.7;
    this.colour = new THREE.Color("#ee6f8e");
    this.ring = null;

    this.letters = sea.bottles.map((b, k) => ({ b, bloom: P.U.uBloom.value[k], run: 0 }));
    for (const { b, bloom } of this.letters) if (b.read) bloom.set(0, 0, EVERYWHERE, 1);
    this.climb();

    // three strokes to a bunch
    const n = (sea.phone ? 3 : 6) * 3;
    this.bunches = Array.from({ length: n / 3 }, (_, k) => ({ at: new THREE.Vector4(0, 0, 0, -1), way: new THREE.Vector4(0, -1, 0, 0), next: k * 0.9 }));
    this.ribbons = this.bunches.flatMap((b) => [b, b, b]);
    const mat = P.ribbonMaterial(this.ribbons, this.colour);
    const lines = new THREE.Mesh(ribbonGeometry(n), mat);
    lines.frustumCulled = false;
    lines.renderOrder = 5;
    const flecks = sea.drift(sea.phone ? 160 : 420, () => [Math.random(), Math.random(), Math.random()], P.fleckMaterial(this.colour));
    flecks.renderOrder = 5;
    sea.scene.add(lines, flecks);
  }

  /** Which way it ought to be blowing. */
  want() {
    const { sea } = this;
    const q = sea.nearestLetter();
    if (!q) return (this.turn ?? 2.2) + Math.sin(sea.time * 0.07) * 0.5 + Math.sin(sea.time * 0.023 + 2) * 0.4;
    const dx = sea.wrap(q.t.x - sea.x);
    const dz = sea.wrap(q.t.z - sea.z);
    // right beside it there's no telling which way it is
    return this.turn !== undefined && Math.hypot(dx, dz) < 9 ? this.turn : Math.atan2(dz, dx);
  }

  /** How hard it's blowing at a place. */
  gustAt(x, z) {
    const { x: bx, y: bz } = P.U.uBlown.value;
    const g = noise((x - bx) * 0.031, (z - bz) * 0.031) * 0.68 + noise((x - bx) * 0.083 + 31, (z - bz) * 0.083 + 31) * 0.32;
    const { x: rx, y: rz, z: r, w } = P.U.uBurst.value;
    return (0.16 + 0.84 * smoothstep(g, 0.42, 0.74)) * this.force + w * Math.exp(-(((Math.hypot(x - rx, z - rz) - r) / 9) ** 2));
  }

  update(dt, night) {
    const { sea } = this;
    const { uWind, uBlown, uStill } = P.U;
    const t = sea.time;
    this.turn += clamp(near(this.want() - this.turn) * 0.7, -0.7, 0.7) * dt;
    const c = Math.cos(this.turn);
    const s = Math.sin(this.turn);
    const { rain, fog } = sea.wx;
    const force = (0.78 + 0.22 * Math.sin(t * 0.11) + rain * 0.45 - fog * 0.4) * (1 - uStill.value) * (sea.calm ? 0.45 : 1);
    this.force = damp(this.force, force, 0.8, dt);
    uWind.value.set(c, s, this.force);
    const speed = 4 + this.force * 6;
    uBlown.value.x += c * speed * dt;
    uBlown.value.y += s * speed * dt;

    const q = sea.nearestLetter();
    this.colour.lerp(P.PIGMENTS[q?.id ?? "writing"], 1 - Math.exp(-dt * 1.2));
    this.level = this.gustAt(sea.x, sea.z);

    this.spread(dt);
    this.blow(dt, c, s);
  }

  /** A ring of wind, out from a place. */
  burst(x, z) {
    this.ring = { x, z, r: 0, t: 0 };
  }

  /** The colours, on their way across the world. */
  spread(dt) {
    const { sea } = this;
    const { uBurst } = P.U;
    const ring = this.ring;
    if (ring) {
      ring.t += dt;
      ring.r += (11 + ring.t * 10) * dt;
      const u = ring.r / 330;
      uBurst.value.set(ring.x, ring.z, ring.r, Math.max(0, 1.5 * (1 - u) * Math.min(1, ring.t * 2)) * (sea.calm ? 0.4 : 1));
      if (u > 1) this.ring = null;
    }
    for (const l of this.letters) {
      const { b, bloom } = l;
      if (b.read && bloom.z < 900) {
        const at = b.t.group.position;
        if (!l.at) {
          l.at = { x: at.x, z: at.z };
          l.run = 0;
          bloom.w = 1;
        }
        bloom.x = sea.x + sea.wrap(l.at.x - sea.x);
        bloom.y = sea.z + sea.wrap(l.at.z - sea.z);
        // a pool of it around the bottle while the letter is being read, and then away
        if (sea.paused) bloom.z = Math.max(bloom.z, damp(bloom.z, 24, 0.7, dt));
        else {
          if (!l.run) this.burst(bloom.x, bloom.y);
          l.run += dt;
          bloom.z += (11 + l.run * 10) * dt;
          if (bloom.z > 470) bloom.z = EVERYWHERE;
        }
      } else if (!b.read && bloom.w > 0) {
        // sealed again: it fades out of everything at once
        l.at = null;
        bloom.w = Math.max(0, bloom.w - dt / 3.5);
        if (!bloom.w) bloom.z = 0;
      }
    }
    this.climb();
  }

  /** The sky, and mountains too far off to reach, have theirs when it has got that far. */
  climb() {
    const up = (k) => {
      const { z, w } = this.letters[k].bloom;
      return w * smoothstep(z, 26, 430);
    };
    P.U.uSky.value.set(up(1), up(2), up(3), up(4));
  }

  /** Strokes of it, drawn with a dry brush. */
  blow(dt, c, s) {
    const { sea } = this;
    const t = sea.time;
    for (const r of this.bunches) {
      if (r.at.w >= 0) {
        r.at.w += dt * (15 + this.force * 4);
        if (r.at.w > LONG + 26) {
          r.at.w = -1;
          r.next = t + 0.6 + Math.random() * 3.4;
        }
      } else if (t > r.next && this.force > 0.15 && !sea.away) {
        // where it can be seen: some way in front of us, and coming from upwind of there
        const far = 9 + Math.random() ** 1.6 * 44;
        const off = (Math.random() - 0.5) * 1.5;
        const yaw = sea.camYaw + off;
        const x = sea.x - Math.sin(yaw) * far - c * LONG * 0.5;
        const z = sea.z - Math.cos(yaw) * far - s * LONG * 0.5;
        r.at.set(x, 1.1 + Math.random() ** 1.5 * (2.5 + far * 0.16), z, 0);
        r.way.set(c, s, Math.random() * 40, 0);
      }
    }
  }
}

function ribbonGeometry(n, parts = 40) {
  const at = [];
  const idx = [];
  for (let k = 0; k < n; k++)
    for (let j = 0; j <= parts; j++) {
      const v = at.length / 3;
      for (const side of [-1, 1]) at.push(j / parts, side, k);
      if (j < parts) idx.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(idx);
  return g;
}
