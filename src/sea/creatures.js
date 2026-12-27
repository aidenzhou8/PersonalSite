import * as THREE from "three";
import { Pile } from "./things";
import { fbm } from "./land";
import { puff } from "./plants";

// Everything that wakes up: see wonders.js for what they do.

const { clamp, lerp } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (hex) => new THREE.Color(hex);
const M = (x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));
const ball = new THREE.IcosahedronGeometry(1, 3);
const buffer = (attributes, index) => {
  const g = new THREE.BufferGeometry();
  for (const [name, [a, size]] of Object.entries(attributes)) g.setAttribute(name, new THREE.Float32BufferAttribute(a, size));
  if (index) g.setIndex(index);
  return g;
};

// ---------------------------------------------------------------- sheep

/** In three pieces, because two of them have to go when it turns into a cloud. */
export function sheepGeometry() {
  const wool = new Pile();
  const pale = C("#fffaf0");
  const under = C("#cbbdd6");
  [[0, 0, 0, 0.5], [0, 0.07, -0.32, 0.37], [0, 0.05, 0.34, 0.41], [0.27, -0.03, 0.05, 0.34], [-0.27, -0.03, -0.03, 0.34], [0.08, 0.22, 0.08, 0.33]].forEach(([x, y, z, s], k) =>
    wool.add(puff(k), M(x, y, z, s, s * 0.88, s * 1.05), (col, v, n) => {
      n.addScaledVector(v, 0.7).normalize();
      col.copy(pale).lerp(under, clamp(0.36 - n.y * 0.55, 0, 1));
    }, { line: 0 }));
  const face = new Pile();
  face.add(ball, M(0, 0.12, -0.74, 0.15, 0.17, 0.24, 0.35), "#4d4557");
  for (const s of [-1, 1]) {
    face.add(ball, M(s * 0.19, 0.2, -0.64, 0.12, 0.04, 0.06, 0, 0, -s * 0.4), "#4d4557");
    face.add(ball, M(s * 0.09, 0.19, -0.9, 0.025), "#fff6e6");
  }
  face.add(puff(3), M(0, 0.29, -0.62, 0.15, 0.1, 0.14), "#fffaf0", { line: 0 });
  const legs = new Pile();
  for (const [x, z] of [[-0.2, -0.3], [0.2, -0.3], [-0.2, 0.32], [0.2, 0.32]]) legs.add(new THREE.CylinderGeometry(0.05, 0.045, 0.5, 6), M(x, -0.42, z), "#4d4557");
  return { wool: wool.build(), face: face.build(), legs: legs.build() };
}

// ----------------------------------------------------------------- deer

