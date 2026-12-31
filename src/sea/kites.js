import * as THREE from "three";
import * as P from "./paint";
import { Pile } from "./things";

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const LINE = 12; // points along the string
const TAIL = 18; // and along the tail
const AWAY = 10; // seconds for one that's been let go to be out of sight

const a = V();
const b = V();
const side = V();
const view = V();

/**
 * A paper kite over every sealed bottle, in the colour of the letter inside, so that each can be found from
 * across the sea. It comes down as you get near, and when the letter's been read it's let go.
 */
export class Kites {
  constructor(sea) {
    this.sea = sea;
    for (const q of sea.bottles) {
      const colour = P.PIGMENTS[q.id];
      const body = sea.mesh(kiteGeometry(colour));
      const strings = sea.mesh(stringsGeometry(colour));
      body.rotation.order = "YXZ";
      strings.frustumCulled = false;
      sea.scene.add(body, strings);
      q.kite = { body, strings, at: body.position, show: 0, gone: 0, h: 9, held: V(), s: q.t.phase };
    }
  }

  update(dt) {
    const { sea } = this;
    const { x: wx, y: wz, z: force } = P.U.uWind.value;
    const t = sea.time;
    for (const q of sea.bottles) {
      const k = q.kite;
      const { body, strings, at, held } = k;
      // let go once the letter's been folded up again
      if (!q.read) k.gone = 0, (k.way = null);
      else if (k.gone || !sea.paused) k.gone += dt;
      const flown = k.gone / AWAY;
      const base = q.t.group.position;
      const d = Math.hypot(base.x - sea.x, base.z - sea.z);
      // over the edge of the world it would have to jump to the other side
      const want = sea.away ? 0 : (1 - smoothstep(d, 225, 265)) * (1 - smoothstep(flown, 0.55, 1));
      k.show = damp(k.show, want, 1.6, dt);
      body.visible = strings.visible = k.show > 0.01 && flown < 1;
      if (!body.visible) {
        k.new = true;
        continue;
      }
      const gust = sea.wind.gustAt(at.x, at.z);
      if (!k.gone) {
        k.h = damp(k.h, lerp(5.4, 13, smoothstep(d, 24, 95)), 0.9, dt);
        const lean = k.h * (0.34 + 0.16 * force);
        a.set(
          base.x + wx * lean - wz * Math.sin(t * 0.43 + k.s) * 1.1,
          base.y + 0.9 + k.h + Math.sin(t * 0.7 + k.s * 2) * 0.45 + (gust - 0.5) * 0.7,
          base.z + wz * lean + wx * Math.sin(t * 0.43 + k.s) * 1.1
        );
        // the world wraps round, and it goes too
        if (k.new || a.distanceTo(at) > 60) at.copy(a);
        else for (const c of ["x", "y", "z"]) at[c] = damp(at[c], a[c], 2.2, dt);
        k.new = false;
        held.set(base.x, base.y + 1.5, base.z);
      } else {
        // off ahead of us, where we can watch it go
        if (!k.way) {
          const yaw = sea.camYaw + (Math.sin(k.s * 3) > 0 ? 0.2 : -0.2);
          k.way = V(-Math.sin(yaw), 0, -Math.cos(yaw));
        }
        const go = smoothstep(k.gone, 0, 2.2);
        const speed = 15 * go + Math.max(0, sea.speed) * 0.5;
        at.addScaledVector(k.way, speed * dt);
        const off = Math.hypot(at.x - sea.camera.position.x, at.z - sea.camera.position.z);
        at.y = damp(at.y, sea.camera.position.y + off * 0.2 + Math.sin(t * 0.9 + k.s) * 0.8, 0.9 * go, dt);
        // the end of its string slips out of the water and goes with it
        for (const c of ["x", "z"]) held[c] = damp(held[c], at[c] - k.way[c] * 1.5, 1.6, dt);
        held.y = damp(held.y, at.y - 6, 1.6, dt);
      }
      // it always shows us its face, and it's a little larger than life from far away
      view.copy(sea.camera.position).sub(at);
      const far = view.length();
      const size = k.show * lerp(1, 2, smoothstep(far, 45, 150));
      const flap = Math.sin(t * 1.9 + k.s) * 0.07 + Math.sin(t * 5.3 + k.s) * 0.025 * (0.5 + gust);
      side.setFromMatrixColumn(sea.camera.matrixWorld, 0);
      const across = side.x * wx + side.z * wz;
      body.rotation.set(-0.22 + Math.sin(t * 1.1 + k.s) * 0.08, Math.atan2(view.x, view.z) + Math.sin(t * 0.8 + k.s) * 0.22, flap - across * 0.3);
      body.scale.setScalar(size);
      this.hang(k, { t, far, size, wx, wz, across });
    }
  }

