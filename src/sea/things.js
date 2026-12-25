import * as THREE from "three";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const M = (x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Collects painted shapes into one geometry, so a whole island is one draw call. */
export class Pile {
  constructor() {
    this.p = [];
    this.n = [];
    this.t = [];
    this.g = [];
    this.s = [];
    this.i = [];
  }
  add(geo, matrix, color, { glow = 0, sway = 0 } = {}) {
    const base = this.p.length / 3;
    const pos = geo.attributes.position;
    const nor = geo.attributes.normal;
    const nm = new THREE.Matrix3().getNormalMatrix(matrix);
    const col = new THREE.Color();
    const v = V(0, 0, 0);
    const n = V(0, 0, 0);
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k).applyMatrix4(matrix);
      n.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize();
      if (typeof color === "function") color(col, v, n, k);
      else col.set(color);
      this.p.push(v.x, v.y, v.z);
      this.n.push(n.x, n.y, n.z);
      this.t.push(col.r, col.g, col.b);
      this.g.push(glow);
      this.s.push(typeof sway === "function" ? sway(v) : sway);
    }
    if (geo.index) for (let k = 0; k < geo.index.count; k++) this.i.push(base + geo.index.array[k]);
    else for (let k = 0; k < pos.count; k++) this.i.push(base + k);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    const set = (name, a, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, size));
    set("position", this.p, 3);
    set("normal", this.n, 3);
    set("tint", this.t, 3);
    set("glow", this.g, 1);
    set("sway", this.s, 1);
    g.setIndex(this.i);
    return g;
  }
}

const box = new THREE.BoxGeometry(1, 1, 1);
const ball = new THREE.IcosahedronGeometry(1, 2);
const small = new THREE.IcosahedronGeometry(1, 1);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 14);
const cone = new THREE.ConeGeometry(1, 1, 14);

function lump(x, y, z) {
  return (
    Math.sin(x * 1.7 + y * 0.6 + 1.3) * Math.cos(z * 1.9 - y * 0.4) * 0.5 +
    Math.sin(x * 3.9 - z * 3.1 + y * 1.1) * 0.25 +
    Math.cos(z * 6.7 + x * 5.3 - y * 1.7) * 0.13
  );
}