/** A stag twenty metres high, as points: each knows its place in him, and which leg it's part of. */
export function deerGeometry(n, home, rand) {
  const parts = [
    { a: V(0, 10.3, -3.3), b: V(0, 10.45, -0.6), r: [1.95, 1.85], w: 17, round: true },
    { a: V(0, 10.5, -1.4), b: V(0, 10.7, 1.9), r: [1.75, 1.4], w: 11 },
    { a: V(0, 10.6, 1.1), b: V(0, 10.1, 3.7), r: [1.6, 1.7], w: 15, round: true },
    { a: V(0, 10.9, -3.6), b: V(0, 15.3, -5.7), r: [1.45, 0.66], w: 12 },
    { a: V(0, 15.7, -5.4), b: V(0, 14.9, -8), r: [0.76, 0.3], w: 8, round: true },
    { a: V(0, 11, 3.9), b: V(0, 9.9, 4.9), r: [0.4, 0.12], w: 1.5 },
  ];
  for (const s of [-1, 1]) {
    parts.push({ a: V(s * 0.5, 16.1, -5.2), b: V(s * 1.7, 16.7, -4.9), r: [0.26, 0.05], w: 1.6 });
    for (const [a, b, w] of [
      [[0.35, 16.3, -5.4], [1.6, 18.2, -4.6], 3], [[1.6, 18.2, -4.6], [2.3, 21, -5.8], 3.4], [[1, 17.3, -5], [1.3, 18.9, -6.8], 2.2],
      [[1.7, 18.6, -4.7], [3.4, 20.2, -4], 2.3], [[2.05, 20, -5.4], [1.3, 21.8, -5.2], 2], [[2.7, 19.5, -4.3], [3.3, 21.6, -4.8], 1.8],
    ]) parts.push({ a: V(s * a[0], a[1], a[2]), b: V(s * b[0], b[1], b[2]), r: [0.1, 0.03], w });
    const front = [s < 0 ? 0 : Math.PI, 9.6, -2.7];
    const back = [s < 0 ? Math.PI * 1.45 : Math.PI * 0.45, 9.8, 2.9];
    parts.push({ a: V(s * 1.05, 9.8, -2.7), b: V(s * 0.95, 5, -2.5), r: [0.85, 0.34], w: 5, leg: front });
    parts.push({ a: V(s * 0.95, 5, -2.5), b: V(s * 0.9, 0.1, -2.8), r: [0.32, 0.2], w: 4, leg: front });
    parts.push({ a: V(s * 1.1, 10, 2.8), b: V(s * 1.05, 5.2, 3.7), r: [1.2, 0.36], w: 6, leg: back });
    parts.push({ a: V(s * 1.05, 5.2, 3.7), b: V(s * 1, 0.1, 3.1), r: [0.33, 0.2], w: 4, leg: back });
  }
  const total = parts.reduce((k, p) => k + p.w, 0);
  const pos = [];
  const leg = [];
  const from = [];
  const seed = [];
  const x = V();
  const y = V();
  for (const p of parts) {
    const dir = p.b.clone().sub(p.a);
    const len = dir.length();
    dir.divideScalar(len);
    x.crossVectors(dir, Math.abs(dir.x) > 0.9 ? V(0, 1, 0) : V(1, 0, 0)).normalize();
    y.crossVectors(dir, x);
    const count = Math.round((n * p.w) / total);
    for (let k = 0; k < count; k++) {
      let u = (k + rand()) / count;
      let r = lerp(...p.r, u);
      if (p.round) {
        u = u * 1.3 - 0.15;
        r *= Math.sqrt(Math.max(0, 1 - Math.max(0, Math.abs(u - 0.5) - 0.32) ** 2 / 0.11));
      }
      // mostly on the skin, and enough of them within to give him some weight
      if (rand() < 0.36) r *= Math.sqrt(rand());
      const a = rand() * 6.2832;
      const q = p.a.clone().addScaledVector(dir, u * len).addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r);
      pos.push(q.x, q.y, q.z);
      leg.push(...(p.leg ?? [0, 0, 0]));
      from.push(...home());
      seed.push(rand());
    }
  }
  return buffer({ position: [pos, 3], leg: [leg, 3], from: [from, 3], seed: [seed, 1] });
}

// --------------------------------------------------------------- turtle

const SKIN = [C("#4f8581"), C("#8db79c"), C("#e9dfc0")];

/** What was under the island. Head, lids and flippers move by themselves. */
export function turtleGeometry(R) {
  const skin = (col, v, n) => {
    const spot = fbm(v.x * 1.5 + 20, v.z * 1.5 + v.y * 1.2, 5, 3);
    col.copy(SKIN[0]).lerp(SKIN[1], clamp((spot - 0.42) * 5, 0, 1));
    if (n.y < -0.35) col.lerp(SKIN[2], 0.7);
  };
  const make = (f) => {
    const p = new Pile();
    f(p);
    return p.build();
  };
  // the edge of the shell, a plate at a time
  const A = 104;
  const rows = [[0.8, 0.35], [0.95, 0.34], [1.1, -0.05], [1.26, -0.75], [1.36, -1.5], [1.33, -2.1], [1.05, -3.2], [0.4, -3.8]];
  const pos = [];
  const idx = [];
  rows.forEach(([r, y], j) => {
    for (let i = 0; i < A; i++) {
      const a = (i / A) * Math.PI * 2;
      const plate = Math.abs(((i / 8) % 1) - 0.5) * 2;
      const k = R * r * (1 + (j > 1 && j < 6 ? 0.045 * (1 - plate ** 3) : 0));
      pos.push(Math.sin(a) * k, y + (j > 0 && j < 6 ? 0.22 * (1 - plate ** 4) : 0), Math.cos(a) * k * 1.1);
      if (j) idx.push((j - 1) * A + i, j * A + i, (j - 1) * A + ((i + 1) % A), (j - 1) * A + ((i + 1) % A), j * A + i, j * A + ((i + 1) % A));
    }
  });
  const rim = buffer({ position: [pos, 3] }, idx);
  rim.computeVertexNormals();
  const shades = [C("#a97f63"), C("#c79b70"), C("#8f6a62")];
  return {
    rim: make((p) => p.add(rim, M(), (col, v, n, k) => {
      const i = k % A;
      const plate = Math.abs(((i / 8) % 1) - 0.5) * 2;
      col.copy(shades[Math.floor(i / 8) % 3]);
      if (plate > 0.86) col.multiplyScalar(0.66);
      if (Math.floor(k / A) > 4) col.copy(SKIN[2]);
    })),
    head: make((p) => {
      p.add(ball, M(0, -0.5, 2.6, 1.45, 1.25, 3.4, -0.12), skin);
      p.add(ball, M(0, 0.55, -1.2, 1.75, 1.42, 2.15, 0.06), skin);
      p.add(ball, M(0, 0.2, -2.7, 1.05, 0.8, 0.95, 0.2), skin);
      for (const s of [-1, 1]) {
        p.add(ball, M(s * 1.36, 0.95, -1.95, 0.4, 0.46, 0.46), "#1d2030");
        p.add(ball, M(s * 1.68, 1.14, -2.16, 0.11), "#fff8ea", { glow: 1 });
        p.add(ball, M(s * 0.3, 0.55, -3.52, 0.07), "#2f4f52");
      }
    }),
    lid: make((p) => p.add(ball, M(0, 0, 0, 0.5, 0.56, 0.56), skin)),
    fore: make((p) => {
      p.add(ball, M(3.7, -0.1, 0.7, 4.1, 0.34, 1.45, 0, -0.32, -0.05), skin);
      p.add(ball, M(1.1, 0, 0, 1.7, 0.6, 1.3), skin);
    }),
    hind: make((p) => p.add(ball, M(1.9, -0.1, 0.7, 2.3, 0.3, 1.15, 0, -0.5, 0), skin)),
  };
}

