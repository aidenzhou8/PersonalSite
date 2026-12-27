// A chart of the open sea. The famous places are in Sea.js; this is the rest,
// and every direction has a country of its own: needles of rock to the west,
// a mountain to the east, white cliffs beyond it, warm hills to the south.
// The ones with an `id` are only asleep: see wonders.js.

export const WORLD = [
  // the mountain, and its smaller sister across the water
  { kind: "mountain", id: "peak", at: [198, -62], R: 41, H: 66, seed: 11, land: "slate", spurs: 7, summits: [[-0.06, 0.1, 1], [0.3, -0.34, 0.66], [-0.3, 0.5, 0.45]], lift: 22, mist: 5 },
  { kind: "mountain", at: [-192, 134], R: 32, H: 41, seed: 26, land: "slate", spurs: 6, snow: 0.74, summits: [[0.22, -0.1, 1], [-0.34, 0.2, 0.78]], lift: 16, mist: 4 },

  // white cliffs, all tilted the same way by the same old accident
  { kind: "slab", id: "sheep", at: [150, 58], R: 13, long: 1.75, turn: -0.5, h: 17, seed: 31, land: "chalk", lift: 20 },
  { kind: "slab", at: [208, 112], R: 18, long: 1.6, turn: -0.42, h: 25, seed: 32, land: "chalk", lift: 30, mist: 2 },
  { kind: "slab", at: [124, 128], R: 10, long: 1.7, turn: -0.6, h: 10, seed: 35, land: "chalk", lift: 14 },

  // warm hills
  { kind: "downs", id: "deer", at: [44, 198], R: 21, long: 1.4, turn: 0.4, h: 8.5, seed: 41, land: "gold", lift: 18 },
  { kind: "downs", at: [-54, 214], R: 17, long: 1.3, turn: -0.6, h: 6.4, seed: 44, land: "gold", lift: 26 },
  { kind: "downs", at: [128, 226], R: 14, long: 1.5, turn: 0.1, h: 5.6, seed: 47, land: "gold", lift: 12 },

  // high ground with a stream on it, and a cliff the stream hasn't noticed
  { kind: "plateau", id: "falls", at: [-168, -190], R: 25, h: 29, stream: 0.86, cave: { back: 14, r: 10.5, top: 13, w: 3.9, H: 9 }, seed: 52, land: "rose", lift: 28, mist: 4 },

  // the needles. The first of them stand where the arch frames them
  { kind: "needles", at: [-72, -212], land: "rose", lift: 22, mist: 3, pillars: [[0, 0, 5.6, 47, 0, 0.5], [11, 5, 3.8, 30, 0, -0.4], [-11, 3, 4.4, 36, 0, 0.3], [4, -12, 8, 19, 1]] },
  { kind: "needles", id: "harp", at: [-186, -34], land: "rose", lift: 34, mist: 3, pillars: [[-2, -2, 7, 58, 0, 0.6], [22, 10, 4.4, 40, 0, 0.4], [-10, 25, 8.6, 25, 1], [12, -23, 3.6, 27, 0, 0.8]] },
  { kind: "needles", at: [-150, -84], land: "rose", lift: 15, pillars: [[0, 0, 9.4, 25, 1], [14, 5, 6, 15, 1], [-5, 13, 3.6, 31, 0, 0.7]] },
  { kind: "needles", at: [-236, -100], land: "rose", lift: 26, mist: 2, pillars: [[0, 0, 6.2, 50, 0, 0.4], [-12, -6, 9, 28, 1], [8, 9, 4, 33, 0, 0.5]] },
  { kind: "needles", at: [-222, 36], land: "rose", lift: 20, pillars: [[0, 0, 11, 30, 1], [15, -4, 4.6, 42, 0, 0.5]] },
  { kind: "needles", at: [134, -232], land: "slate", lift: 24, mist: 2, pillars: [[0, 0, 6, 38, 0, 0.5], [10, -6, 9, 22, 1], [-8, 7, 3.4, 24, 0, 0.6]] },

  // small green places
  { kind: "meadow", at: [-130, 62], R: 9.5, h: 3.4, face: 0.6, seed: 61, land: "rose", trees: 4, tree: "willow", bloom: "iris", lift: 12 },
  { kind: "meadow", id: "turtle", at: [106, 8], R: 8, h: 2.9, face: -1.2, seed: 62, land: "chalk", trees: 2, warm: true, lift: 19 },
  { kind: "meadow", at: [-36, 132], R: 8.5, h: 3, face: 2.8, seed: 63, land: "gold", trees: 1, tall: 4, lift: 14 },
  { kind: "meadow", at: [172, -152], R: 10.5, h: 4, face: 1.4, seed: 64, land: "slate", trees: 5, tree: "bamboo", lift: 22 },
  { kind: "meadow", at: [2, -254], R: 12, h: 4.4, face: -0.6, seed: 65, land: "rose", trees: 3, tall: 5, lift: 17 },
  { kind: "meadow", at: [-104, -172], R: 7, h: 2.8, face: 1, seed: 66, land: "rose", trees: 2, warm: true, lift: 10 },
  { kind: "meadow", at: [246, -196], R: 9, h: 3.2, face: 0, seed: 67, land: "slate", trees: 4, tree: "bamboo", bloom: "daisy", lift: 16 },
  { kind: "meadow", at: [78, 126], R: 6.5, h: 2.6, face: 2, seed: 68, land: "chalk", trees: 2, tree: "willow", bloom: "poppy", lift: 11 },

  // one tree each
  { kind: "meadow", at: [52, 2], R: 4.6, h: 2.5, face: -0.4, seed: 71, land: "rose", bloom: "iris", lone: 1.9, wild: 0.14, lift: 9 },
  { kind: "meadow", at: [-50, 20], R: 4.2, h: 2.7, face: 1.8, seed: 72, land: "slate", lone: 1.7, wild: 0.14, lift: 13 },
  { kind: "meadow", at: [146, -106], R: 4.8, h: 2.9, face: 3, seed: 73, land: "slate", lone: 2.1, wild: 0.14, lift: 8 },
  { kind: "meadow", at: [-112, 108], R: 4.4, h: 2.4, face: 0.4, seed: 74, land: "rose", lone: 1.8, wild: 0.14, lift: 15 },

  // rocks the tide forgets, and sandbanks it remembers
  { kind: "skerries", at: [126, -56], R: 9, h: 4.2, count: 8, seed: 81, land: "slate", lift: 6 },
  { kind: "skerries", at: [-108, -96], R: 8, h: 3.2, count: 7, seed: 82, land: "rose", lift: 5 },
  { kind: "skerries", at: [66, -190], R: 10, h: 6, count: 9, seed: 83, land: "slate", lift: 8 },
  { kind: "skerries", at: [18, 104], R: 7, h: 2.2, count: 6, seed: 84, land: "gold", lift: 5 },
  { kind: "skerries", at: [250, 30], R: 11, h: 7, count: 9, seed: 85, land: "slate", lift: 9 },
  { kind: "skerries", at: [-14, -128], R: 6, h: 1.8, count: 6, seed: 86, land: "rose", lift: 4 },
  { kind: "downs", at: [84, -36], R: 4.2, long: 2.6, turn: 0.35, h: 0.7, seed: 91, land: "chalk", lift: 7 },
  { kind: "downs", at: [-8, 62], R: 3.6, long: 2.4, turn: -0.3, h: 0.6, seed: 92, land: "gold", lift: 9 },
];
