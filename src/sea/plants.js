import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fbm, noise, LANDS } from "./land";
import { rng } from "./things";

// Everything that grows. A leaf is one dab of the brush, a needle is one flick of it, and a tree is
// a few hundred of those over a dark wash, with gaps left for the branches and the sky.

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (hex) => new THREE.Color(hex);
const M = (x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));

const lumps = (detail, n) =>
  Array.from({ length: n }, (_, s) => {
    const ico = new THREE.IcosahedronGeometry(1, detail);
    ico.deleteAttribute("normal");
    ico.deleteAttribute("uv");
    const g = mergeVertices(ico, 1e-3);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const v = V().fromBufferAttribute(p, k);
      const d = 0.86 + 0.42 * fbm(v.x * 1.7 + 6 + s * 3, v.z * 1.7 + 6 + v.y * 1.3, s, 3);
      p.setXYZ(k, v.x * d, v.y * d, v.z * d);
    }
    g.computeVertexNormals();
    return g;
  });
let puffs;
let cores;
/** Soft lumps, for wool. */
export const puff = (k) => (puffs ||= lumps(2, 6))[k % 6];
const core = (k) => (cores ||= lumps(1, 5))[k % 5];

const leaf = (a, b) => [C(a), C(b)];
export const LEAVES = {
  green: [leaf("#2f6b66", "#8fbd80"), leaf("#3a7a68", "#a6c27a"), leaf("#28616b", "#7fb291")],
  pine: [leaf("#1f5358", "#5b9478"), leaf("#245a55", "#78a071")],
  warm: [leaf("#a8433f", "#f2a55f"), leaf("#bb5136", "#f6c06a"), leaf("#9c3a44", "#ea8a5c")],
  pink: [leaf("#c4606f", "#fbd3c2"), leaf("#d5788a", "#fff0e4"), leaf("#cf6d7a", "#fde2d0")],
  cypress: [leaf("#234f55", "#5d8f6c"), leaf("#2a5a52", "#6f9a66")],
  willow: [leaf("#5b8a62", "#c3d58c"), leaf("#4f8068", "#b2cf8f")],
  bamboo: [leaf("#3f7a5c", "#a3c77c"), leaf("#35705c", "#8fbb78")],
};
const BARK = C("#7b5a58");
const PINEBARK = C("#6f5257");
const pick = (a, r) => a[Math.floor(r() * a.length)];