  /** The string and the tail are strokes that face us, laid along a curve. */
  hang({ body, strings, at, held, s }, { t, far, size, wx, wz, across }) {
    const { position } = strings.geometry.attributes;
    const p = position.array;
    let n = 0;
    const stroke = (count, place, wide) => {
      place(0, a);
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1);
        place(Math.min(1, u + 1 / (count - 1)), b);
        if (i < count - 1) side.copy(b).sub(a).cross(view).normalize();
        const w = wide(u);
        for (const e of [w, -w]) {
          p[n++] = a.x + side.x * e;
          p[n++] = a.y + side.y * e;
          p[n++] = a.z + side.z * e;
        }
        a.copy(b);
      }
    };
    // never thinner than can be drawn
    const thin = Math.max(0.012, far * 0.0007) * Math.min(1, size);
    const sag = held.distanceTo(at) * 0.1;
    stroke(LINE, (u, out) => {
      out.lerpVectors(held, at, u);
      out.y -= Math.sin(u * Math.PI) * sag;
    }, () => thin);
    // the tail starts at the foot of the kite, and the wind takes it from there
    const foot = body.localToWorld(V(0, -2, 0));
    const right = V().setFromMatrixColumn(this.sea.camera.matrixWorld, 0);
    const long = 5.2 * size;
    stroke(TAIL, (u, out) => {
      const wave = Math.sin(t * 2.6 - u * 7.5 + s) * 0.62 * u ** 0.8 * size;
      out.copy(foot);
      out.x += (wx * 0.42 * u + right.x * across * 0.2 * u) * long + right.x * wave;
      out.z += (wz * 0.42 * u + right.z * across * 0.2 * u) * long + right.z * wave;
      out.y -= (u * 0.8 - u * u * 0.16) * long + Math.cos(t * 2.1 - u * 6 + s) * 0.18 * u * size;
    }, (u) => (0.06 + 0.2 * Math.sin(Math.PI * clamp(u * 0.86 + 0.14, 0, 1)) ** 0.7) * size);
    position.needsUpdate = true;
  }
}

/** Two folds of paper on a cross of split bamboo. */
function kiteGeometry(colour) {
  const p = new Pile();
  const light = colour.clone().lerp(new THREE.Color("#fff6e4"), 0.16);
  const top = V(0, 1.75, 0);
  const foot = V(0, -2.05, 0);
  const keel = V(0, 0.62, 0.3);
  for (const s of [-1, 1]) {
    const wing = V(s * 1.42, 0.62, -0.12);
    for (const [q, col] of [[top, s < 0 ? light : colour], [foot, s < 0 ? colour : light]]) {
      const g = new THREE.BufferGeometry().setFromPoints((q === top) === s > 0 ? [q, keel, wing] : [q, wing, keel]);
      g.computeVertexNormals();
      p.add(g, new THREE.Matrix4(), `#${col.getHexString()}`, { loud: 1, glow: 0.28 });
    }
  }
  return p.build();
}

function stringsGeometry(colour) {
  const p = new Pile();
  const UP = V(0, 1, 0);
  for (const [count, col, loud, glow] of [[LINE, new THREE.Color("#3a3540"), -0.6, 0], [TAIL, colour, 1, 0.28]]) {
    const first = p.p.length / 3;
    for (let i = 0; i < count; i++)
      for (let e = 0; e < 2; e++) {
        p.point(0, 0, 0, UP, col, 0, loud);
        p.g[p.g.length - 1] = glow;
        if (i && e) {
          const k = first + i * 2;
          p.i.push(k - 2, k - 1, k, k - 1, k + 1, k);
        }
      }
  }
  const g = p.build();
  g.attributes.position.setUsage(THREE.DynamicDrawUsage);
  return g;
}