/** One body of rock: rounded above the water, tapering to a root below it. */
export function rockGeometry({ r, h, depth, seed, dome = 3, squash = 1, crag = 0 }) {
  const A = 64;
  const low = 14;
  const high = crag ? 52 : 34;
  const pos = [];
  const idx = [];
  const off = seed * 9.17;
  // three families of sea stack: flat-topped mesas, leaning fins, stepped terraces
  const kind = Math.floor(seed * 97) % 3;
  const taper = [0.2, 0.62, 0.5][kind];
  const steps = 3 + (Math.floor(seed * 53) % 3);
  const lean = crag ? [0.05, 0.32, 0.12][kind] * r : 0;
  const la = seed * 40;
  if (crag) {
    dome = [16, 5, 14][kind];
    squash = [0.85, 0.55, 0.9][kind];
  }
  for (let j = 0; j <= low + high; j++) {
    let y, R;
    if (j < low) {
      const u = 1 - j / low;
      y = -depth * u;
      R = r * Math.pow(1 - u, 0.62);
    } else {
      const u = (j - low) / high;
      const e = 1 - Math.pow(1 - u, 1.7);
      y = h * e;
      R = r * Math.pow(Math.max(0, 1 - Math.pow(e, dome)), 0.5);
      if (crag) {
        // broad at the foot, stepped back in ledges as it climbs
        const l = e * steps;
        const stepped = (Math.floor(l) + THREE.MathUtils.smoothstep(l - Math.floor(l), 0.78, 1)) / steps;
        const climb = kind === 2 ? stepped : e * 0.6 + stepped * 0.4;
        R *= 1.12 - taper * climb + 0.05 * Math.sin(y * 0.9 + seed * 20) + 0.04 * Math.sin(y * 2.3 + seed * 7);
      }
    }
    for (let i = 0; i < A; i++) {
      const a = (i / A) * Math.PI * 2;
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      const k = 1 + (0.34 + crag * 0.12) * lump(cx * 1.3 + off, (y / r) * 0.9 + off, cz * 1.3 - off);
      const lx = lean * Math.pow(Math.max(y, 0) / h, 1.6);
      pos.push(cx * R * k + Math.cos(la) * lx, y + (R / r) * lump(cx + off, 2, cz) * Math.min(h, 6) * 0.22, cz * R * k * squash + Math.sin(la) * lx);
    }
  }
  for (let j = 0; j < low + high; j++)
    for (let i = 0; i < A; i++) {
      const a = j * A + i;
      const b = j * A + ((i + 1) % A);
      idx.push(a, a + A, b, b, a + A, b + A);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const STONE = new THREE.Color("#dcc6b6");
const MOSS = [new THREE.Color("#7fa588"), new THREE.Color("#a9b777"), new THREE.Color("#5f9490")];
const SAND = new THREE.Color("#ecdcbd");

export function addRock(pile, opts, at = [0, 0, 0]) {
  const geo = rockGeometry(opts);
  const moss = MOSS[Math.floor(opts.seed * 7) % 3];
  const tops = [];
  pile.add(geo, M(...at), (col, v, n) => {
    const wob = Math.sin(v.x * 1.1) * Math.cos(v.z * 1.3) * 0.12;
    col.copy(STONE);
    if (v.y < 1.1 && v.y > -0.6 && opts.h < 12) col.copy(SAND);
    if (v.y > 1 && n.y + wob > 0.5) col.copy(moss);
    if (v.y > 1.3 && n.y > 0.72) tops.push(v.clone());
  });
  tops.ground = geo;
  return tops;
}

const LEAVES = ["#3f7f78", "#58957a", "#2f6a73", "#7fa968"];
const WARM = ["#e8825a", "#efa35c", "#d9606a"];

export function addTree(pile, at, s, rand, warm = false) {
  const lean = (rand() - 0.5) * 0.35;
  pile.add(cyl, M(at.x + lean * s, at.y + s * 0.8, at.z, 0.13 * s, 2 * s, 0.13 * s, 0, 0, -lean * 0.6), "#7b5a58");
  const pick = warm ? WARM : LEAVES;
  const col = pick[Math.floor(rand() * pick.length)];
  const count = 3 + Math.floor(rand() * 3);
  for (let k = 0; k < count; k++) {
    const a = rand() * 6.28;
    const d = k ? 0.65 * s : 0;
    const q = (k ? 0.65 + rand() * 0.35 : 1.05) * s;
    pile.add(
      small,
      M(at.x + lean * 2 * s + Math.cos(a) * d, at.y + s * (2.1 + rand() * 0.6), at.z + Math.sin(a) * d, q, q * 0.82, q),
      col,
      { sway: 0.35 * s }
    );
  }
}

export function addReeds(pile, at, rand) {
  const h = 0.8 + rand() * 1.3;
  const w = 0.06;
  const g = new THREE.BufferGeometry();
  const l = (rand() - 0.5) * 0.7;
  g.setAttribute("position", new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, l, h, l], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  pile.add(g, M(at.x, at.y - 0.1, at.z, 1, 1, 1, 0, rand() * 6.28), rand() > 0.85 ? "#f0a37a" : "#9fb77c", {
    sway: (v) => (v.y > at.y + 0.3 ? 1 : 0),
  });
}

function limb(pile, pts, r, color) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, r, 8);
  pile.add(g, M(), color);
}

