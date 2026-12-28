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

const UP = V(0, 1, 0);

/** Collects painted shapes into one geometry, so a whole island is one draw call. */
export class Pile {
  constructor() {
    this.p = [];
    this.n = [];
    this.t = [];
    this.g = [];
    this.s = [];
    this.b = [];
    this.i = [];
    this.earth = [];
  }
  /**
   * `dab`: ground, painted in separate dabs of the brush when you're close to it.
   * `loud`: in ink, whether it keeps its colour (1) or goes blacker than the rest (-1).
   * `line`: in ink, how much of an outline it's given.
   */
  add(geo, matrix, color, { glow = 0, sway = 0, dab = false, loud = 0, line = 1 } = {}) {
    const base = this.p.length / 3;
    const first = this.i.length;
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
      this.g.push(dab ? -1 : glow); // nothing that glows is ground
      this.s.push(typeof sway === "function" ? sway(v) : sway);
      this.b.push(loud, line - 1);
    }
    if (geo.index) for (let k = 0; k < geo.index.count; k++) this.i.push(base + geo.index.array[k]);
    else for (let k = 0; k < pos.count; k++) this.i.push(base + k);
    if (dab) this.earth.push({ base, count: pos.count, first, last: this.i.length });
    return this;
  }
  point(x, y, z, n, c, sway, loud) {
    this.p.push(x, y, z);
    this.n.push(n.x, n.y, n.z);
    this.t.push(c.r, c.g, c.b);
    this.g.push(0);
    this.s.push(sway);
    this.b.push(loud, -1);
  }
  /** One dab of the brush: from `a`, along `d`, as wide either side as `e`. */
  dab(a, d, e, n, c, { sway = 0.1, loud = 0, mid = 0.52 } = {}) {
    const k = this.p.length / 3;
    this.point(a.x, a.y, a.z, n, c, sway, loud);
    this.point(a.x + d.x * mid + e.x, a.y + d.y * mid + e.y, a.z + d.z * mid + e.z, n, c, sway, loud);
    this.point(a.x + d.x, a.y + d.y, a.z + d.z, n, c, sway, loud);
    this.point(a.x + d.x * mid - e.x, a.y + d.y * mid - e.y, a.z + d.z * mid - e.z, n, c, sway, loud);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** A rounder, wetter one, for petals. */
  touch(a, d, e, n, c, { sway = 0.1, loud = 0 } = {}) {
    const k = this.p.length / 3;
    this.point(a.x, a.y, a.z, n, c, sway, loud);
    for (const [u, w] of [[0.3, 0.86], [0.78, 0.8]])
      for (const q of [w, -w]) this.point(a.x + d.x * u + e.x * q, a.y + d.y * u + e.y * q, a.z + d.z * u + e.z * q, n, c, sway, loud);
    this.point(a.x + d.x, a.y + d.y, a.z + d.z, n, c, sway, loud);
    this.i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4, k + 3, k + 5, k + 4);
  }
  /** One flick of it: thick where it starts, and gone by the end. */
  flick(a, d, e, n, c, { sway = 0.1, loud = 0 } = {}) {
    const k = this.p.length / 3;
    this.point(a.x - e.x, a.y - e.y, a.z - e.z, n, c, sway, loud);
    this.point(a.x + e.x, a.y + e.y, a.z + e.z, n, c, sway, loud);
    this.point(a.x + d.x, a.y + d.y, a.z + d.z, n, c, sway, loud);
    this.i.push(k, k + 1, k + 2);
  }
  /** A blade of grass, or a stem: up from its root, and over. */
  blade(x, y, z, dx, dy, dz, ex, ez, root, tip, sway, loud) {
    const k = this.p.length / 3;
    const n = UP;
    this.point(x - ex, y, z - ez, n, root, 0.06, loud);
    this.point(x + ex, y, z + ez, n, root, 0.06, loud);
    this.point(x + dx * 0.3 - ex * 0.8, y + dy * 0.6, z + dz * 0.3 - ez * 0.8, n, root, sway * 0.45, loud);
    this.point(x + dx * 0.3 + ex * 0.8, y + dy * 0.6, z + dz * 0.3 + ez * 0.8, n, root, sway * 0.45, loud);
    this.point(x + dx, y + dy, z + dz, n, tip, sway, loud);
    this.i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4);
    this.tip = [x + dx, y + dy, z + dz];
  }
  build() {
    const g = new THREE.BufferGeometry();
    const set = (name, a, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, size));
    set("position", this.p, 3);
    set("normal", this.n, 3);
    set("tint", this.t, 3);
    set("glow", this.g, 1);
    set("sway", this.s, 1);
    g.setAttribute("brush", new THREE.BufferAttribute(Int8Array.from(this.b, (v) => Math.round(v * 127)), 2, true));
    g.setIndex(this.i);
    if (this.earth.length && Pile.dabs) {
      const apart = new Int8Array(this.g.length * 4);
      for (const q of this.earth) palette(this, q, apart);
      g.setAttribute("apart", new THREE.BufferAttribute(apart, 4, true));
    }
    return g;
  }
}