// ---------------------------------------------------------- harp strings

/** Ribbons from one tower to the next. `lines` are [from, to] pairs. */
export function stringsGeometry(lines) {
  const N = 36;
  const at = { position: [[], 3], to: [[], 3], along: [[], 2], id: [[], 1] };
  const idx = [];
  lines.forEach(([a, b], k) => {
    const base = at.id[0].length;
    for (let i = 0; i <= N; i++)
      for (const s of [-1, 1]) {
        at.position[0].push(a.x, a.y, a.z);
        at.to[0].push(b.x, b.y, b.z);
        at.along[0].push(i / N, s);
        at.id[0].push(k);
      }
    for (let i = 0; i < N; i++) idx.push(base + i * 2, base + i * 2 + 1, base + i * 2 + 2, base + i * 2 + 1, base + i * 2 + 3, base + i * 2 + 2);
  });
  return buffer(at, idx);
}

// ------------------------------------------------------------- cloud sea

/** Sheets of it, one above another, each with less cloud in it than the last. */
export function cloudsGeometry(sheets = 8, size = 640, gap = 0.95) {
  const pos = [];
  const layer = [];
  const idx = [];
  const n = 8;
  for (let k = 0; k < sheets; k++) {
    const base = pos.length / 3;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        pos.push((i / n - 0.5) * size, k * gap, (j / n - 0.5) * size);
        layer.push(k / (sheets - 1));
      }
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const a = base + j * (n + 1) + i;
        idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
      }
  }
  return buffer({ position: [pos, 3], layer: [layer, 1] }, idx);
}

/** The whale's elder relation, who keeps to the upper air. */
export function whiten(geometry) {
  const t = geometry.attributes.tint;
  const n = geometry.attributes.normal;
  const c = V();
  const a = C("#fffaf2");
  const b = C("#c9bfdc");
  for (let k = 0; k < t.count; k++) {
    if (t.getX(k) < 0.03) continue; // the eyes stay dark
    c.fromBufferAttribute(n, k);
    const u = clamp(0.4 - c.y * 0.6, 0, 1);
    t.setXYZ(k, lerp(a.r, b.r, u), lerp(a.g, b.g, u), lerp(a.b, b.b, u));
  }
  return geometry;
}

// --------------------------------------------------------- cave paintings

const FRAMES = 6;
export const FIGURES = ["deer", "whale", "crane", "boat", "sheep", "turtle", "fish", "sun"];