/** The old tree. Returns where its swing hangs. */
export function addGreatTree(pile, y, rand) {
  const bark = "#80595c";
  limb(pile, [V(0, y - 1.5, 0), V(0.6, y + 4, 0.3), V(-0.6, y + 8, 0), V(0.6, y + 13, 0)], 1.15, bark);
  limb(pile, [V(0, y + 6, 0), V(3.5, y + 9.6, 0.8), V(8.4, y + 10.8, 1)], 0.5, bark);
  limb(pile, [V(-0.4, y + 7, 0), V(-4, y + 10, -1), V(-7, y + 13, -1.5)], 0.5, bark);
  limb(pile, [V(0, y + 8, 0), V(1, y + 11, -3), V(2, y + 14, -5)], 0.42, bark);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * 6.28;
    limb(pile, [V(0, y + 0.8, 0), V(Math.cos(a) * 1.5, y, Math.sin(a) * 1.5), V(Math.cos(a) * 3.4, y - 1.4, Math.sin(a) * 3.4)], 0.36, bark);
  }
  const cols = ["#f2a08d", "#f7c1a6", "#e87f79", "#f6d3c0", "#ee9180"];
  for (let k = 0; k < 74; k++) {
    const a = rand() * 6.28;
    const e = Math.pow(rand(), 0.6);
    const d = e * 9.4;
    const s = 1.5 + rand() * 1.6;
    const yy = y + 12.6 + Math.sqrt(1 - e * e * 0.9) * 5.4 * (0.35 + rand() * 0.65);
    pile.add(small, M(Math.cos(a) * d, yy, Math.sin(a) * d, s, s * 0.72, s), cols[Math.floor(rand() * cols.length)], { sway: 0.5 });
  }
  return V(6.6, y + 10.4, 1);
}

export function swingGeometry(len) {
  const p = new Pile();
  for (const x of [-0.75, 0.75]) p.add(cyl, M(x, -len / 2, 0, 0.045, len, 0.045), "#e9d9bd");
  p.add(box, M(0, -len, 0, 1.9, 0.14, 0.6), "#c8553d");
  return p.build();
}

export function addHouse(pile, y) {
  pile.add(box, M(0, y + 1.3, 0, 4.2, 3, 3.2), "#f4ead8");
  const roof = new THREE.CylinderGeometry(1, 1, 1, 3);
  roof.rotateX(-Math.PI / 2);
  pile.add(roof, M(0, y + 3.55, 0, 3, 1.65, 4.1), "#c8553d");
  pile.add(box, M(1.3, y + 4.6, -0.6, 0.6, 2, 0.6), "#d8b9a5");
  pile.add(box, M(0, y + 0.85, 1.62, 0.9, 1.9, 0.1), "#2f6a73");
  for (const x of [-1.35, 1.35]) pile.add(box, M(x, y + 1.6, 1.62, 0.75, 0.85, 0.1), "#6e8fa3", { glow: 1 });
  pile.add(box, M(2.12, y + 1.6, 0, 0.1, 0.85, 1), "#6e8fa3", { glow: 1 });
  pile.add(box, M(-2.12, y + 1.6, 0, 0.1, 0.85, 1), "#6e8fa3", { glow: 1 });
}

export function kiteGeometry() {
  const p = new Pile();
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([0, 1.6, 0, -1, 0.4, 0, 1, 0.4, 0, 0, -1.5, 0], 3));
  g.setIndex([0, 1, 2, 1, 3, 2]);
  g.computeVertexNormals();
  p.add(g, M(), "#e2503a");
  for (let k = 0; k < 6; k++) p.add(cone, M(Math.sin(k) * 0.3, -2.2 - k * 0.8, 0, 0.22, 0.45, 0.06), k % 2 ? "#f4ead8" : "#efa35c");
  return p.build();
}

export function addLighthouse(pile, y) {
  const t = new THREE.CylinderGeometry(1.15, 1.9, 13, 18);
  pile.add(t, M(0, y + 6, 0), (col, v) => col.set(v.y > y + 4 && v.y < y + 8.5 ? "#c8553d" : "#f4ead8"));
  pile.add(box, M(0, y + 0.7, 1.82, 0.95, 1.9, 0.3), "#2f6a73");
  pile.add(cyl, M(0, y + 12.7, 0, 1.95, 0.35, 1.95), "#514b6b");
  pile.add(cyl, M(0, y + 13.7, 0, 0.95, 1.7, 0.95), "#cfdccf");
  pile.add(cone, M(0, y + 15.3, 0, 1.5, 1.6, 1.5), "#514b6b");
  return y + 13.8;
}

