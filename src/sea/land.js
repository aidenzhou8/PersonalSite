import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The lie of the land. Islands are height maps with a coast; trees are built
// from soft lobes; every part of the sea has rock and grass of its own.

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (hex) => new THREE.Color(hex);
const M = (x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));

// ---------------------------------------------------------------- noise

function hash(x, y, s) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 144665)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x, y, s = 0) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  let f = x - i;
  let g = y - j;
  f = f * f * (3 - 2 * f);
  g = g * g * (3 - 2 * g);
  return lerp(lerp(hash(i, j, s), hash(i + 1, j, s), f), lerp(hash(i, j + 1, s), hash(i + 1, j + 1, s), f), g);
}
export function fbm(x, y, s = 0, n = 4) {
  let sum = 0;
  let a = 0.5;
  for (let k = 0; k < n; k++, a /= 2) {
    sum += a * noise(x, y, s + k);
    x = x * 2.03 + 17.3;
    y = y * 2.03 + 9.1;
  }
  return sum / (1 - a * 2);
}
/** Like fbm, but folded, so that it comes up in crests. */
export function ridged(x, y, s = 0, n = 4) {
  let sum = 0;
  let a = 0.5;
  for (let k = 0; k < n; k++, a /= 2) {
    const f = 1 - Math.abs(noise(x, y, s + k) * 2 - 1);
    sum += a * f * f;
    x = x * 2.03 + 17.3;
    y = y * 2.03 + 9.1;
  }
  return sum / (1 - a * 2);
}

// --------------------------------------------------------------- colours

const land = (rock, dark, grass, dry, sand) => ({ rock: C(rock), dark: C(dark), grass: C(grass), dry: C(dry), sand: C(sand) });
export const LANDS = {
  rose: land("#e0c3b1", "#b8958f", "#7fa67c", "#b7bb78", "#f0dfc0"),
  slate: land("#b9b4bf", "#8b859b", "#5d9184", "#8dac77", "#ddd5ca"),
  chalk: land("#f5ecdc", "#d3c4b8", "#8cb279", "#c6ca82", "#f5e9cd"),
  gold: land("#dcbd98", "#b3917e", "#a9b46d", "#dcc77c", "#f2e0b8"),
};
const SNOW = C("#fbf6f0");
const DEEP = C("#6f8f8c");

/** Sand by the water, rock where it's steep, grass where it isn't. */
function clothe(L, seed, { path = null, steep = 0.64 } = {}) {
  return (col, v, n) => {
    const w = fbm(v.x * 0.22, v.z * 0.22, seed + 40, 3) - 0.5;
    const fine = noise(v.x * 1.1, v.z * 1.1 + v.y, seed + 50) - 0.5;
    if (v.y < -0.7) return col.copy(DEEP);
    if (n.y < steep + fine * 0.16) return col.copy(L.rock).lerp(L.dark, clamp(0.35 + w * 1.6 + fine * 0.5, 0, 1));
    if (v.y < 1.05 + w * 0.9) return col.copy(L.sand);
    col.copy(L.grass).lerp(L.dry, clamp(0.36 + w * 2.6 + fine * 0.35, 0, 1));
    if (path) col.lerp(L.sand, path(v));
  };
}

// --------------------------------------------------------------- islands

/** How far inside the coast a point is. `long` stretches the island along `turn`. */
function coastline({ R, long = 1, turn = 0, seed, wild = 0.2 }) {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return (x, z) => {
    const u = (x * c + z * s) / long;
    const v = -x * s + z * c;
    const bite = (ridged(x * 0.34 + 8, z * 0.34 + 8, seed + 60, 2) - 0.5) * Math.min(2.4, R * 0.16);
    return R * (1 + (fbm((u / R) * 1.5 + 5, (v / R) * 1.5 + 5, seed, 3) - 0.5) * 2 * wild) + bite - Math.hypot(u, v);
  };
}
const beach = (c) => (c < 0 ? Math.max(-6, c * 1.1) : Math.min(c * 0.62, 1.1 + c * 0.02));

/** A low green island: sand on one side, a small cliff on the other. */
export function meadow({ h = 3.2, face = 2.2, flat = 0, roll = 1.1, ...o }) {
  const coast = coastline(o);
  const height = (x, z) => {
    const c = coast(x, z);
    if (c < 0) return beach(c);
    const r = Math.hypot(x, z);
    const cliff = smoothstep(Math.cos(Math.atan2(z, x) - face), -0.1, 0.65);
    const crag = noise(x * 0.55, z * 0.55, o.seed + 6);
    let y = beach(c) + (h - 1.2) * smoothstep(c, lerp(0.9, 0.1, cliff), lerp(6.4, 0.9 + crag * 2.2, cliff));
    y += (fbm(x * 0.16, z * 0.16, o.seed + 9, 3) - 0.5) * roll * 2 * smoothstep(c, 2, 6);
    return flat ? lerp(h, y, smoothstep(r, flat, flat * 1.8)) : y;
  };
  return { ...o, coast, height, color: (extra) => clothe(LANDS[o.land], o.seed, extra) };
}