/** A trunk or a branch, thinner towards its end. */
export function bough(pile, pts, r0, r1, color = BARK, sides = 8, steps = 14, line = 1) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, steps, r0, sides);
  const p = g.attributes.position;
  const v = V();
  for (let i = 0; i <= steps; i++) {
    const c = curve.getPointAt(i / steps);
    const k = lerp(1, r1 / r0, i / steps);
    for (let j = 0; j <= sides; j++) {
      const n = i * (sides + 1) + j;
      v.fromBufferAttribute(p, n).sub(c).multiplyScalar(k * (1 + 0.16 * Math.sin(i * 1.9 + j * 2.3))).add(c);
      p.setXYZ(n, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  pile.add(g, M(), color, { line });
  return curve;
}

// ---------------------------------------------------------------- marks

const L = V();
const N = V();
const E = V();
const O = V();
const Q = V();
const tint = new THREE.Color();

/**
 * One mass of leaves: a dark wash in the middle, and dabs all over it, lit as part of the crown
 * (`heart`, `reach`) that they belong to.
 */
function clump(pile, c, q, heart, reach, [dark, light], r, { n = 60, size = 0.3, wide = 0.55, sway = 0.3, loud = 0, inner = 0.66, droop = 0, up = 0, bare = 0.5, round = false }) {
  if (inner) {
    pile.add(core(Math.floor(r() * 5)), M(c.x, c.y, c.z, q.x * inner, q.y * inner, q.z * inner, 0, r() * 6.28, 0), (col, v, m) => {
      O.copy(v).sub(heart).divide(reach);
      col.copy(dark).lerp(light, clamp((round ? 0.34 : 0.16) + O.y * 0.3, 0, 0.6));
      m.addScaledVector(O.normalize(), 0.9).normalize();
    }, { sway: sway * 0.6, loud, line: 0 });
  }
  const spin = r() * 6.28;
  for (let k = 0; k < n; k++) {
    const y = 1 - (2 * (k + 0.5)) / n;
    if (y < -0.35 && r() < bare) continue;
    const ring = Math.sqrt(1 - y * y);
    const a = k * 2.39996 + spin + (r() - 0.5) * 0.7;
    const far = 0.7 + r() * 0.46;
    N.set(Math.cos(a) * ring, y, Math.sin(a) * ring);
    Q.copy(N).multiply(q).multiplyScalar(far).add(c);
    O.copy(Q).sub(heart).divide(reach).normalize();
    const tone = clamp(0.44 + O.y * 0.36 + N.y * 0.2 + (r() - 0.5) * 0.56, 0, 1);
    N.multiplyScalar(0.45).addScaledVector(O, 0.9).normalize();
    // it lies along the crown, more or less
    L.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(N).normalize().addScaledVector(N, 0.1 + r() * 0.5);
    L.y += up - droop;
    L.normalize().multiplyScalar(size * (0.65 + r() * 0.7));
    E.crossVectors(L, N).normalize().multiplyScalar(size * wide * 0.5 * (0.75 + r() * 0.5));
    tint.copy(dark).lerp(light, tone);
    pile[round ? "touch" : "dab"](Q, L, E, N, tint, { sway: sway * (0.7 + r() * 0.6), loud });
  }
}

/** Needles thrown out from one point, the way they're painted: a wheel, or half of one. */
function fan(pile, c, ax, ay, az, len, n, col, r, { sway = 0.2, thick = 0.075, open = 1.35 } = {}) {
  N.set(ax, ay, az).normalize();
  L.set(r() - 0.5, (r() - 0.5) * 0.4, r() - 0.5).cross(N).normalize();
  E.crossVectors(N, L);
  const [x, y, z] = [L.x, L.y, L.z];
  const [u, v, w] = [E.x, E.y, E.z];
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n - 0.5) * 2 * open + (r() - 0.5) * 0.16;
    const s = Math.sin(a);
    const t = Math.cos(a);
    const l = len * (0.75 + r() * 0.4);
    const off = (r() - 0.5) * 0.5;
    L.set((N.x * t + x * s + u * off) * l, (N.y * t + y * s + v * off) * l, (N.z * t + z * s + w * off) * l);
    E.set(N.x * -s + x * t, N.y * -s + y * t, N.z * -s + z * t).multiplyScalar(len * thick * 0.5);
    O.set(N.x * 0.5, 0.8, N.z * 0.5).normalize();
    pile.flick(c, L, E, O, col, { sway, loud: -0.35 });
  }
}

// ----------------------------------------------------------------- trees