/** Steps that climb out of the sea and simply stop, with somewhere to sit. */
export function stairsGeometry() {
  const p = new Pile();
  const steps = [];
  let last;
  for (let k = 0; k < 46; k++) {
    const a = k * 0.21;
    const r = 6.2 - k * 0.035;
    last = V(Math.cos(a) * r, k * 0.62 - 2, Math.sin(a) * r);
    p.add(box, M(last.x, last.y, last.z, 3, 0.34, 1.25, 0, -a, 0), k % 5 ? "#efe3d0" : "#e8c9b2");
    if (last.y > 0.2) steps.push(last.clone().setY(last.y + 0.17));
  }
  const y = last.y + 0.2;
  const w = "#c8553d";
  p.add(box, M(last.x, y + 0.75, last.z, 0.9, 0.12, 0.9), w);
  p.add(box, M(last.x, y + 1.4, last.z + 0.4, 0.9, 1.2, 0.1), w);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.add(box, M(last.x + a * 0.38, y + 0.35, last.z + b * 0.38, 0.1, 0.75, 0.1), w);
  const geo = p.build();
  geo.steps = steps;
  geo.seat = V(last.x, y + 0.81, last.z);
  return geo;
}

export function doorGeometry() {
  const p = new Pile();
  const w = "#c8452f";
  p.add(box, M(-3.7, 5, 0, 0.8, 13, 0.9), w);
  p.add(box, M(3.7, 5, 0, 0.8, 13, 0.9), w);
  p.add(box, M(0, 11.6, 0, 8.8, 0.9, 1.2), w);
  p.add(box, M(0, 12.4, 0, 7.4, 0.45, 0.9), "#e58a5e");
  // the door itself, left open
  p.add(box, M(-3.9, 5.3, 3.2, 0.3, 11.6, 6.3, 0, -0.32, 0), "#2f6a73");
  for (const yy of [2.6, 7.6]) p.add(box, M(-3.72, yy, 3.25, 0.3, 3.4, 4.2, 0, -0.32, 0), "#3f7f82");
  p.add(small, M(-4.5, 5, 5.7, 0.28), "#f0b65c");
  return p.build();
}

export function archGeometry(seed) {
  const pts = [];
  for (let k = 0; k <= 14; k++) {
    const a = (k / 14) * Math.PI * 1.16 - 0.08 * Math.PI;
    pts.push(V(Math.cos(a) * 15, Math.sin(a) * 22, Math.sin(a * 2 + seed) * 2));
  }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 4.2, 22);
  const pos = g.attributes.position;
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k);
    const y = pos.getY(k);
    const z = pos.getZ(k);
    const d = 1 + 0.2 * lump(x * 0.2 + seed, y * 0.2, z * 0.25);
    pos.setXYZ(k, x * (1 + (d - 1) * 0.5), y * (1 + (d - 1) * 0.4), z * d * 1.15);
  }
  g.computeVertexNormals();
  return g;
}

function tri(points, faces) {
  const a = [];
  for (const f of faces) for (const i of f) a.push(...points[i]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(a, 3));
  g.computeVertexNormals();
  return g;
}

export function paperBoatGeometry() {
  const p = new Pile();
  const hull = [[0, -0.15, -1], [0, -0.15, 1], [0.85, 0.62, 0], [-0.85, 0.62, 0], [0, 1.05, -2.25], [0, 1.05, 2.25]];
  p.add(tri(hull, [[0, 2, 4], [0, 1, 2], [1, 5, 2], [0, 4, 3], [0, 3, 1], [1, 3, 5]]), M(), "#fff6e6");
  const deck = [[0.72, 0.5, 0], [-0.72, 0.5, 0], [0, 0.5, -1.5], [0, 0.5, 1.5]];
  p.add(tri(deck, [[0, 2, 1], [0, 1, 3]]), M(), "#dccbb8");
  const sail = [[0, 2.15, -0.35], [0, 0.35, -1.45], [0, 0.35, 0.75], [0.34, 0.45, -0.35], [-0.34, 0.45, -0.35]];
  p.add(tri(sail, [[0, 3, 1], [0, 2, 3], [0, 1, 4], [0, 4, 2]]), M(), "#fffaf0");
  return p.build();
}