/** A real mountain: a few summits, with spurs that come down from them and end in the sea. */
export function mountain({ H, spurs = 7, snow = 0.5, summits, ...o }) {
  const coast = coastline({ wild: 0.34, ...o });
  const height = (x, z) => {
    const c = coast(x, z);
    if (c < 0) return beach(c);
    const wx = x + (fbm(x * 0.06, z * 0.06, o.seed + 3, 3) - 0.5) * o.R * 0.34;
    const wz = z + (fbm(x * 0.06 + 50, z * 0.06, o.seed + 3, 3) - 0.5) * o.R * 0.34;
    let body = 0;
    let near = 0;
    summits.forEach(([sx, sz, tall], k) => {
      const dx = wx - sx * o.R;
      const dz = wz - sz * o.R;
      const r = Math.hypot(dx, dz, o.R * 0.13) - o.R * 0.11; // blunted, so it isn't a needle
      const up = c / (c + r * lerp(1.4, 0.86, tall) + 0.01); // 0 on the shore, 1 at the top
      const spur = 1 - Math.abs(Math.sin(Math.atan2(dz, dx) * (spurs - k) * 0.5 + k * 1.7 + r * 0.03));
      const h = tall * Math.pow(up, 1.12) * (0.5 + 0.5 * lerp(spur, 1, Math.pow(up, 2.5)));
      // where two of them meet there's a saddle, not a seam
      body = Math.max(body, h) + 0.05 * Math.exp(-Math.abs(body - h) * 14) * Math.min(1, body * 6);
      near = Math.max(near, up);
    });
    const rough = ridged(x * 0.075 + 3, z * 0.075 + 7, o.seed, 5) - 0.42;
    return beach(c) + H * (body + 0.34 * rough * smoothstep(near, 0.02, 0.35) * (1 - near * 0.5));
  };
  const L = LANDS[o.land];
  const lower = clothe(L, o.seed);
  const color = () => (col, v, n) => {
    lower(col, v, n);
    const w = fbm(v.x * 0.16, v.z * 0.16, o.seed + 21, 3) - 0.5;
    // the trees give out, then the grass; higher still the snow lies wherever it can get a hold
    const high = v.y / H + w * 0.3;
    if (high > 0.36 && n.y >= 0.5) col.lerp(L.rock, smoothstep(high, 0.36, 0.44));
    if (high + (n.y - 0.55) * 0.55 > snow) col.copy(SNOW);
  };
  return { ...o, coast, height, color };
}

/** A tilted slab: a long green slope up from the beach that ends in a cliff. */
export function slab({ h, ...o }) {
  const coast = coastline({ wild: 0.16, ...o });
  const c0 = Math.cos(o.turn);
  const s0 = Math.sin(o.turn);
  const height = (x, z) => {
    const c = coast(x, z);
    if (c < 0) return beach(c);
    const along = clamp(((x * c0 + z * s0) / (o.R * o.long)) * 0.5 + 0.5, 0, 1);
    const top = h * Math.pow(along, 1.25) + 0.8 + (fbm(x * 0.09, z * 0.09, o.seed + 9, 3) - 0.5) * 3 * (1 - along * 0.6);
    const edge = lerp(7, 1.5 + noise(x * 0.4, z * 0.4, o.seed) * 1.3, smoothstep(along, 0.12, 0.42));
    return beach(c) + Math.max(0, top) * smoothstep(c, 0.15, edge);
  };
  return { ...o, coast, height, color: () => clothe(LANDS[o.land], o.seed) };
}

/** Rolling hills, all curves: one long back, and lesser ones leaning on it. */
export function downs({ h, ...o }) {
  const coast = coastline({ wild: 0.24, ...o });
  const c0 = Math.cos(o.turn);
  const s0 = Math.sin(o.turn);
  const hills = [[-0.5, 0.12, 0.44, 0.72], [0.06, -0.1, 0.5, 1], [0.56, 0.1, 0.4, 0.58], [0.16, 0.42, 0.34, 0.42]];
  const height = (x, z) => {
    const c = coast(x, z);
    if (c < 0) return beach(c);
    const u = (x * c0 + z * s0) / (o.R * o.long);
    const v = (-x * s0 + z * c0) / o.R;
    let y = 0;
    for (const [a, b, w, k] of hills) y = Math.max(y, k * Math.exp(-((u - a) ** 2 + ((v - b) * 0.8) ** 2) / (w * w))) + 0.12 * k * Math.exp(-((u - a) ** 2 + (v - b) ** 2) / (w * w * 1.6));
    return beach(c) + h * y * smoothstep(c, 0.3, o.R * 0.42) + (fbm(x * 0.12, z * 0.12, o.seed + 9, 2) - 0.5) * 0.8 * smoothstep(c, 1, 4);
  };
  return { ...o, coast, height, color: () => clothe(LANDS[o.land], o.seed, { steep: 0.46 }) };
}