export const TREES = {
  /** Broad and round. When it has turned, it's the loudest thing for miles. */
  oak(pile, at, s, rand, leaves = LEAVES.green) {
    const r = rng(rand() * 1e9);
    const warm = leaves === LEAVES.warm;
    const lean = V((r() - 0.3) * 0.6 * s, 0, (r() - 0.5) * 0.5 * s);
    const col = pick(leaves, r);
    const fork = at.clone().addScaledVector(lean, 0.45).setY(at.y + 0.86 * s);
    bough(pile, [at.clone().setY(at.y - 0.3), at.clone().addScaledVector(lean, 0.05).setY(at.y + 0.35 * s), fork], 0.17 * s, 0.11 * s, BARK, 7, 8);
    const heart = at.clone().add(lean).setY(at.y + 1.95 * s);
    const reach = V(1.42 * s, 1.02 * s, 1.42 * s);
    const pads = 8;
    for (let k = 0; k < pads; k++) {
      const a = k * 2.4 + r();
      const y = 1 - (k / (pads - 1)) * 1.3;
      const d = Math.sqrt(Math.max(0, 1 - y * y)) * 0.86;
      const c = V(heart.x + Math.cos(a) * d * reach.x, heart.y + y * 0.68 * reach.y, heart.z + Math.sin(a) * d * reach.z);
      const q = s * (0.42 + r() * 0.2);
      const mid = fork.clone().lerp(c, 0.55);
      mid.y += 0.1 * s;
      bough(pile, [fork, mid, c], 0.075 * s, 0.022 * s, BARK, 5, 5, 0.5);
      clump(pile, c, V(q * 1.12, q * 0.72, q * 1.12), heart, reach, col, r, { n: warm ? 96 : 104, size: (warm ? 0.24 : 0.25) * s, wide: warm ? 0.62 : 0.42, sway: 0.3 * s, loud: warm ? 1 : 0, droop: 0.16, inner: 0.6, round: warm });
    }
  },
  /** An old pine on a windy shore: every one leans away from the same wind. */
  pine(pile, at, s, rand, leaves = LEAVES.pine) {
    const r = rng(rand() * 1e9);
    const tall = s * (2.6 + r() * 1.1);
    const over = s * (0.8 + r() * 0.9);
    const side = (r() - 0.5) * 0.8 * s;
    const pts = [V(0, -0.3, 0), V(-over * 0.26, tall * 0.32, side * 0.2), V(over * 0.3, tall * 0.66, side * 0.7), V(over, tall, side)].map((p) => p.add(at));
    const curve = bough(pile, pts, 0.17 * s, 0.05 * s, PINEBARK, 7);
    const [dark, light] = pick(leaves, r);
    const pads = 5 + Math.floor(r() * 2);
    for (let k = 0; k < pads; k++) {
      const u = 1 - (k / pads) * 0.62;
      const c = curve.getPointAt(u);
      const a = k * 2.5 + r() * 0.8;
      const out = k ? s * (0.55 + r() * 0.6) : 0;
      const h = V(c.x + Math.cos(a) * out + s * 0.14, c.y + s * (0.1 + r() * 0.08), c.z + Math.sin(a) * out);
      const wide = s * (0.5 + r() * 0.2 + k * 0.05);
      if (k) bough(pile, [c, c.clone().lerp(h, 0.5).setY(c.y - 0.05 * s), h.clone().setY(h.y - 0.04 * s)], 0.06 * s, 0.022 * s, PINEBARK, 5, 5, 0.6);
      for (let q = 0; q < 2; q++)
        pile.add(core(k + q), M(h.x + (r() - 0.5) * wide * 0.9, h.y + s * 0.03, h.z + (r() - 0.5) * wide * 0.9, wide * 0.4, s * 0.06, wide * 0.4, 0, r() * 6, 0), (col, v, n) => {
          col.copy(dark).lerp(light, clamp(0.1 + n.y * 0.24, 0, 1));
          n.y += 0.6;
          n.normalize();
        }, { sway: 0.14 * s, loud: -0.2, line: 0 });
      const fans = 24;
      for (let f = 0; f < fans; f++) {
        const b = f * 2.39996 + k;
        const d = Math.sqrt((f + 0.5) / fans);
        const q = V(h.x + Math.cos(b) * d * wide * 1.06, h.y + s * 0.07 * (1 - d * d), h.z + Math.sin(b) * d * wide * 1.06);
        tint.copy(dark).lerp(light, clamp(0.05 + (1 - d) * 0.25 + r() * 0.5, 0, 1));
        fan(pile, q, Math.cos(b) * d * 1.1, 0.42 + (1 - d) * 0.7, Math.sin(b) * d * 1.1, s * (0.27 + r() * 0.1), 9, tint, r, { sway: 0.2 * s, open: 1.5, thick: 0.085 });
      }
    }
  },
  /** Slim as a flame. */
  cypress(pile, at, s, rand, leaves = LEAVES.cypress) {
    const r = rng(rand() * 1e9);
    const [dark, light] = pick(leaves, r);
    const tall = s * (2.5 + r() * 0.9);
    bough(pile, [at.clone().setY(at.y - 0.3), at.clone().setY(at.y + 0.6 * s)], 0.09 * s, 0.07 * s, BARK, 6, 2);
    const body = (y) => 0.4 * s * Math.pow(Math.sin(Math.PI * Math.pow(clamp(y, 0, 1), 0.62)), 0.8) + 0.02;
    pile.add(core(2), M(at.x, at.y + tall * 0.5, at.z, 0.3 * s, tall * 0.42, 0.3 * s, 0, r() * 6, 0), dark, { sway: 0.16 * s, loud: -0.3, line: 0 });
    const n = 150;
    for (let k = 0; k < n; k++) {
      const y = (k + r()) / n;
      const a = k * 2.39996;
      const w = body(y) * (0.8 + r() * 0.3);
      Q.set(at.x + Math.cos(a) * w, at.y + tall * (0.1 + y * 0.86), at.z + Math.sin(a) * w);
      N.set(Math.cos(a), 0.35, Math.sin(a)).normalize();
      L.set(Math.cos(a) * 0.24 + (r() - 0.5) * 0.3, 1, Math.sin(a) * 0.24 + (r() - 0.5) * 0.3).normalize().multiplyScalar(0.36 * s * (0.7 + r() * 0.6));
      E.crossVectors(L, N).normalize().multiplyScalar(0.05 * s);
      tint.copy(dark).lerp(light, clamp(0.12 + y * 0.3 + r() * 0.5, 0, 1));
      pile.dab(Q, L, E, N, tint, { sway: (0.1 + 0.3 * y) * s, loud: -0.2 });
    }
  },
  /** For making a forest, and a mountain look its size: one stroke down, and short ones either side. */
  fir(pile, at, s, rand, leaves = LEAVES.pine) {
    const r = rng(rand() * 1e9);
    const [dark, light] = pick(leaves, r);
    const tall = s * (1.9 + r() * 0.9);
    N.set(0, 0.6, 0.8);
    L.set(0, tall, 0);
    for (const a of [0, 1.57]) pile.flick(Q.set(at.x, at.y - 0.1, at.z), L, E.set(Math.cos(a) * 0.05 * s, 0, Math.sin(a) * 0.05 * s), N, dark, { sway: 0.05, loud: -0.4 });
    const n = 34;
    for (let k = 0; k < n; k++) {
      const y = 0.16 + 0.8 * ((k + r() * 0.8) / n);
      const a = k * 2.39996 + r() * 0.5;
      const w = s * 0.66 * Math.pow(1 - y, 0.85) + 0.06 * s;
      Q.set(at.x, at.y + tall * y, at.z);
      L.set(Math.cos(a) * w, -w * (0.42 + r() * 0.24), Math.sin(a) * w);
      E.set(-Math.sin(a), 0.5, Math.cos(a)).multiplyScalar(0.085 * s * (1.2 - y));
      N.set(Math.cos(a) * 0.7, 0.8, Math.sin(a) * 0.7).normalize();
      tint.copy(dark).lerp(light, clamp(y * 0.35 + r() * 0.35, 0, 1));
      pile.dab(Q, L, E, N, tint, { sway: 0.1 * s, loud: -0.3, mid: 0.6 });
    }
  },
  bush(pile, at, s, rand, leaves = LEAVES.green) {
    const r = rng(rand() * 1e9);
    const col = pick(leaves, r);
    const reach = V(s, s * 0.7, s);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.2 + r();
      const q = s * (k ? 0.42 : 0.58);
      const c = V(at.x + Math.cos(a) * (k ? 0.5 * s : 0), at.y + q * 0.42, at.z + Math.sin(a) * (k ? 0.5 * s : 0));
      clump(pile, c, V(q, q * 0.76, q), at, reach, col, r, { n: 34, size: 0.26 * s, wide: 0.5, sway: 0.16, up: 0.35, bare: 1, inner: 0.72 });
    }
  },
  /** All of it on its way down to the water. */
  willow(pile, at, s, rand, leaves = LEAVES.willow) {
    const r = rng(rand() * 1e9);
    const [dark, light] = pick(leaves, r);
    const lean = (r() - 0.5) * 0.7 * s;
    const fork = V(at.x + lean * 0.7, at.y + 1.35 * s, at.z + (r() - 0.5) * 0.3 * s);
    bough(pile, [at.clone().setY(at.y - 0.3), V(at.x - lean * 0.25, at.y + 0.55 * s, at.z), fork], 0.2 * s, 0.12 * s, BARK, 8, 10);
    const arms = 7;
    for (let k = 0; k < arms; k++) {
      const a = (k / arms) * 6.28 + r() * 0.6;
      const far = s * (0.75 + r() * 0.55);
      const top = V(fork.x + Math.cos(a) * far * 0.55, fork.y + s * (0.75 + r() * 0.35), fork.z + Math.sin(a) * far * 0.55);
      const end = V(fork.x + Math.cos(a) * far, fork.y + s * (0.5 + r() * 0.3), fork.z + Math.sin(a) * far);
      const curve = bough(pile, [fork, top, end], 0.07 * s, 0.02 * s, BARK, 5, 7, 0.5);
      for (let q = 0; q < 9; q++) {
        const c = curve.getPointAt(clamp(0.38 + (q / 8) * 0.62, 0, 1));
        c.x += (r() - 0.5) * 0.3 * s;
        c.z += (r() - 0.5) * 0.3 * s;
        const long = Math.min(s * (1 + r() * 0.95), c.y - at.y - 0.15 * s);
        const steps = Math.max(4, Math.round(long / (0.13 * s)));
        const shade = r();
        for (let i = 0; i < steps; i++) {
          const u = i / steps;
          Q.set(c.x + Math.cos(a) * 0.16 * s * Math.sin(u * 2), c.y - long * u, c.z + Math.sin(a) * 0.16 * s * Math.sin(u * 2));
          const b = i * 2.6 + q;
          L.set(Math.cos(b) * 0.36, -1, Math.sin(b) * 0.36).normalize().multiplyScalar(0.24 * s * (1.1 - u * 0.4));
          E.set(-Math.sin(b), 0, Math.cos(b)).multiplyScalar(0.03 * s);
          N.set(Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8).normalize();
          tint.copy(dark).lerp(light, clamp(0.1 + shade * 0.5 + (1 - u) * 0.3 + r() * 0.2, 0, 1));
          pile.dab(Q, L, E, N, tint, { sway: (0.15 + u * 1.1) * s * 0.5 });
        }
      }
    }
  },
  /** Never only one. */
  bamboo(pile, at, s, rand, leaves = LEAVES.bamboo) {
    const r = rng(rand() * 1e9);
    const cane = C("#8fae72");
    const joint = C("#4d6b52");
    const n = 7 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) {
      const [dark, light] = pick(leaves, r);
      const a = k * 2.4 + r();
      const d = s * 0.8 * Math.sqrt((k + 0.3) / n);
      const x = at.x + Math.cos(a) * d;
      const z = at.z + Math.sin(a) * d;
      const tall = s * (2.7 + r() * 1.5);
      const tip = s * (0.3 + r() * 0.5);
      const curve = new THREE.CatmullRomCurve3([V(x, at.y - 0.3, z), V(x + Math.cos(a) * tip * 0.1, at.y + tall * 0.5, z + Math.sin(a) * tip * 0.1), V(x + Math.cos(a) * tip * 0.5, at.y + tall * 0.85, z + Math.sin(a) * tip * 0.5), V(x + Math.cos(a) * tip * 1.3, at.y + tall, z + Math.sin(a) * tip * 1.3)]);
      const g = new THREE.TubeGeometry(curve, 18, 0.036 * s, 5);
      pile.add(g, M(), (col, v, m, i) => col.copy(cane).lerp(joint, Math.floor(i / 6) % 3 === 0 ? 0.9 : 0.1), { sway: (v) => clamp((v.y - at.y) / tall, 0, 1) ** 2 * 0.5 * s + 0.03, line: 0.35 });
      for (let q = 0; q < 13; q++) {
        const u = 0.36 + 0.64 * ((q + r()) / 13);
        const c = curve.getPointAt(Math.min(1, u));
        const b = q * 2.4 + r();
        const out = s * (0.16 + r() * 0.34) * (1.25 - u);
        const twig = V(Math.cos(b) * out, out * 0.35, Math.sin(b) * out);
        N.set(0, 0.8, 0.6);
        pile.flick(c, twig, E.set(-Math.sin(b) * 0.012 * s, 0, Math.cos(b) * 0.012 * s), N, joint, { sway: u * u * 0.5 * s + 0.03, loud: -0.3 });
        c.add(twig);
        // three or four together, hanging, like the character for "a few"
        const few = 4 + Math.floor(r() * 2);
        for (let i = 0; i < few; i++) {
          const w = b + (i / (few - 1) - 0.5) * 2.3;
          L.set(Math.cos(w) * 0.8, -0.55 - r() * 0.5, Math.sin(w) * 0.8).normalize().multiplyScalar(s * (0.3 + r() * 0.14));
          E.set(-Math.sin(w), 0.25, Math.cos(w)).multiplyScalar(0.026 * s);
          N.set(Math.cos(w) * 0.4, 0.9, Math.sin(w) * 0.4).normalize();
          tint.copy(dark).lerp(light, clamp(u * 0.4 + r() * 0.5, 0, 1));
          pile.dab(c, L, E, N, tint, { sway: u * u * 0.55 * s + 0.05, mid: 0.36, loud: -0.15 });
        }
      }
    }
  },
};