/** Drawn with a finger: every creature, in six poses, one row each. */
export function figureTexture() {
  const S = 160;
  const cv = document.createElement("canvas");
  cv.width = S * FRAMES;
  cv.height = S * FIGURES.length;
  const c = cv.getContext("2d");
  c.lineCap = c.lineJoin = "round";
  c.strokeStyle = c.fillStyle = "#fff";
  const line = (w, ...pts) => {
    c.lineWidth = w;
    c.beginPath();
    pts.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  };
  const blob = (x, y, rx, ry = rx, turn = 0) => {
    c.beginPath();
    c.ellipse(x, y, rx, ry, turn, 0, 7);
    c.fill();
  };
  const cut = (f) => {
    c.globalCompositeOperation = "destination-out";
    f();
    c.globalCompositeOperation = "source-over";
  };
  // all of them face left
  const draw = {
    deer(p) {
      blob(0, -0.04, 0.4, 0.16, 0.05);
      line(0.14, [-0.32, -0.1], [-0.5, -0.42]);
      blob(-0.6, -0.46, 0.14, 0.07, 0.35);
      line(0.035, [-0.52, -0.5], [-0.42, -0.74], [-0.52, -0.94]);
      line(0.035, [-0.44, -0.7], [-0.24, -0.88]);
      line(0.035, [-0.48, -0.62], [-0.68, -0.82]);
      line(0.05, [0.38, -0.1], [0.5, -0.2]);
      [[-0.28, 0], [-0.2, 0.5], [0.26, 0.72], [0.34, 0.22]].forEach(([x, o]) => {
        const a = Math.sin((p + o) * 6.283) * 0.24;
        const up = Math.max(0, Math.cos((p + o) * 6.283)) * 0.12;
        line(0.065, [x, 0.04], [x - a * 0.5 - up * 0.4, 0.34 - up * 0.4], [x - a * 1.15, 0.68 - up]);
      });
    },
    whale(p) {
      const a = Math.sin(p * 6.283) * 0.1;
      c.beginPath();
      c.moveTo(-0.86, 0.02);
      c.bezierCurveTo(-0.7, -0.42, 0.1, -0.36, 0.62, -0.04 + a);
      c.lineTo(0.62, 0.05 + a);
      c.bezierCurveTo(0.2, 0.34, -0.7, 0.4, -0.86, 0.02);
      c.fill();
      line(0.09, [0.6, a], [0.84, -0.18 + a * 2.4]);
      line(0.09, [0.6, a], [0.88, 0.12 + a * 2.4]);
      line(0.09, [-0.3, 0.2], [-0.14, 0.46 - a]);
      cut(() => {
        for (let k = 0; k < 4; k++) line(0.022, [-0.72 + k * 0.03, 0.08 + k * 0.05], [-0.2 + k * 0.05, 0.12 + k * 0.05]);
        blob(-0.6, -0.06, 0.03);
      });
      for (let k = 0; k < 3; k++) line(0.03, [-0.5, -0.36], [-0.62 + k * 0.12, -0.62 - (k === 1 ? 0.1 : 0) - a * 0.4]);
    },
    crane(p) {
      const f = Math.sin(p * 6.283) * 0.42;
      line(0.09, [-0.24, 0], [0.24, 0.04]);
      line(0.045, [-0.24, 0], [-0.52, -0.14], [-0.72, -0.1]);
      line(0.03, [0.24, 0.04], [0.7, 0.12]);
      line(0.1, [-0.02, 0], [0.08, -f * 0.7], [0.24, -f * 1.6]);
      line(0.075, [0.04, 0], [0.18, -f * 0.55], [0.42, -f * 1.2]);
    },
    boat(p) {
      const a = Math.sin(p * 6.283) * 0.05;
      c.save();
      c.rotate(a);
      c.beginPath();
      c.moveTo(-0.74, 0.12);
      c.lineTo(0.74, 0.12);
      c.lineTo(0.36, 0.5);
      c.lineTo(-0.36, 0.5);
      c.fill();
      c.beginPath();
      c.moveTo(-0.3, 0.06);
      c.lineTo(-0.1, -0.62);
      c.lineTo(0.02, 0.06);
      c.fill();
      // and somebody in it
      blob(0.28, -0.04, 0.12, 0.17);
      blob(0.24, -0.28, 0.1, 0.09);
      line(0.05, [0.17, -0.33], [0.16, -0.43]);
      line(0.05, [0.31, -0.33], [0.33, -0.43]);
      line(0.05, [0.38, 0.06], [0.52, -0.02], [0.5 + a * 2, -0.2]);
      c.restore();
      for (let k = 0; k < 3; k++) line(0.03, [-0.8 + k * 0.56 + a, 0.7], [-0.6 + k * 0.56 + a, 0.63], [-0.4 + k * 0.56 + a, 0.7]);
    },
    sheep(p) {
      for (let k = 0; k < 7; k++) blob(Math.cos(k * 0.9) * 0.26, Math.sin(k * 0.9) * 0.13, 0.17);
      blob(-0.48, -0.06, 0.12, 0.09, 0.5);
      [-0.22, -0.1, 0.12, 0.24].forEach((x, k) => line(0.05, [x, 0.1], [x + Math.sin(p * 6.283 + k * 1.6) * 0.09, 0.46]));
    },
    turtle(p) {
      const a = Math.sin(p * 6.283) * 0.2;
      c.beginPath();
      c.ellipse(0, 0.08, 0.48, 0.42, 0, Math.PI, 0);
      c.fill();
      blob(-0.64, 0.02, 0.15, 0.1);
      line(0.13, [-0.3, 0.12], [-0.5, 0.36 + a]);
      line(0.1, [0.32, 0.12], [0.52, 0.28 - a]);
      // with an island on its back
      line(0.04, [0.02, -0.3], [0.05, -0.62]);
      blob(0.05, -0.68, 0.17, 0.11);
      cut(() => [-0.24, 0, 0.24].forEach((x) => line(0.025, [x, 0.04], [x * 0.7, -0.24])));
    },
    fish(p) {
      [[-0.4, -0.2], [0.2, 0.05], [-0.2, 0.4]].forEach(([x, y], k) => {
        const a = Math.sin(p * 6.283 + k * 2) * 0.07;
        blob(x, y, 0.2, 0.08);
        line(0.05, [x + 0.18, y], [x + 0.32, y - 0.08 + a]);
        line(0.05, [x + 0.18, y], [x + 0.32, y + 0.08 + a]);
      });
    },
    sun(p) {
      c.lineWidth = 0.055;
      c.beginPath();
      for (let k = 0; k <= 60; k++) {
        const a = k * 0.21 + p * 1.047;
        c.lineTo(Math.cos(a) * k * 0.0075, Math.sin(a) * k * 0.0075);
      }
      c.stroke();
      for (let k = 0; k < 12; k++) {
        const a = (k + p * 2) * 0.5236;
        line(0.05, [Math.cos(a) * 0.58, Math.sin(a) * 0.58], [Math.cos(a) * 0.8, Math.sin(a) * 0.8]);
      }
    },
  };
  FIGURES.forEach((name, row) => {
    for (let k = 0; k < FRAMES; k++) {
      c.save();
      c.beginPath();
      c.rect(k * S, row * S, S, S);
      c.clip();
      c.translate((k + 0.5) * S, (row + 0.5) * S);
      c.scale(S * 0.48, S * 0.48);
      draw[name](k / FRAMES);
      c.restore();
    }
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.flipY = false;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

/** Where they are on the wall: round it, how high, how big, and which way they're going. */
export function paintingsGeometry(rand) {
  const at = { position: [[], 3], place: [[], 4], what: [[], 3] };
  const idx = [];
  const add = (name, angle, y, size, speed) => {
    const base = at.what[0].length / 3;
    const seed = rand();
    for (let i = 0; i <= 6; i++)
      for (const j of [-1, 1]) {
        at.position[0].push(i / 3 - 1, j, 0);
        at.place[0].push(angle, y, size, speed);
        at.what[0].push(FIGURES.indexOf(name), seed, (rand(), seed * 6));
      }
    for (let i = 0; i < 6; i++) idx.push(base + i * 2, base + i * 2 + 1, base + i * 2 + 2, base + i * 2 + 1, base + i * 2 + 3, base + i * 2 + 2);
  };
  // the sea along the bottom, the land above it, the sky above that
  for (let k = 0; k < 7; k++) add(k % 3 === 1 ? "turtle" : "fish", k * 0.9 + rand() * 0.3, 1.2 + rand() * 0.4, 0.8 + rand() * 0.3, 0.035);
  add("whale", 2.2, 2.6, 2.3, 0.022);
  add("whale", 5, 2.5, 1.7, 0.022);
  for (let k = 0; k < 9; k++) add("deer", k * 0.68 + rand() * 0.25, 5 + rand() * 0.8, 1.05 + rand() * 0.45, 0.05);
  for (let k = 0; k < 5; k++) add("sheep", 0.4 + k * 1.25, 4 + rand() * 0.3, 0.6 + rand() * 0.15, 0.03);
  for (let k = 0; k < 8; k++) add("crane", k * 0.78 + rand() * 0.3, 7.5 + rand() * 1.5, 0.75 + rand() * 0.3, 0.075);
  add("boat", Math.PI, 2.9, 1.9, 0); // on the wall you come in facing
  add("sun", Math.PI + 0.05, 8.6, 1.5, 0);
  return buffer(at, idx);
}