/** A block of high ground with cliffs all round, and a stream that goes over the edge. `cave` hollows it out. */
export function plateau({ h, stream = 1.2, cave, ...o }) {
  const coast = coastline({ wild: 0.26, ...o });
  const full = (x, z) => {
    const c = coast(x, z);
    if (c < 0) return beach(c);
    const off = Math.atan2(Math.sin(Math.atan2(z, x) - stream), Math.cos(Math.atan2(z, x) - stream));
    const r = Math.hypot(x, z);
    const bed = Math.exp(-((off * r) ** 2) / 5) * smoothstep(r, 1, 9);
    const lie = (fbm(x * 0.08, z * 0.08, o.seed + 9, 3) - 0.5) * 9;
    const ledge = 0.45 + 0.55 * smoothstep(c, 3.4, 5.2);
    const cut = noise(x * 0.35, z * 0.35, o.seed + 2) * 1.4;
    return beach(c) + (h + lie * smoothstep(c, 5, 14) - bed * 2.2) * smoothstep(c, 0.4 + cut, 2.1 + cut) * lerp(1, ledge, smoothstep(noise(x * 0.12, z * 0.12, o.seed + 4), 0.45, 0.6));
  };
  const isle = { ...o, coast, height: full, full, stream, color: () => clothe(LANDS[o.land], o.seed) };
  if (!cave) return isle;
  // measured along the stream (s) and across it (u): a round room, and a way in under the falls
  const ca = Math.cos(stream);
  const sa = Math.sin(stream);
  let edge = 0;
  while (coast(ca * edge, sa * edge) > 0) edge += 0.1;
  const den = (isle.den = { ...cave, edge, ca, sa, s: edge - cave.back });
  den.local = (x, z) => [x * ca + z * sa, -x * sa + z * ca];
  den.world = (s, u) => [s * ca - u * sa, s * sa + u * ca];
  den.arch = (u) => (Math.abs(u) < den.w ? den.H * Math.sqrt(1 - (u / den.w) ** 2) : 0);
  den.wall = (y) => den.r * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, y) / den.top, 2.4)));
  den.within = (x, z) => {
    const [s, u] = den.local(x, z);
    return Math.max(den.r - Math.hypot(s - den.s, u), s > den.s ? den.w - Math.abs(u) : -99);
  };
  isle.height = (x, z) => (den.within(x, z) > -1.7 ? -4 : full(x, z));
  return isle;
}