/** The great old tree. Returns where its swing hangs. */
export function greatTree(pile, y, rand) {
  const r = rng(rand() * 1e9);
  const bark = (col, v, n) => col.set("#86605f").lerp(C("#5f4651"), clamp(0.5 - n.y * 0.4 + 0.3 * Math.sin(v.y * 2.1 + v.x * 3), 0, 1));
  bough(pile, [V(0, y - 1.5, 0), V(0.7, y + 3.4, 0.3), V(-0.5, y + 7.6, 0), V(0.5, y + 13.5, 0)], 1.45, 0.5, bark, 14, 26);
  for (const [t, ...pts] of [
    [0.62, V(0.1, y + 5.2, 0), V(3.4, y + 9.2, 0.8), V(8.6, y + 10.8, 1)],
    [0.6, V(-0.2, y + 6.2, 0), V(-3.8, y + 9.8, -1), V(-7.6, y + 12.8, -1.5)],
    [0.5, V(0, y + 7.4, 0), V(1, y + 11, -3), V(2, y + 14, -5.4)],
    [0.42, V(-0.1, y + 8, 0), V(-1.6, y + 11.4, 2.6), V(-2.6, y + 14, 5)],
    [0.3, V(4.2, y + 9.6, 0.9), V(5.6, y + 12, -0.6), V(7, y + 14.2, -2)],
  ]) bough(pile, pts, t, 0.16, bark, 10, 16);
  for (let k = 0; k < 8; k++) {
    const a = k * 0.785 + 0.2;
    const d = 3.2 + (k % 3) * 0.7;
    bough(pile, [V(Math.cos(a) * 0.4, y + 1.7, Math.sin(a) * 0.4), V(Math.cos(a) * 1.5, y + 0.35, Math.sin(a) * 1.5), V(Math.cos(a + 0.2) * d, y - 0.7, Math.sin(a + 0.2) * d)], 0.5, 0.14, bark, 8, 10);
  }
  // several clouds of blossom, one to a branch, with sky between them, and twigs all through
  for (const [x, up, z, w, t, n] of [[0.4, 16.2, -0.4, 5.4, 2.9, 14], [7.4, 13.5, 0.6, 3.9, 1.9, 10], [-7.2, 14.3, -1.6, 4.4, 2.2, 11], [2.2, 15.2, -5.8, 4, 2, 9], [-2.8, 14.6, 5.4, 4, 2, 9]]) {
    const heart = V(x, y + up, z);
    const reach = V(w, t, w);
    const root = V(x * 0.8, y + up - t * 1.15, z * 0.8);
    for (let k = 0; k < n; k++) {
      const a = k * 2.4 + r() * 0.6;
      const h = 1 - (k / (n - 1)) * 1.3;
      const d = Math.sqrt(Math.max(0, 1 - h * h)) * 0.92;
      const q = w * (0.25 + r() * 0.13);
      const c = V(x + Math.cos(a) * d * w, heart.y + h * 0.78 * t, z + Math.sin(a) * d * w);
      // twigs leave the limb wherever they like, and none of them is straight
      const from = root.clone().lerp(heart, r() * 0.7);
      from.x += (r() - 0.5) * w * 0.34;
      from.z += (r() - 0.5) * w * 0.34;
      const mid = from.clone().lerp(c, 0.5);
      mid.x += (r() - 0.5) * w * 0.26;
      mid.z += (r() - 0.5) * w * 0.26;
      mid.y += (r() - 0.65) * t * 0.5;
      bough(pile, [root, from, mid, c.clone().addScaledVector(c.clone().sub(mid).normalize(), q * 0.7)], 0.13, 0.025, bark, 5, 9, 0.4);
      clump(pile, c, V(q * 1.1, q * 0.66, q * 1.1), heart, reach, pick(LEAVES.pink, r), r, { n: 150, size: 0.46, wide: 0.92, sway: 0.4, loud: 1, inner: k % 3 ? 0.42 : 0, bare: 0.35, round: true });
    }
  }
  return V(6.6, y + 10.4, 1);
}

