import * as THREE from "three";

// The world seen from very high up: a cat, asleep. Its lines run through the
// real places in the sea (named points), with north at the top.
const PLACES = {
  door: [6, 176],
  light: [96, 128],
  tree: [26, 62],
  arch: [-34, 92],
  house: [-88, 30],
  stones: [-52, -62],
  stairs: [62, -70],
};

/** The middle of the drawing, in the world's own coordinates. */
export const CENTRE = { x: 5, z: -46 };
export const HALF = { x: 104, z: 134 };

// each stroke is a run of smooth lines; "|" lifts the smoothing to make a corner
const STROKES = [
  // the back, the hip, and round into the tail, whose tip rests under the chin
  ["arch", [-66, 68], "house", [-93, -14], "stones", [0, -87], "stairs", [98, -34], [104, 14], [84, 56]],
  [[98, -34], [72, -34], [34, -42], [-6, -36], [-32, -8], [-30, 26], [-8, 48], "tree"],
  // the head: cheek, ear, brow, ear, cheek, chin
  ["arch", [-28, 116], [-17, 136], "|", "door", "|", [23, 147], [36, 138], [52, 131], "|", "light", "|", [80, 94], [76, 72], [58, 58], "tree"],
  ["arch", [-30, 78], [-16, 66], [4, 61], "tree"],
  // closed eyes, and a nose
  [[-8, 108], [-4, 97], [6, 93], [16, 98]],
  [[40, 85], [43, 74], [53, 70], [63, 75]],
  [[14, 78], [20, 73], [28, 71]],
];

function smooth(stroke) {
  const out = [];
  let run = [];
  const flush = () => {
    if (run.length > 1) {
      const curve = new THREE.CatmullRomCurve3(run, false, "centripetal");
      out.push(...curve.getSpacedPoints(Math.max(2, Math.round(curve.getLength() / 3.3))));
    }
    run = run.slice(-1);
  };
  for (const s of stroke) {
    if (s === "|") flush();
    else {
      const [x, y] = typeof s === "string" ? PLACES[s] : s;
      run.push(new THREE.Vector3(x, 0, -y));
    }
  }
  flush();
  return out;
}

/** Every light in the drawing, and the moment (0 to 1) at which it's drawn. */
export function outline() {
  const strokes = STROKES.map(smooth);
  const total = strokes.reduce((n, s) => n + s.length, 0);
  let k = 0;
  return strokes.flatMap((s) => s.map((p) => ({ x: p.x, z: p.z, at: k++ / total })));
}

export const placeAt = (id) => ({ x: PLACES[id][0], z: -PLACES[id][1] });
export const ORDER = ["arch", "house", "stones", "stairs", "tree", "door", "light"];