/** The roof over the hollow, which is the same hill as before, and the inside of it. */
export function cavern(roof, inside, isle) {
  const { den, full, coast } = isle;
  const grid = (S, U, at, keep) => {
    const pos = [];
    const ok = [];
    const idx = [];
    for (const s of S)
      for (const u of U) {
        const p = at(s, u);
        pos.push(...p);
        ok.push(keep(...p, s, u));
      }
    const n = U.length;
    for (let j = 0; j < S.length - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        const a = j * n + i;
        for (const t of [[a, a + 1, a + n], [a + 1, a + n + 1, a + n]]) if (t.every((q) => ok[q])) idx.push(...t);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const span = (a, b, step) => Array.from({ length: Math.ceil((b - a) / step) + 1 }, (_, k) => a + ((b - a) * k) / Math.ceil((b - a) / step));
  const lid = grid(
    [...span(den.s - den.r - 3, den.edge - 5, 0.6), ...span(den.edge - 4.9, den.edge + 2.6, 0.14)],
    span(-den.r - 3, den.r + 3, 0.42),
    (s, u) => {
      const [x, z] = den.world(s, u);
      return [x, Math.max(full(x, z) + 0.05, s > den.s ? den.arch(u) : -9), z];
    },
    (x, y, z) => den.within(x, z) > -3 && coast(x, z) > -0.3,
  );
  roof.add(lid, M(), isle.color(), { dab: true });
  const rock = [C("#33304f"), C("#4a3f63"), C("#2f6f78")];
  const paint = (col, v) => {
    const w = fbm(v.x * 0.35 + v.y * 0.2, v.z * 0.35 + v.y * 0.5, isle.seed + 70, 3);
    col.copy(rock[0]).lerp(rock[1], clamp((w - 0.35) * 2.4, 0, 1)).lerp(rock[2], 0.75 * smoothstep(1.6 - v.y + w, 0, 1.6));
  };
  const rough = (a, y) => 1 + (fbm(Math.cos(a) * 2 + 9 + y * 0.16, Math.sin(a) * 2 + 9 - y * 0.12, isle.seed + 71, 3) - 0.5) * 0.12;
  const room = grid(
    span(0, 1, 1 / 34).map((k) => lerp(-3, den.top, 1 - Math.pow(1 - k, 1.7))),
    span(0, Math.PI * 2, Math.PI / 60),
    (y, a) => {
      const r = den.wall(y) * rough(a, y);
      const [x, z] = den.world(den.s + Math.cos(a) * r, Math.sin(a) * r);
      return [x, y, z];
    },
    (x, y, z) => {
      const [s, u] = den.local(x, z);
      return !(s > den.s && Math.abs(u) < den.w - 0.2 && y < den.arch(u) - 0.25);
    },
  );
  inside.add(room, M(), paint);
  const hall = grid(
    span(den.s + 2, den.edge + 0.25, 0.22),
    span(-0.35, Math.PI + 0.35, 0.12),
    (s, a) => {
      // a little inside the shape cut for it, so the two never share a surface
      const c = Math.cos(clamp(a, 0, Math.PI)) * den.w;
      const y = Math.sin(clamp(a, 0, Math.PI)) * den.H;
      // and opening out where it meets the room, to cover the ragged edge there
      const k = s - den.s - Math.sqrt(Math.max(0, den.wall(y) ** 2 - c * c));
      const f = 0.955 + 0.22 * (1 - smoothstep(k, -0.3, 0.9));
      const [x, z] = den.world(s, c * f);
      return [x, a < 0 || a > Math.PI ? -3 : y * f, z];
    },
    (x, y, z) => {
      const [s, u] = den.local(x, z);
      return Math.hypot(s - den.s, u) > den.wall(y) * 0.97 - 0.4;
    },
  );
  inside.add(hall, M(), paint);
}

/** Rocks that barely break the water. */
export function skerries({ h = 3, count = 7, rand, ...o }) {
  const humps = Array.from({ length: count }, (_, k) => {
    const a = rand() * 6.28;
    const d = k ? Math.sqrt(rand()) * o.R * 0.8 : 0;
    return { x: Math.cos(a) * d, z: Math.sin(a) * d * 0.6, r: (k ? 0.12 + rand() * 0.16 : 0.32) * o.R, h: (k ? 0.25 + rand() * 0.5 : 1) * h };
  });
  const height = (x, z) => {
    let y = -5;
    for (const q of humps) {
      const w = 1 + (fbm(x * 0.5, z * 0.5, o.seed, 3) - 0.5) * 0.9;
      const d = Math.hypot(x - q.x, (z - q.z) * 1.25) / (q.r * w);
      y = Math.max(y, d < 1 ? q.h * Math.pow(1 - d * d, 0.6) + (noise(x * 1.3, z * 1.3, o.seed) - 0.5) * 0.5 : -(d - 1) * q.r * 1.6);
    }
    return y;
  };
  const L = LANDS[o.land];
  return {
    ...o, humps, height, even: true,
    coast: (x, z) => Math.max(...humps.map((q) => q.r - Math.hypot(x - q.x, (z - q.z) * 1.25))),
    color: () => (col, v, n) => {
      const w = fbm(v.x * 0.5, v.z * 0.5, o.seed + 3, 3);
      col.copy(L.rock).lerp(L.dark, clamp(0.25 + w * 0.9, 0, 1));
      if (n.y > 0.8 && v.y > h * 0.62) col.lerp(L.grass, 0.75);
      if (v.y < -0.7) col.copy(DEEP);
    },
  };
}

/** Turns a height map into ground. Points follow the coast, so that cliffs stay crisp. */
export function ground(isle, { rings = 34, spokes = 96 } = {}) {
  const { R, long = 1, height, coast, even } = isle;
  const pos = [0, height(0, 0), 0];
  const idx = [];
  const far = R * long * 1.5;
  const all = rings + 3;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    let edge = R * 1.25;
    if (!even) {
      let lo = 0;
      let hi = far;
      for (let k = 0; k < 16; k++) {
        const mid = (lo + hi) / 2;
        if (coast(cx * mid, cz * mid) > 0) lo = mid;
        else hi = mid;
      }
      edge = lo;
    }
    for (let j = 1; j <= all; j++) {
      const u = Math.min(1, j / rings);
      const r = edge * (even ? u : lerp(u, 1 - Math.pow(1 - u, 1.7), 0.62)) + Math.max(0, j - rings) * 1.5;
      pos.push(cx * r, height(cx * r, cz * r), cz * r);
    }
  }
  const at = (i, j) => 1 + (i % spokes) * all + j;
  for (let i = 0; i < spokes; i++) {
    idx.push(0, at(i + 1, 0), at(i, 0));
    for (let j = 0; j < all - 1; j++) idx.push(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Adds the ground to a pile, and hands back the places where things could grow. */
export function lay(pile, isle, { rings, spokes, ...extra } = {}) {
  const g = ground(isle, { rings, spokes });
  const paint = isle.color(extra);
  const tops = [];
  tops.from = pile.p.length / 3;
  tops.to = tops.from + g.attributes.position.count;
  pile.add(g, M(), (col, v, n) => {
    paint(col, v, n);
    if (v.y > 1.3 && n.y > 0.72) tops.push(v.clone());
  }, { dab: true });
  tops.ground = g;
  return tops;
}

/** Shade on the ground under whatever has been planted there. */
export function shadow(pile, tops, planted, k = 0.76) {
  for (let i = tops.from; i < tops.to; i++) {
    const x = pile.p[i * 3];
    const z = pile.p[i * 3 + 2];
    let s = 1;
    for (const q of planted) {
      const d = Math.hypot(x - q.x - q.s * 0.15, z - q.z - q.s * 0.35) / (q.s * 1.35);
      if (d < 1) s = Math.min(s, lerp(k, 1, smoothstep(d, 0.55, 1)));
    }
    if (s < 1) for (let j = 0; j < 3; j++) pile.t[i * 3 + j] *= j === 2 ? lerp(s, 1, 0.3) : s;
  }
}

/** A pillar of rock, fluted from top to bottom by the rain. `dome` makes it a loaf instead. */
export function pillar(pile, { r, h, seed, lean = 0, dome = 0, land = "rose" }, at = [0, 0, 0]) {
  const A = 44;
  const N = 46;
  const L = LANDS[land];
  const s = Math.floor(seed * 1000);
  const pos = [];
  const idx = [];
  const la = seed * 40;
  const bend = lean * r;
  for (let j = 0; j <= N; j++) {
    const u = 1 - Math.pow(1 - j / N, 1.35);
    const y = lerp(-5, h, u);
    const k = clamp(y / h, 0, 1);
    const needle = (1 + 0.62 * Math.exp(-Math.max(0, y) / (h * 0.1)) - 0.34 * k + 0.09 * Math.sin(k * 8 + seed * 20)) * Math.sqrt(Math.max(0, 1 - Math.pow(k, 11)));
    const loaf = 1.12 * Math.pow(Math.max(0, 1 - Math.pow(k, 2.5)), 0.52);
    const R = r * lerp(needle, loaf, dome);
    for (let i = 0; i < A; i++) {
      const a = (i / A) * Math.PI * 2;
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      const flute = ridged(cx * 1.9 + 9 + y * 0.012, cz * 1.9 + 9, s, 3) - 0.45;
      const lump = fbm(cx * 1.4 + 5 + y * 0.09, cz * 1.4 + 5 - y * 0.07, s + 7, 3) - 0.5;
      const m = 1 + flute * lerp(0.5, 0.34, dome) + lump * 0.62;
      const b = bend * Math.pow(k, 1.5);
      pos.push(cx * R * m + Math.cos(la) * b, y + lump * Math.min(5, r) * k, cz * R * m * 0.9 + Math.sin(la) * b);
    }
  }
  for (let j = 0; j < N; j++)
    for (let i = 0; i < A; i++) {
      const p = j * A + i;
      const q = j * A + ((i + 1) % A);
      idx.push(p, p + A, q, q, p + A, q + A);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const tops = [];
  pile.add(g, M(...at), (col, v, n) => {
    const x = v.x - at[0];
    const z = v.z - at[2];
    // stains run down it, and green hangs over the top
    const round = 3.4 / (Math.hypot(x, z) || 1);
    const run = fbm(x * round + 20, z * round + v.y * 0.05 + 9, s + 3, 3);
    col.copy(L.rock).lerp(L.dark, clamp((run - 0.36) * 2.6, 0, 1));
    const hang = v.y / h + (run - 0.5) * 0.9 + n.y * 0.5;
    if (v.y > 1.5 && (n.y > 0.42 || hang > lerp(1.28, 0.98, dome))) col.copy(L.grass).lerp(L.dry, clamp(run * 1.8 - 0.5, 0, 1));
    if (v.y < 0.6) col.lerp(L.dark, 0.5);
    if (v.y > h * 0.3 && n.y > lerp(0.6, 0.45, dome)) tops.push(v.clone());
  }, { dab: true });
  tops.ground = g;
  return tops;
}

// ----------------------------------------------------------------- trees

export const PUFFS = Array.from({ length: 6 }, (_, s) => {
  const ico = new THREE.IcosahedronGeometry(1, 2);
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
const cone = new THREE.ConeGeometry(1, 1, 8, 1, true);

const leaf = (a, b) => [C(a), C(b)];
export const LEAVES = {
  green: [leaf("#2f6b66", "#79ad78"), leaf("#3a7a68", "#97b872"), leaf("#28616b", "#6aa386")],
  pine: [leaf("#1f5358", "#5b9478"), leaf("#245a55", "#78a071")],
  warm: [leaf("#b9535c", "#f0a06c"), leaf("#c56a4c", "#f4bd74")],
  pink: [leaf("#cf6d7a", "#fbd3c2"), leaf("#d97b7c", "#fde2d0")],
  cypress: [leaf("#234f55", "#5d8f6c"), leaf("#2a5a52", "#6f9a66")],
};
const BARK = C("#7b5a58");

/** One lobe of leaves, lit as part of the whole crown it belongs to. */
function puff(pile, heart, reach, at, size, [dark, light], rand, sway) {
  const g = PUFFS[Math.floor(rand() * PUFFS.length)];
  const tone = (rand() - 0.5) * 0.24;
  const out = V();
  pile.add(g, M(at.x, at.y, at.z, size.x, size.y, size.z, 0, rand() * 6.28, 0), (col, v, n) => {
    out.copy(v).sub(heart).divide(reach);
    col.copy(dark).lerp(light, clamp(0.46 + out.y * 0.42 + n.y * 0.2 + tone, 0, 1));
    n.addScaledVector(out.normalize(), 0.9).normalize();
  }, { sway });
}

/** A trunk or a branch, thinner towards its end. */
export function bough(pile, pts, r0, r1, color = BARK, sides = 8, steps = 14) {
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
  pile.add(g, M(), color);
}

const pick = (a, rand) => a[Math.floor(rand() * a.length)];

export const TREES = {
  /** Broad and round. */
  oak(pile, at, s, rand, leaves = LEAVES.green) {
    const lean = V((rand() - 0.3) * 0.5 * s, 0, (rand() - 0.5) * 0.4 * s);
    const top = at.clone().add(lean).setY(at.y + 1.75 * s);
    const col = pick(leaves, rand);
    bough(pile, [at.clone().setY(at.y - 0.3), at.clone().addScaledVector(lean, 0.25).setY(at.y + 0.8 * s), top], 0.17 * s, 0.09 * s);
    const heart = top.clone().setY(top.y + 0.35 * s);
    const reach = V(1.35 * s, 1.05 * s, 1.35 * s);
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4 + rand();
      const y = 1 - (k / 8) * 1.25;
      const d = Math.sqrt(Math.max(0, 1 - y * y)) * 0.74;
      const q = s * (0.56 + rand() * 0.24);
      puff(pile, heart, reach, V(heart.x + Math.cos(a) * d * reach.x, heart.y + y * 0.62 * reach.y, heart.z + Math.sin(a) * d * reach.z), V(q, q * 0.82, q), col, rand, 0.3 * s);
    }
  },
  /** An old pine on a windy shore: every one leans away from the same wind. */
  pine(pile, at, s, rand, leaves = LEAVES.pine) {
    const tall = s * (2.5 + rand() * 1.1);
    const over = s * (0.7 + rand() * 0.8);
    const side = (rand() - 0.5) * 0.7 * s;
    const pts = [V(0, -0.3, 0), V(-over * 0.18, tall * 0.35, side * 0.2), V(over * 0.35, tall * 0.7, side * 0.7), V(over, tall, side)].map((p) => p.add(at));
    bough(pile, pts, 0.17 * s, 0.05 * s, "#6f5257", 7);
    const curve = new THREE.CatmullRomCurve3(pts);
    const col = pick(leaves, rand);
    const pads = 4 + Math.floor(rand() * 2);
    for (let k = 0; k < pads; k++) {
      const u = 1 - (k / pads) * 0.56;
      const c = curve.getPointAt(u);
      const a = k * 2.5 + rand() * 0.8;
      const out = k ? s * (0.5 + rand() * 0.45) : 0;
      const heart = V(c.x + Math.cos(a) * out + s * 0.12, c.y + s * 0.12, c.z + Math.sin(a) * out);
      const wide = s * (0.62 + rand() * 0.2 + k * 0.05);
      if (k) bough(pile, [c, c.clone().lerp(heart, 0.6).setY(c.y + 0.02), heart], 0.06 * s, 0.03 * s, "#6f5257", 5, 5);
      const reach = V(wide * 1.5, s * 0.34, wide * 1.5);
      for (let q = 0; q < 3; q++) {
        const b = q * 2.1 + rand();
        const d = q ? wide * 0.62 : 0;
        puff(pile, heart, reach, V(heart.x + Math.cos(b) * d, heart.y - (q ? 0.05 * s : 0), heart.z + Math.sin(b) * d), V(wide * (q ? 0.66 : 0.9), s * (q ? 0.2 : 0.29), wide * (q ? 0.66 : 0.9)), col, rand, 0.22 * s);
      }
    }
  },
  /** Slim as a flame. */
  cypress(pile, at, s, rand, leaves = LEAVES.cypress) {
    const col = pick(leaves, rand);
    const tall = s * (2.4 + rand() * 0.9);
    bough(pile, [at.clone().setY(at.y - 0.3), at.clone().setY(at.y + 0.7 * s)], 0.1 * s, 0.08 * s, BARK, 6, 2);
    const heart = at.clone().setY(at.y + tall * 0.55);
    const reach = V(0.55 * s, tall * 0.6, 0.55 * s);
    for (const [y, w, l] of [[0.36, 0.46, 0.34], [0.58, 0.4, 0.36], [0.82, 0.26, 0.3]])
      puff(pile, heart, reach, V(at.x + (rand() - 0.5) * 0.12 * s, at.y + tall * y, at.z), V(w * s, l * tall, w * s), col, rand, 0.35 * s);
  },
  /** Small and dark, for making a forest, and a mountain look its size. */
  fir(pile, at, s, rand, leaves = LEAVES.pine) {
    const [dark, light] = pick(leaves, rand);
    const tall = s * (1.7 + rand() * 0.8);
    const spin = rand() * 6;
    for (let k = 0; k < 3; k++) {
      const w = s * (0.62 - k * 0.17);
      const y0 = at.y + tall * (0.12 + k * 0.26);
      pile.add(cone, M(at.x, y0 + tall * 0.2, at.z, w, tall * 0.44, w, 0, spin + k, 0), (col, v) => col.copy(dark).lerp(light, clamp((v.y - at.y) / tall - 0.1 + (v.y > y0 + tall * 0.2 ? 0.25 : 0), 0, 0.9)), { sway: 0.1 * s });
    }
  },
  bush(pile, at, s, rand, leaves = LEAVES.green) {
    const col = pick(leaves, rand);
    const reach = V(s, s * 0.7, s);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.2 + rand();
      const q = s * (k ? 0.45 : 0.62);
      puff(pile, at, reach, V(at.x + Math.cos(a) * (k ? 0.5 * s : 0), at.y + q * 0.45, at.z + Math.sin(a) * (k ? 0.5 * s : 0)), V(q, q * 0.75, q), col, rand, 0.15);
    }
  },
};

/** The great old tree. Returns where its swing hangs. */
export function greatTree(pile, y, rand) {
  const bark = (col, v, n) => col.set("#86605f").lerp(C("#5f4651"), clamp(0.5 - n.y * 0.4 + 0.3 * Math.sin(v.y * 2.1 + v.x * 3), 0, 1));
  bough(pile, [V(0, y - 1.5, 0), V(0.7, y + 3.4, 0.3), V(-0.5, y + 7.6, 0), V(0.5, y + 13.5, 0)], 1.45, 0.5, bark, 14, 26);
  for (const [r, ...pts] of [
    [0.62, V(0.1, y + 5.2, 0), V(3.4, y + 9.2, 0.8), V(8.6, y + 10.8, 1)],
    [0.6, V(-0.2, y + 6.2, 0), V(-3.8, y + 9.8, -1), V(-7.6, y + 12.8, -1.5)],
    [0.5, V(0, y + 7.4, 0), V(1, y + 11, -3), V(2, y + 14, -5.4)],
    [0.42, V(-0.1, y + 8, 0), V(-1.6, y + 11.4, 2.6), V(-2.6, y + 14, 5)],
    [0.3, V(4.2, y + 9.6, 0.9), V(5.6, y + 12, -0.6), V(7, y + 14.2, -2)],
  ]) bough(pile, pts, r, 0.16, bark, 10, 16);
  for (let k = 0; k < 8; k++) {
    const a = k * 0.785 + 0.2;
    const d = 3.2 + (k % 3) * 0.7;
    bough(pile, [V(Math.cos(a) * 0.4, y + 1.7, Math.sin(a) * 0.4), V(Math.cos(a) * 1.5, y + 0.35, Math.sin(a) * 1.5), V(Math.cos(a + 0.2) * d, y - 0.7, Math.sin(a + 0.2) * d)], 0.5, 0.14, bark, 8, 10);
  }
  // several clouds of blossom, one to a branch, with sky between them
  for (const [x, up, z, w, t, n] of [[0.4, 16.4, -0.4, 5.6, 3, 17], [7.2, 13.7, 0.6, 3.9, 2, 11], [-7, 14.5, -1.6, 4.4, 2.3, 13], [2.2, 15.4, -5.8, 4, 2.1, 11], [-2.8, 14.8, 5.4, 4, 2.1, 11]]) {
    const heart = V(x, y + up, z);
    const reach = V(w, t, w);
    for (let k = 0; k < n; k++) {
      const a = k * 2.4 + rand() * 0.6;
      const h = 1 - (k / (n - 1)) * 1.3;
      const d = Math.sqrt(Math.max(0, 1 - h * h)) * 0.86;
      const q = w * (0.27 + rand() * 0.15);
      puff(pile, heart, reach, V(x + Math.cos(a) * d * w, heart.y + h * 0.75 * t, z + Math.sin(a) * d * w), V(q, q * 0.74, q), pick(LEAVES.pink, rand), rand, 0.45);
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

/** Grass in drifts, thick in some places and gone in others, with flowers in it. */
export function sward(pile, isle, { count, rand, reach = isle.R * (isle.long ?? 1), petals = ["#fff2dc", "#f3b08e", "#f6d27c"], ok = () => true }) {
  const L = LANDS[isle.land];
  const p = [];
  const col = [];
  const nor = [];
  const root = L.grass.clone().multiplyScalar(0.86);
  const tip = L.dry.clone().lerp(C("#ffffff"), 0.12);
  const flower = new THREE.OctahedronGeometry(1, 0);
  for (let tries = 0, made = 0; tries < count * 9 && made < count; tries++) {
    const a = rand() * 6.28;
    const r = Math.sqrt(rand()) * reach;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (noise(x * 0.3 + 30, z * 0.3, isle.seed) < 0.5 || !ok(x, z)) continue;
    const y = isle.height(x, z);
    if (y < 1.4 || Math.abs(isle.height(x + 0.4, z) - y) + Math.abs(isle.height(x, z + 0.4) - y) > 0.5) continue;
    made++;
    const h = 0.34 + rand() * 0.42;
    for (let k = 0; k < 5; k++) {
      const b = rand() * 6.28;
      const w = 0.055;
      const ox = x + Math.cos(b) * 0.16;
      const oz = z + Math.sin(b) * 0.16;
      const lx = Math.cos(b) * h * 0.4 + 0.1;
      const lz = Math.sin(b) * h * 0.4;
      p.push(ox - Math.sin(b) * w, y - 0.05, oz + Math.cos(b) * w, ox + Math.sin(b) * w, y - 0.05, oz - Math.cos(b) * w, ox + lx, y + h * (0.7 + rand() * 0.5), oz + lz);
      nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
      col.push(root, root, tip);
    }
    if (made % 4 === 0) {
      const c = petals[Math.floor(noise(x * 0.2, z * 0.2, isle.seed + 8) * 2.99)];
      for (let k = 0; k < 3; k++) pile.add(flower, M(x + (rand() - 0.5) * 0.9, y + h * 0.75, z + (rand() - 0.5) * 0.9, 0.09, 0.07, 0.09), c, { sway: 0.4 });
    }
  }
  if (!p.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  let n = 0;
  pile.add(g, M(), (c) => c.copy(col[n++]), { sway: () => 0.5 });
}

/** A few sheep, who have never explained how they got there. */
export function sheep(pile, at, turn, s = 1) {
  const q = (x, y, z) => V(x, y, z).applyAxisAngle(V(0, 1, 0), turn).multiplyScalar(s).add(at);
  const body = q(0, 0.62, 0);
  pile.add(PUFFS[1], M(body.x, body.y, body.z, 0.42 * s, 0.4 * s, 0.6 * s, 0, turn, 0), "#fbf3e4");
  const head = q(0, 0.72, -0.62);
  pile.add(PUFFS[2], M(head.x, head.y, head.z, 0.17 * s, 0.2 * s, 0.24 * s, 0.4, turn, 0), "#4d4557");
  for (const [x, z] of [[-0.2, -0.3], [0.2, -0.3], [-0.2, 0.3], [0.2, 0.3]]) {
    const leg = q(x, 0.18, z);
    pile.add(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 5), M(leg.x, leg.y, leg.z, s), "#4d4557");
  }
}

/** The ribbon of water that goes over the plateau's edge: position, and how far down it is. */
export function fallsGeometry(isle, width = 1.5) {
  const a = isle.stream;
  const line = [];
  const land = isle.full ?? isle.height;
  let edge = 0;
  while (isle.coast(Math.cos(a) * edge, Math.sin(a) * edge) > 0) edge += 0.1;
  for (let r = edge - 9; r < edge + 0.6; r += 0.12) line.push([r, Math.max(0, land(Math.cos(a) * r, Math.sin(a) * r)) + 0.16]);
  // water doesn't climb, and once it's falling it falls clear of the rock
  for (let k = 1; k < line.length; k++) {
    line[k][1] = Math.min(line[k][1], line[k - 1][1]);
    if (line[k - 1][1] - line[k][1] > 0.12) line[k][0] = Math.max(line[k][0], line[k - 1][0]) + 0.05;
  }
  if (isle.den) for (const q of line) q[0] = Math.max(q[0], edge + 0.95 * smoothstep(16 - q[1], 0, 6) - 99 * (q[1] > 16));
  const pos = [];
  const uv = [];
  const idx = [];
  const sx = -Math.sin(a);
  const sz = Math.cos(a);
  let run = 0;
  line.forEach(([r, y], k) => {
    if (k) run += Math.hypot(r - line[k - 1][0], y - line[k - 1][1]);
    const w = width * (0.75 + 0.25 * smoothstep(line[0][1] - y, 0, 12));
    for (const s of [-1, 0, 1]) {
      const out = r + (s ? 0 : 0.22);
      pos.push(Math.cos(a) * out + sx * s * w, y, Math.sin(a) * out + sz * s * w);
      uv.push(s, run);
    }
    if (k) for (const c of [0, 1]) idx.push(k * 3 + c - 3, k * 3 + c, k * 3 + c - 2, k * 3 + c, k * 3 + c + 1, k * 3 + c - 2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.side = V(sx, 0, sz);
  g.foot = V(Math.cos(a) * line[line.length - 1][0], 0, Math.sin(a) * line[line.length - 1][0]);
  return g;
}