/** Trees keep their distance: never two in one spot, never one on another's head. */
export function plant(pile, tops, { count, kind = "oak", size, rand, leaves, ok = () => true, room = 1.2, wide = 0 }) {
  const taken = (pile.planted ||= []);
  for (let tries = 0, made = 0; tries < count * 14 && made < count && tops.length; tries++) {
    const at = tops[Math.floor(rand() * tops.length)];
    const s = size();
    // the map has more points near the middle; the trees shouldn't
    if (wide && rand() * wide > Math.hypot(at.x, at.z)) continue;
    if (!ok(at) || taken.some((q) => Math.hypot(q.x - at.x, q.z - at.z) < (q.s + s) * room)) continue;
    taken.push({ x: at.x, z: at.z, s });
    TREES[typeof kind === "function" ? kind(at) : kind](pile, at, s, rand, typeof leaves === "function" ? leaves(at) : leaves);
    made++;
  }
}

// --------------------------------------------------------------- flowers

const STEM = C("#5c7f5c");
const PALE = C("#fff8e6");

/** A petal: from the middle of the flower, out along `a`, raised by `up`. */
function petal(pile, c, a, up, long, wide, col, o) {
  L.set(Math.cos(a), up, Math.sin(a)).normalize().multiplyScalar(long);
  E.set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(wide);
  N.set(Math.cos(a) * -0.2, 1, Math.sin(a) * -0.2).normalize();
  pile[wide > long * 0.3 ? "touch" : "dab"](c, L, E, N, col, o);
}
function blade(pile, x, y, z, a, h, bend, wide, root, tip, sway, loud = -0.25) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  pile.blade(x, y - 0.06, z, c * h * bend, h, s * h * bend, -s * wide, c * wide, root, tip, sway, loud);
}
function stem(pile, x, y, z, h, r) {
  const a = r() * 6.28;
  const b = 0.1 + r() * 0.22;
  L.set(Math.cos(a) * h * b, h, Math.sin(a) * h * b);
  blade(pile, x, y, z, a, h, b, 0.016, STEM, STEM, 0.5);
  return V(x + L.x, y - 0.06 + L.y, z + L.z);
}

