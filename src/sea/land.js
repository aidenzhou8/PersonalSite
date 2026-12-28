import * as THREE from "three";

// The lie of the land. Islands are height maps with a coast, and every part of
// the sea has rock and grass of its own. What grows on them is in plants.js.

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

const LIP = [[0.5, -0.55], [0.4, -1.1], [-0.5, -1.7]];

/** How far down an island goes when it's in the air, and how high it has to be for there to be room underneath. */
export const depth = (R) => clamp(R * 0.8 + 1, 3.6, 18);
export const berth = (deep, lift) => Math.max(lift, deep + 8.5);

/**
 * The underside of an island that can leave the sea: rock that hangs to a few rough points, as if it had been
 * pulled up by the root. Gives the height at a point. The camera goes by this too, or it would take the air
 * under an island for more of the island.
 */
function underside({ R, long = 1, turn = 0, seed, coast, deep }) {
  const ca = Math.cos(turn);
  const sa = Math.sin(turn);
  return (x, z) => {
    const c = coast(x, z);
    if (c <= 0) return 0;
    const u = (x * ca + z * sa) / long;
    const v = -x * sa + z * ca;
    const in_ = clamp(c / (c + Math.hypot(u, v)), 0, 1); // 0 at the shore, 1 in the middle
    const hang = ridged((u / R) * 1.5 + 7, (v / R) * 1.5 + 7, seed + 80, 3);
    const crag = noise((x / R) * 7, (z / R) * 7, seed + 81) - 0.5;
    return -(smoothstep(c, 0, 0.6) + (deep - 1) * Math.pow(in_, 0.72) * clamp(0.3 + hang * 0.92 + crag * 0.26, 0.2, 1));
  };
}

/** Where the coast is, going out from the middle. */
function shoreAlong(coast, cx, cz, far) {
  let lo = 0;
  let hi = far;
  for (let k = 0; k < 16; k++) {
    const mid = (lo + hi) / 2;
    if (coast(cx * mid, cz * mid) > 0) lo = mid;
    else hi = mid;
  }
  return lo;
}

function belly(isle, spokes) {
  const { R, long = 1, coast, under } = isle;
  const K = Math.round(clamp(R * 0.9, 9, 22));
  const pos = [0, under(0, 0), 0];
  const idx = [];
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const edge = shoreAlong(coast, cx, cz, R * long * 1.5);
    for (let j = 0; j < K; j++) {
      const r = edge * (1 - Math.pow(j / K, 1.35));
      pos.push(cx * r, under(cx * r, cz * r), cz * r);
    }
  }
  const at = (i, j) => 1 + (i % spokes) * K + j;
  for (let i = 0; i < spokes; i++) {
    for (let j = 0; j < K - 1; j++) idx.push(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
    idx.push(at(i, K - 1), at(i + 1, K - 1), 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Turns a height map into ground. Points follow the coast, so that cliffs stay crisp. */
export function ground(isle, { rings = 34, spokes = 96 } = {}) {
  const { R, long = 1, height, coast, even, deep } = isle;
  const pos = [0, height(0, 0), 0];
  const idx = [];
  const far = R * long * 1.5;
  const all = rings + 3;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const edge = even ? R * 1.25 : shoreAlong(coast, cx, cz, far);
    for (let j = 1; j <= all; j++) {
      const u = Math.min(1, j / rings);
      const past = Math.max(0, j - rings);
      // under the water it slopes away, or, if it's ever to come out of the water, curls in to meet its underside
      const r = edge * (even ? u : lerp(u, 1 - Math.pow(1 - u, 1.7), 0.62)) + (deep && past ? LIP[past - 1][0] : past * 1.5);
      const y = height(cx * r, cz * r);
      pos.push(cx * r, deep && past ? Math.min(LIP[past - 1][1], y < -3.9 ? y : 0) : y, cz * r);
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
  if (isle.deep) {
    isle.under = underside(isle);
    const L = LANDS[isle.land];
    pile.add(belly(isle, spokes ?? 96), M(), (col, v) => {
      const w = fbm(v.x * 0.24 + v.y * 0.05, v.z * 0.24, isle.seed + 44, 3) - 0.5;
      col.copy(L.rock).lerp(L.dark, clamp(0.3 + w * 1.7 - (v.y / isle.deep) * 0.3, 0, 1));
      if (v.y > -1.6) col.lerp(L.grass, 0.35 * smoothstep(v.y, -1.6, -0.3)); // turf hangs over the edge
    }, { dab: true });
  }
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
export function pillar(pile, { r, h, seed, lean = 0, dome = 0, land = "rose", deep = 0 }, at = [0, 0, 0]) {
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
  // and a root, for when it's in the air
  if (deep) {
    const K = 14;
    let last = 0;
    for (let e = 1; e <= K; e++) {
      const t = e / K;
      const y = -5 - (deep - 5) * t;
      const first = pos.length / 3;
      for (let i = 0; i < A; i++) {
        const cx = pos[i * 3];
        const cz = pos[i * 3 + 2];
        const a = (i / A) * Math.PI * 2;
        const rough = 1 + (fbm(Math.cos(a) * 1.7 + 5 + t, Math.sin(a) * 1.7 + 5 - y * 0.16, s + 11, 3) - 0.5) * 1.1 * Math.sin(t * Math.PI);
        const in_ = Math.sqrt(Math.max(0, 1 - Math.pow(t, 1.35))) * rough;
        pos.push(cx * in_, y, cz * in_);
      }
      for (let i = 0; i < A; i++) {
        const q = (i + 1) % A;
        idx.push(first + i, last + i, first + q, first + q, last + i, last + q);
      }
      last = first;
    }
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