Pile.dabs = true; // whether anyone will be painting them

/**
 * The two colours that meet around each point of the ground: how far apart they are, and where between
 * them this point falls. Between corners a colour can only melt into the next; knowing both, the brush
 * can lay down one or the other, with an edge. See FRAG in paint.js.
 */
function palette({ t, i }, { base, count, first, last }, apart) {
  // who is next to whom: going round each triangle, everyone names the next
  const start = new Uint32Array(count + 1);
  for (let k = first; k < last; k++) start[i[k] - base + 1]++;
  for (let k = 0; k < count; k++) start[k + 1] += start[k];
  const next = new Uint32Array(last - first);
  const at = start.slice();
  for (let k = first; k < last; k += 3) {
    const a = i[k] - base;
    const b = i[k + 1] - base;
    const c = i[k + 2] - base;
    next[at[a]++] = b;
    next[at[b]++] = c;
    next[at[c]++] = a;
  }
  const spread = (from, size, times) => {
    let a = from;
    let b = new Float32Array(a.length);
    for (let n = 0; n < times; n++) {
      for (let v = 0, o = 0; v < count; v++, o += size) {
        const e = start[v + 1];
        for (let c = 0; c < size; c++) b[o + c] = a[o + c];
        for (let k = start[v]; k < e; k++) {
          const q = next[k] * size;
          for (let c = 0; c < size; c++) b[o + c] += a[q + c];
        }
        const w = 1 / (e - start[v] + 1);
        for (let c = 0; c < size; c++) b[o + c] *= w;
      }
      [a, b] = [b, a === from ? new Float32Array(a.length) : a];
    }
    return a;
  };
  const own = new Float32Array(count * 3);
  for (let k = 0; k < own.length; k++) own[k] = t[base * 3 + k];
  const mean = spread(own, 3, 6);
  // the direction in which colour changes most around here
  const vary = new Float32Array(count * 6);
  for (let v = 0; v < count; v++) {
    const r = own[v * 3] - mean[v * 3];
    const g = own[v * 3 + 1] - mean[v * 3 + 1];
    const b = own[v * 3 + 2] - mean[v * 3 + 2];
    const o = v * 6;
    vary[o] = r * r;
    vary[o + 1] = g * g;
    vary[o + 2] = b * b;
    vary[o + 3] = r * g;
    vary[o + 4] = r * b;
    vary[o + 5] = g * b;
  }
  const wide = spread(vary, 6, 4);
  const parts = new Float32Array(count * 8);
  for (let v = 0; v < count; v++) {
    const o = v * 6;
    const rr = wide[o], gg = wide[o + 1], bb = wide[o + 2], rg = wide[o + 3], rb = wide[o + 4], gb = wide[o + 5];
    let x = 1, y = 0.35, z = 0.5;
    for (let n = 0; n < 5; n++) {
      const p = rr * x + rg * y + rb * z;
      const q = rg * x + gg * y + gb * z;
      const s = rb * x + gb * y + bb * z;
      const l = 1 / (Math.sqrt(p * p + q * q + s * s) || 1);
      x = p * l;
      y = q * l;
      z = s * l;
    }
    const way = x + y * 0.35 + z * 0.5 < 0 ? -1 : 1;
    const q = v * 3;
    const s = ((own[q] - mean[q]) * x + (own[q + 1] - mean[q + 1]) * y + (own[q + 2] - mean[q + 2]) * z) * way;
    const k = THREE.MathUtils.smoothstep(s / (Math.sqrt(rr + gg + bb) + 1e-4), -0.7, 0.7);
    for (let c = 0; c < 3; c++) {
      parts[v * 8 + c] = own[q + c] * k;
      parts[v * 8 + 4 + c] = own[q + c] * (1 - k);
    }
    parts[v * 8 + 3] = k;
    parts[v * 8 + 7] = 1 - k;
  }
  const both = spread(parts, 8, 4);
  for (let v = 0; v < count; v++) {
    const o = (base + v) * 4;
    const q = v * 8;
    if (both[q + 3] < 0.03 || both[q + 7] < 0.03) continue;
    let far = 1e-5;
    let s = 0;
    for (let c = 0; c < 3; c++) {
      const a = both[q + c] / both[q + 3];
      const b = both[q + 4 + c] / both[q + 7];
      far += (a - b) * (a - b);
      s += (own[v * 3 + c] - (a + b) / 2) * (a - b);
      apart[o + c] = Math.round(127 * (a - b));
    }
    apart[o + 3] = Math.round(127 * THREE.MathUtils.clamp(s / far, -1, 1));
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

/** One standing stone: rounded above the water, tapering to a root below it. */
function rockGeometry({ r, h, depth, seed, dome = 3 }) {
  const A = 40;
  const low = 8;
  const high = 26;
  const pos = [];
  const idx = [];
  const off = seed * 9.17;
  for (let j = 0; j <= low + high; j++) {
    let y, R;
    if (j < low) {
      const u = 1 - j / low;
      y = -depth * u;
      R = r * Math.pow(1 - u, 0.62);
    } else {
      const e = 1 - Math.pow(1 - (j - low) / high, 1.7);
      y = h * e;
      R = r * Math.pow(Math.max(0, 1 - Math.pow(e, dome)), 0.5);
    }
    for (let i = 0; i < A; i++) {
      const a = (i / A) * Math.PI * 2;
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      const k = 1 + 0.34 * lump(cx * 1.3 + off, (y / r) * 0.9 + off, cz * 1.3 - off);
      pos.push(cx * R * k, y + (R / r) * lump(cx + off, 2, cz) * Math.min(h, 6) * 0.22, cz * R * k);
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

function limb(pile, pts, r, color) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, r, 8);
  pile.add(g, M(), color);
}

export function swingGeometry(len) {
  const p = new Pile();
  for (const x of [-0.75, 0.75]) p.add(cyl, M(x, -len / 2, 0, 0.045, len, 0.045), "#e9d9bd", { line: 0, loud: -0.8 });
  p.add(box, M(0, -len, 0, 1.9, 0.14, 0.6), "#c8553d");
  return p.build();
}

/** Somebody's house. The door faces +z, and somebody has clearly been looking after it. */
export function addHouse(pile, y, rand) {
  const wall = "#f7eddb";
  const wood = "#8a6460";
  const teal = "#2f6a73";
  const jitter = (hex, k) => new THREE.Color(hex).multiplyScalar(1 + (rand() - 0.5) * k);
  // rough stones along the bottom, plaster above
  pile.add(box, M(0, y + 0.1, 0, 4.36, 0.9, 3.36), "#c9b3a8");
  for (let k = 0; k < 26; k++) {
    const side = k % 4;
    const u = rand() - 0.5;
    const at = side < 2 ? [u * 4.1, side ? 1.68 : -1.68] : [side === 2 ? 2.18 : -2.18, u * 3.1];
    pile.add(small, M(at[0], y + 0.15 + rand() * 0.34, at[1], 0.2 + rand() * 0.12, 0.13, 0.2 + rand() * 0.1), jitter(k % 3 ? "#bba49c" : "#d9c5b6", 0.2));
  }
  pile.add(box, M(0, y + 1.6, 0, 4.2, 2.5, 3.2), wall);
  const gable = new THREE.BufferGeometry();
  gable.setAttribute("position", new THREE.Float32BufferAttribute([-2.1, 0, 0, 2.1, 0, 0, 0, 1.78, 0], 3));
  gable.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  pile.add(gable, M(0, y + 2.84, 1.6), wall);
  pile.add(gable, M(0, y + 2.84, -1.6, 1, 1, 1, 0, Math.PI, 0), wall);
  for (const z of [1.63, -1.63]) {
    pile.add(box, M(0, y + 2.86, z, 4.3, 0.15, 0.1), wood);
    pile.add(box, M(0, y + 3.6, z, 0.13, 1.5, 0.08), wood);
  }
  // the roof goes on in courses, no two quite the same red
  const slope = Math.atan2(1.78, 2.1);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const u = (k + 0.5) / 6;
      const out = 2.62 * (1 - u);
      for (let q = 0; q < 5; q++)
        pile.add(box, M(s * out, y + 4.72 - out * Math.tan(slope) + 0.02 + rand() * 0.03, (q - 2) * 0.84, 0.66, 0.13, 0.86, 0, 0, -s * (slope - 0.12)), jitter("#c9553c", 0.26));
    }
    for (const z of [2.13, -2.13]) pile.add(box, M(s * 1.31, y + 4.62 - 1.31 * Math.tan(slope), z, 3.42, 0.2, 0.1, 0, 0, -s * slope), "#fdf3e2");
  }
  pile.add(cyl, M(0, y + 4.8, 0, 0.13, 4.3, 0.13, Math.PI / 2), "#a8432f");
  // the chimney
  pile.add(box, M(1.2, y + 4.5, -0.7, 0.66, 2.1, 0.66), "#cdaa9b");
  pile.add(box, M(1.2, y + 5.55, -0.7, 0.84, 0.16, 0.84), "#b08d84");
  pile.add(cyl, M(1.2, y + 5.82, -0.7, 0.17, 0.42, 0.17), "#b5533f");

  const window_ = (x, yy, z, turn, w = 0.74) => {
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const put = (dx, dy, dz, sx, sy, sz, col, o) => pile.add(box, M(x + dx * c + dz * s, yy + dy, z - dx * s + dz * c, sx, sy, sz, 0, turn, 0), col, o);
    put(0, 0, 0, w + 0.2, 1.06, 0.1, "#fdf6e8");
    put(0, 0, 0.04, w, 0.86, 0.08, "#7590a2", { glow: 1 });
    put(0, 0, 0.09, 0.06, 0.86, 0.04, "#fdf6e8");
    put(0, 0.08, 0.09, w, 0.06, 0.04, "#fdf6e8");
    for (const d of [-1, 1]) put(d * (w / 2 + 0.3), 0, 0.05, 0.36, 1.02, 0.08, teal);
    // a box of something red under each
    put(0, -0.66, 0.17, w + 0.24, 0.2, 0.26, wood);
    for (let k = 0; k < 6; k++) {
      const dx = (k / 5 - 0.5) * w;
      pile.add(small, M(x + dx * c + 0.2 * s, yy - 0.5 + rand() * 0.08, z - dx * s + 0.2 * c, 0.12, 0.1, 0.12), k % 2 ? "#6d9a6c" : k % 4 ? "#e8685a" : "#f7c1a6", { sway: 0.1 });
    }
  };
  for (const x of [-1.3, 1.3]) window_(x, y + 1.82, 1.6, 0, 0.62);
  window_(2.1, y + 1.82, 0.1, Math.PI / 2);
  window_(-2.1, y + 1.82, 0.1, -Math.PI / 2);
  window_(-0.95, y + 1.82, -1.6, Math.PI);
  window_(1.05, y + 1.82, -1.6, Math.PI);
  // the door, its step, and the lamp over it
  pile.add(box, M(0, y + 1.22, 1.62, 1.12, 2.1, 0.1), "#fdf6e8");
  pile.add(box, M(0, y + 1.17, 1.67, 0.88, 1.95, 0.1), teal);
  pile.add(box, M(0, y + 1.72, 1.73, 0.4, 0.42, 0.03), "#7590a2", { glow: 1 });
  pile.add(small, M(0.3, y + 1.1, 1.75, 0.06), "#f0b65c");
  pile.add(box, M(0, y + 0.16, 2, 1.5, 0.2, 0.75), "#d9c5b6");
  pile.add(small, M(0.0, y + 2.52, 1.82, 0.13, 0.17, 0.13), "#ffd99a", { glow: 1 });
  // roses have got as far as the eaves
  for (let k = 0; k < 46; k++) {
    const u = rand();
    const up = u * 2.7;
    const x = -2.02 + Math.sin(u * 5) * 0.16 + (rand() - 0.5) * 0.5 * (0.4 + u);
    pile.add(small, M(x + u * u * 0.7, y + 0.2 + up, 1.72, 0.17, 0.15, 0.1), k % 4 === 0 ? "#f28f86" : k % 7 === 0 ? "#fbd3c2" : k % 2 ? "#5f8f6b" : "#7ba673", { sway: 0.08 });
  }
}

/** Things around a house: a washing line, a fence, a woodpile. `y` gives the height of the ground. */
export function addYard(pile, y, rand) {
  const wood = "#9b7a6c";
  const [ax, az, bx, bz] = [-6.4, -3.4, -3.4, -6.4];
  for (const [x, z] of [[ax, az], [bx, bz]]) {
    pile.add(cyl, M(x, y(x, z) + 1.05, z, 0.07, 2.5, 0.07), wood);
    pile.add(box, M(x, y(x, z) + 2.15, z, 0.7, 0.08, 0.08, 0, Math.PI / 4, 0), wood);
  }
  const top = Math.min(y(ax, az), y(bx, bz)) + 2.05;
  const turn = Math.atan2(-(bz - az), bx - ax);
  const long = Math.hypot(bx - ax, bz - az);
  pile.add(cyl, M((ax + bx) / 2, top, (az + bz) / 2, 0.018, long, 0.018, 0, turn, Math.PI / 2), "#fdf6e8");
  ["#fdf6e8", "#e8685a", "#8fb4b8", "#fdf6e8", "#f0c47c"].forEach((col, k) => {
    const u = 0.16 + k * 0.17;
    const h = [0.95, 0.6, 0.75, 1.05, 0.55][k];
    const cloth = new THREE.PlaneGeometry(0.52, h, 1, 3);
    cloth.translate(0, -h / 2, 0);
    pile.add(cloth, M(ax + (bx - ax) * u, top, az + (bz - az) * u, 1, 1, 1, 0, turn, 0), col, { sway: (v) => (top - v.y) * 1.3 });
  });
  // pickets either side of the path, not quite straight
  for (const s of [-1, 1])
    for (let k = 0; k < 7; k++) {
      const z = 3.9 + k * 0.62;
      const x = s * 1.25 + Math.sin(z * 0.7) * 0.5;
      if (y(x, z) < 1.7) continue;
      pile.add(box, M(x, y(x, z) + 0.34, z, 0.09, 0.95, 0.16, (rand() - 0.5) * 0.12, 0, (rand() - 0.5) * 0.12), "#fdf3e2");
      if (k < 6 && y(x, z + 0.62) > 1.7) pile.add(box, M(s * 1.25 + Math.sin((z + 0.31) * 0.7) * 0.5, y(x, z) + 0.5, z + 0.31, 0.06, 0.09, 0.7), "#fdf3e2");
    }
  for (let k = 0; k < 9; k++) {
    const row = k < 5 ? 0 : 1;
    const x = 2.62 + (row ? 0.02 : 0);
    const z = -1.3 + (row ? k - 4.5 : k) * 0.3;
    pile.add(cyl, M(x, y(2.6, -0.7) + 0.16 + row * 0.27, z, 0.15, 0.7, 0.15, 0, 0, Math.PI / 2), k % 2 ? "#c79a7c" : "#a97f6e");
  }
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
  const t = new THREE.CylinderGeometry(1.15, 1.9, 13, 18, 40);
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
  // below the water each leg comes to a point, for when it's out of the water
  const round = 23;
  for (let end = 0; end < 2; end++)
    for (let j = 0; j < 7; j++) {
      const row = (end ? 90 - j : j) * round;
      const mid = V(0, 0, 0);
      for (let i = 0; i < round - 1; i++) mid.add(V(pos.getX(row + i), pos.getY(row + i), pos.getZ(row + i)));
      mid.divideScalar(round - 1);
      const t = 1 - j / 7;
      const in_ = Math.sqrt(1 - t * t);
      for (let i = 0; i < round; i++)
        pos.setXYZ(row + i, mid.x + (pos.getX(row + i) - mid.x) * in_, mid.y - 6 * Math.pow(t, 1.5) + (pos.getY(row + i) - mid.y) * in_, mid.z + (pos.getZ(row + i) - mid.z) * in_);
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
  p.add(tri([[0, 0, -0.35], [0, 0, 0.35], [side * 1.5, 0.05, 0.3]], [[0, 1, 2]]), M(), "#fffaf0", { line: 0, loud: -1 });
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
  p.add(rockGeometry({ r: 1.05, h, depth: 3, seed, dome: 5 }), M(), (col, v, n) => {
    col.copy(STONE).multiplyScalar(0.94 + 0.12 * Math.sin(v.y * 1.3 + seed * 30));
    if (v.y > 1 && n.y + Math.sin(v.x * 1.1) * Math.cos(v.z * 1.3) * 0.12 > 0.5) col.copy(MOSS[Math.floor(seed * 7) % 3]);
  }, { dab: true });
  return p.build();
}