const RED = [C("#d2402c"), C("#e25a3a"), C("#b8332c")];
const BLUE = [C("#4d5fae"), C("#6d74c4"), C("#8a86cf")];
const WHITE = [C("#fffaf0"), C("#fbefe2"), C("#f7e2da")];
const YOLK = C("#e8a63c");
const SOOT = C("#2b2630");
const PLUME = [C("#efe2c8"), C("#fff6e2"), C("#d9c6a4")];

export const FLOWERS = {
  poppy(pile, x, y, z, r) {
    const c = stem(pile, x, y, z, 0.5 + r() * 0.42, r);
    const s = 0.17 + r() * 0.08;
    const a = r() * 6.28;
    const o = { sway: 0.5, loud: 1, mid: 0.66 };
    for (let k = 0; k < 5; k++) petal(pile, c, a + k * 1.257, 0.55 + r() * 0.3, s, s * 0.56, pick(RED, r), o);
    for (let k = 0; k < 3; k++) petal(pile, c, a + k * 2.1, 0.8, s * 0.36, s * 0.13, SOOT, { sway: 0.5, loud: -1 });
  },
  iris(pile, x, y, z, r) {
    const h = 0.62 + r() * 0.4;
    for (let k = 0; k < 4; k++) blade(pile, x + (r() - 0.5) * 0.14, y, z + (r() - 0.5) * 0.14, r() * 6.28, h * (0.7 + r() * 0.35), 0.2, 0.032, STEM, C("#8fb184"), 0.4);
    const c = stem(pile, x, y, z, h, r);
    const s = 0.2 + r() * 0.06;
    const a = r() * 6.28;
    for (let k = 0; k < 3; k++) {
      petal(pile, c, a + k * 2.09, -0.5, s, s * 0.36, pick(BLUE, r), { sway: 0.5, loud: 1, mid: 0.68 });
      petal(pile, c, a + 1.05 + k * 2.09, 1.7, s * 0.86, s * 0.24, BLUE[2], { sway: 0.5, loud: 1, mid: 0.6 });
      petal(pile, c, a + k * 2.09, -0.2, s * 0.42, s * 0.08, YOLK, { sway: 0.5, loud: 1 });
    }
  },
  daisy(pile, x, y, z, r) {
    const c = stem(pile, x, y, z, 0.36 + r() * 0.36, r);
    const s = 0.15 + r() * 0.05;
    const a = r() * 6.28;
    const col = pick(WHITE, r);
    for (let k = 0; k < 9; k++) petal(pile, c, a + k * 0.698, 0.12 + r() * 0.2, s, s * 0.22, col, { sway: 0.5, loud: 0.9, mid: 0.62 });
    c.y += 0.02;
    for (let k = 0; k < 4; k++) petal(pile, c, a + k * 1.57, 0.4, s * 0.3, s * 0.16, YOLK, { sway: 0.5, loud: 1 });
  },
  /** Silver grass: it says which way the wind is going before the wind does. */
  susuki(pile, x, y, z, r) {
    const root = C("#8f8f62");
    const tip = C("#cfc391");
    for (let k = 0; k < 7; k++) blade(pile, x + (r() - 0.5) * 0.3, y, z + (r() - 0.5) * 0.3, r() * 6.28, 0.7 + r() * 0.6, 0.55 + r() * 0.3, 0.024, root, tip, 0.6);
    for (let k = 0; k < 3; k++) {
      const h = 1.35 + r() * 0.8;
      const a = 0.5 + (r() - 0.5) * 1.1; // over, all one way
      const b = 0.2 + r() * 0.14;
      blade(pile, x + (r() - 0.5) * 0.4, y, z + (r() - 0.5) * 0.4, a, h, b, 0.016, root, tip, 0.9);
      const [px, py, pz] = pile.tip;
      const col = pick(PLUME, r);
      for (let q = 0; q < 15; q++) {
        const u = q / 14;
        Q.set(px - Math.cos(a) * h * b * 0.42 * u, py - h * 0.3 * u, pz - Math.sin(a) * h * b * 0.42 * u);
        const w = a + (r() - 0.5) * 1.7;
        L.set(Math.cos(w), -0.1 - r() * 0.7 + u * 0.5, Math.sin(w)).normalize().multiplyScalar(0.2 + 0.14 * Math.sin(u * 3.1));
        E.set(-Math.sin(w) * 0.022, 0.016, Math.cos(w) * 0.022);
        pile.dab(Q, L, E, N.set(0, 1, 0), col, { sway: 0.9 - u * 0.2, loud: 0.8 });
      }
    }
  },
};