/** Trees keep their distance: never two in one spot, never one on another's head. */
export function plant(pile, tops, count, size, rand, warm = () => false, ok = () => true) {
  const taken = (pile.planted ||= []);
  for (let tries = 0, made = 0; tries < count * 12 && made < count && tops.length; tries++) {
    const at = tops[Math.floor(rand() * tops.length)];
    const s = size();
    if (!ok(at) || taken.some((q) => Math.hypot(q.x - at.x, q.z - at.z) < (q.s + s) * 1.15)) continue;
    taken.push({ x: at.x, z: at.z, s });
    addTree(pile, at, s, rand, warm());
    made++;
  }
}

export function umbrellaGeometry() {
  const p = new Pile();
  p.add(cyl, M(0, 0.62, 0, 0.022, 1.3, 0.022), "#7b5a58");
  const top = new THREE.ConeGeometry(0.92, 0.42, 8, 1, true);
  p.add(top, M(0, 1.32, 0), "#d8452f");
  p.add(small, M(0, 1.55, 0, 0.05), "#f6d3c0");
  return p.build();
}

export function rainGeometry(n = 1500) {
  const pos = [];
  const seed = [];
  const idx = [];
  for (let k = 0; k < n; k++) {
    const s = [Math.random(), Math.random(), Math.random()];
    for (const [x, y] of [[-1, 0], [1, 0], [0, 1]]) {
      pos.push(x, y, 0);
      seed.push(...s);
    }
    idx.push(k * 3, k * 3 + 1, k * 3 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("seed", new THREE.Float32BufferAttribute(seed, 3));
  g.setIndex(idx);
  return g;
}

const GINGER = "#df8a4a";
/** The pieces of a jointed cat. Limbs are one unit tall, to be stretched between joints. */
export function catParts(FUR = GINGER) {
  const one = (f) => {
    const p = new Pile();
    f(p);
    return p.build();
  };
  const CREAM = "#fbeedd";
  const limbOf = (top, bottom) => new THREE.CylinderGeometry(top, bottom, 1, 9);
  return {
    torso: one((p) => {
      p.add(ball, M(0, 0, 0, 0.172, 0.185, 0.21), FUR);
      p.add(ball, M(0, 0.015, -0.24, 0.158, 0.158, 0.36), FUR);
      p.add(ball, M(0, 0, -0.47, 0.155, 0.178, 0.17), FUR);
      p.add(ball, M(0, -0.055, -0.475, 0.118, 0.15, 0.15), CREAM);
    }),
    neck: one((p) => p.add(limbOf(0.105, 0.135), M(), FUR)),
    arm: one((p) => p.add(ball, M(0, 0.04, 0, 0.075, 0.6, 0.085), FUR)),
    thigh: one((p) => p.add(ball, M(0, 0.1, 0, 0.09, 0.66, 0.135), FUR)),
    shin: one((p) => p.add(limbOf(0.042, 0.052), M(0, -0.02, 0, 1, 1.06, 1), FUR)),
    paw: one((p) => p.add(small, M(0, 0, 0, 0.062, 0.045, 0.082), CREAM)),
    tail: Array.from({ length: 6 }, (_, k) => one((p) => p.add(ball, M(0, 0, 0.062, 0.057 - k * 0.002, 0.057 - k * 0.002, 0.15), k === 5 ? CREAM : FUR))),
  };
}
export function catHeadGeometry(FUR = GINGER) {
  const p = new Pile();
  p.add(ball, M(0, 0, 0, 0.24, 0.21, 0.22), FUR);
  p.add(ball, M(0, -0.06, -0.15, 0.12, 0.09, 0.1), "#fbeedd");
  for (const x of [-0.14, 0.14]) p.add(new THREE.ConeGeometry(0.09, 0.2, 4), M(x, 0.22, 0, 1, 1, 0.7, 0, 0, -x * 1.6), FUR);
  for (const x of [-0.09, 0.09]) p.add(small, M(x, 0.03, -0.2, 0.03, 0.04, 0.02), "#26222f");
  p.add(small, M(0, -0.03, -0.245, 0.025), "#c8553d");
  return p.build();
}
export function bottleGeometry(opened = false) {
  const p = new Pile();
  const prof = [[0, -0.8], [0.42, -0.78], [0.46, -0.6], [0.46, 0.35], [0.36, 0.62], [0.17, 0.82], [0.16, 1.2], [0.2, 1.22], [0.2, 1.32], [0, 1.32]];
  p.add(new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 16), M(), "#8fd0bb", { glow: 0.35 });
  if (opened) {
    // the letter is gone; someone has put a flower in it
    limb(p, [V(0, 0.2, 0), V(0.03, 1.3, 0), V(0.16, 2.1, 0.05)], 0.035, "#5f9490");
    for (let k = 0; k < 5; k++) p.add(small, M(0.17 + Math.cos(k * 1.257) * 0.16, 2.16, 0.05 + Math.sin(k * 1.257) * 0.16, 0.14, 0.07, 0.14), "#f7c1a6");
    p.add(small, M(0.17, 2.2, 0.05, 0.09), "#f0b65c");
    return p.build();
  }
  p.add(cyl, M(0, 1.42, 0, 0.14, 0.32, 0.14), "#c79a6b");
  p.add(cyl, M(0, -0.12, 0, 0.475, 0.75, 0.475), "#fff3da", { glow: 0.9 });
  p.add(cyl, M(0, -0.12, 0, 0.49, 0.13, 0.49), "#d8452f");
  return p.build();
}

export function whaleGeometry() {
  const N = 40;
  const A = 24;
  const pos = [];
  const idx = [];
  for (let j = 0; j <= N; j++) {
    const u = j / N;
    const z = -13 + u * 26;
    const r = 3.5 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.62)), 0.72) * (1 - u * 0.35) + 0.12;
    for (let i = 0; i < A; i++) {
      const a = (i / A) * 6.2832;
      const y = Math.sin(a);
      pos.push(Math.cos(a) * r * 1.08, y * r * (y < 0 ? 0.92 : 0.8) + (1 - u) * 0.3, z);
    }
  }
  for (let j = 0; j < N; j++)
    for (let i = 0; i < A; i++) {
      const a = j * A + i;
      const b = j * A + ((i + 1) % A);
      idx.push(a, b, a + A, b, b + A, a + A);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const p = new Pile();
  p.add(g, M(), (col, v, n) => col.set(n.y < -0.25 && v.z < 5 ? "#e9ddd2" : "#5a7793"));
  for (const s of [-1, 1]) {
    p.add(ball, M(s * 5, -1.6, -4.5, 3.4, 0.22, 1.1, 0, -s * 0.5, -s * 0.32), "#5a7793");
    p.add(ball, M(s * 2.2, 0.1, 13.6, 2.7, 0.16, 1.05, 0, -s * 0.5, 0), "#5a7793");
    p.add(small, M(s * 2.75, 0, -8.4, 0.17), "#1b2233");
  }
  p.add(ball, M(0, 2.2, 5.5, 0.18, 0.7, 1), "#5a7793");
  return p.build();
}

export function wingGeometry(side) {
  const p = new Pile();
  p.add(tri([[0, 0, -0.35], [0, 0, 0.35], [side * 1.5, 0.05, 0.3]], [[0, 1, 2]]), M(), "#fffaf0");
  return p.build();
}
export function fishGeometry() {
  const p = new Pile();
  p.add(ball, M(0, 0, 0, 0.13, 0.22, 0.52), "#f0a35c");
  p.add(tri([[0, 0, 0.4], [0, 0.26, 0.85], [0, -0.26, 0.85]], [[0, 1, 2]]), M(), "#e8825a");
  return p.build();
}
export function lanternGeometry() {
  const p = new Pile();
  p.add(new THREE.CylinderGeometry(0.62, 0.46, 1.15, 10), M(), "#ffd99a", { glow: 1 });
  return p.build();
}
export function stoneGeometry(h, seed) {
  const p = new Pile();
  addRock(p, { r: 1.05, h, depth: 3, seed, dome: 5 });
  return p.build();
}