/** What comes up on each kind of ground, unless it has been told otherwise. */
const NATIVE = { rose: "poppy", slate: "iris", chalk: "daisy", gold: "susuki" };

/** Grass in drifts, thick in some places and gone in others, and flowers that keep together. */
export function sward(pile, isle, { count, rand, reach = isle.R * (isle.long ?? 1), bloom = isle.bloom ?? NATIVE[isle.land], ok = () => true }) {
  const r = rng(rand() * 1e9);
  const A = LANDS[isle.land];
  const wet = A.grass.clone().multiplyScalar(0.92);
  const root = C("#fff");
  const tip = C("#fff");
  const lies = (x, z) => {
    if (!ok(x, z)) return null;
    const y = isle.height(x, z);
    return y < 1.4 || Math.abs(isle.height(x + 0.4, z) - y) + Math.abs(isle.height(x, z + 0.4) - y) > 0.62 ? null : y;
  };
  const near = (k) => {
    const a = r() * 6.28;
    const d = Math.sqrt(r()) * k;
    return [Math.cos(a) * d, Math.sin(a) * d];
  };
  for (let tries = 0, made = 0; tries < count * 14 && made < count * 1.5; tries++) {
    const [x, z] = near(reach);
    const thick = noise(x * 0.3 + 30, z * 0.3, isle.seed);
    if (thick < 0.47) continue;
    const y = lies(x, z);
    if (y === null) continue;
    made++;
    const h = (0.3 + r() * 0.5) * (0.8 + smoothstep(thick, 0.5, 0.8) * 0.5);
    // some of it wet and dark, most of it nearly dry
    const pale = Math.pow(r(), 0.6);
    root.copy(wet).lerp(A.dry, pale * 0.55);
    tip.copy(A.dry).lerp(PALE, 0.1 + pale * 0.35);
    for (let k = 0; k < 7; k++) {
      const a = r() * 6.28;
      blade(pile, x + Math.cos(a) * 0.14, y, z + Math.sin(a) * 0.14, a, h * (0.6 + r() * 0.6), 0.3 + r() * 0.6, 0.018 + r() * 0.013, root, tip, 0.5, 0.3);
    }
  }
  const patches = Math.max(3, Math.round(count / 10));
  for (let tries = 0, made = 0; tries < patches * 12 && made < patches; tries++) {
    const [cx, cz] = near(reach * 0.94);
    if (lies(cx, cz) === null) continue;
    made++;
    const many = bloom === "susuki" ? 4 + r() * 5 : 6 + r() * 9;
    const wide = 0.7 + r() * 1.3;
    for (let k = 0; k < many; k++) {
      const [dx, dz] = near(wide);
      const y = lies(cx + dx, cz + dz);
      if (y !== null) FLOWERS[bloom](pile, cx + dx, y, cz + dz, r);
    }
  }
}

/** A few sheep, who have never explained how they got there. */
export function sheep(pile, at, turn, s = 1) {
  const q = (x, y, z) => V(x, y, z).applyAxisAngle(V(0, 1, 0), turn).multiplyScalar(s).add(at);
  const body = q(0, 0.62, 0);
  pile.add(puff(1), M(body.x, body.y, body.z, 0.42 * s, 0.4 * s, 0.6 * s, 0, turn, 0), "#fbf3e4", { line: 0.5 });
  const head = q(0, 0.72, -0.62);
  pile.add(puff(2), M(head.x, head.y, head.z, 0.17 * s, 0.2 * s, 0.24 * s, 0.4, turn, 0), "#4d4557", { line: 0.4 });
  for (const [x, z] of [[-0.2, -0.3], [0.2, -0.3], [-0.2, 0.3], [0.2, 0.3]]) {
    const leg = q(x, 0.18, z);
    pile.add(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 5), M(leg.x, leg.y, leg.z, s), "#4d4557", { line: 0 });
  }
}
