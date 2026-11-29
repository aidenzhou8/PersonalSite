/**
 * Einstein Tile Pattern Generator
 * Port of https://github.com/asmoly/Einstein_Tile_Generator
 * Based on: Smith, Myers, Kaplan & Goodman-Strauss (2023) - An aperiodic monotile
 */

const PI = Math.PI;
const Y_AXIS = { x: 0.5, y: 0.8660254037844386 };

function vec(x, y) {
  return { x, y };
}

function hexToCart(x, y) {
  return vec(x + Y_AXIS.x * y, Y_AXIS.y * y);
}

const identity = [1, 0, 0, 0, 1, 0];

function invertMat(mat) {
  const det = mat[0] * mat[4] - mat[1] * mat[3];
  return [
    mat[4] / det, -mat[1] / det, (mat[1] * mat[5] - mat[2] * mat[4]) / det,
    -mat[3] / det, mat[0] / det, (mat[2] * mat[3] - mat[0] * mat[5]) / det,
  ];
}

function matMul(A, B) {
  return [
    A[0] * B[0] + A[1] * B[3], A[0] * B[1] + A[1] * B[4], A[0] * B[2] + A[1] * B[5] + A[2],
    A[3] * B[0] + A[4] * B[3], A[3] * B[1] + A[4] * B[4], A[3] * B[2] + A[4] * B[5] + A[5],
  ];
}

function vecAdd(p, q) {
  return vec(p.x + q.x, p.y + q.y);
}

function vecSub(p, q) {
  return vec(p.x - q.x, p.y - q.y);
}

function getRotMat(angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [c, -s, 0, s, c, 0];
}

function getTranslMat(tx, ty) {
  return [1, 0, tx, 0, 1, ty];
}

function getRotMatAboutPoint(p, angle) {
  return matMul(getTranslMat(p.x, p.y), matMul(getRotMat(angle), getTranslMat(-p.x, -p.y)));
}

function matVecMul(M, P) {
  return vec(M[0] * P.x + M[1] * P.y + M[2], M[3] * P.x + M[4] * P.y + M[5]);
}

function matchSegment(p, q) {
  return [q.x - p.x, p.y - q.y, p.x, q.y - p.y, q.x - p.x, p.y];
}

function matchShapes(p1, q1, p2, q2) {
  return matMul(matchSegment(p2, q2), invertMat(matchSegment(p1, q1)));
}

function getIntersectPoint(p1, q1, p2, q2) {
  const d = (q2.y - p2.y) * (q1.x - p1.x) - (q2.x - p2.x) * (q1.y - p1.y);
  const uA = ((q2.x - p2.x) * (p1.y - p2.y) - (q2.y - p2.y) * (p1.x - p2.x)) / d;
  return vec(p1.x + uA * (q1.x - p1.x), p1.y + uA * (q1.y - p1.y));
}

export const HAT_OUTLINE = [
  hexToCart(0, 0), hexToCart(-1, -1), hexToCart(0, -2), hexToCart(2, -2),
  hexToCart(2, -1), hexToCart(4, -2), hexToCart(5, -1), hexToCart(4, 0),
  hexToCart(3, 0), hexToCart(2, 2), hexToCart(0, 3), hexToCart(0, 2),
  hexToCart(-1, 2),
];

const hatOutline = HAT_OUTLINE;

const RULES = [
  ['H'],
  [0, 0, 'P', 2],
  [1, 0, 'H', 2],
  [2, 0, 'P', 2],
  [3, 0, 'H', 2],
  [4, 4, 'P', 2],
  [0, 4, 'F', 3],
  [2, 4, 'F', 3],
  [4, 1, 3, 2, 'F', 0],
  [8, 3, 'H', 0],
  [9, 2, 'P', 0],
  [10, 2, 'H', 0],
  [11, 4, 'P', 2],
  [12, 0, 'H', 2],
  [13, 0, 'F', 3],
  [14, 2, 'F', 1],
  [15, 3, 'H', 4],
  [8, 2, 'F', 1],
  [17, 3, 'H', 0],
  [18, 2, 'P', 0],
  [19, 2, 'H', 2],
  [20, 4, 'F', 3],
  [20, 0, 'P', 2],
  [22, 0, 'H', 2],
  [23, 4, 'F', 3],
  [23, 0, 'F', 3],
  [16, 0, 'P', 2],
  [9, 4, 0, 2, 'T', 2],
  [4, 0, 'F', 3],
];

function HInit() {
  const H_outline = [
    vec(0, 0), vec(4, 0), vec(4.5, Y_AXIS.y), vec(2.5, 5 * Y_AXIS.y),
    vec(1.5, 5 * Y_AXIS.y), vec(-Y_AXIS.x, Y_AXIS.y),
  ];
  const meta = { type: 'H', shape: H_outline, width: 2, children: [] };
  meta.addChild = (T, geom) => meta.children.push({ T, geom });
  meta.addChild(matchShapes(hatOutline[5], hatOutline[7], H_outline[5], H_outline[0]), { shape: hatOutline, draw: () => {} });
  meta.addChild(matchShapes(hatOutline[9], hatOutline[11], H_outline[1], H_outline[2]), { shape: hatOutline, draw: () => {} });
  meta.addChild(matchShapes(hatOutline[5], hatOutline[7], H_outline[3], H_outline[4]), { shape: hatOutline, draw: () => {} });
  meta.addChild(matMul(getTranslMat(2.5, Y_AXIS.y), matMul(
    [-Y_AXIS.x, -Y_AXIS.y, 0, Y_AXIS.y, -Y_AXIS.x, 0],
    [Y_AXIS.x, 0, 0, 0, -Y_AXIS.x, 0]
  )), { shape: hatOutline, draw: () => {} });
  return meta;
}

function TInit() {
  const T_outline = [vec(0, 0), vec(3, 0), vec(1.5, 3 * Y_AXIS.y)];
  const meta = { type: 'T', shape: T_outline, width: 2, children: [] };
  meta.addChild = (T, geom) => meta.children.push({ T, geom });
  meta.addChild([Y_AXIS.x, 0, Y_AXIS.x, 0, Y_AXIS.x, Y_AXIS.y], { shape: hatOutline, draw: () => {} });
  return meta;
}

function PInit() {
  const P_outline = [vec(0, 0), vec(4, 0), vec(3, 2 * Y_AXIS.y), vec(-1, 2 * Y_AXIS.y)];
  const meta = { type: 'P', shape: P_outline, width: 2, children: [] };
  meta.addChild = (T, geom) => meta.children.push({ T, geom });
  meta.addChild([Y_AXIS.x, 0, 1.5, 0, Y_AXIS.x, Y_AXIS.y], { shape: hatOutline, draw: () => {} });
  meta.addChild(matMul(getTranslMat(0, 2 * Y_AXIS.y), matMul(
    [Y_AXIS.x, Y_AXIS.y, 0, -Y_AXIS.y, Y_AXIS.x, 0],
    [Y_AXIS.x, 0, 0, 0, Y_AXIS.x, 0]
  )), { shape: hatOutline, draw: () => {} });
  return meta;
}

function FInit() {
  const F_outline = [vec(0, 0), vec(3, 0), vec(3.5, Y_AXIS.y), vec(3, 2 * Y_AXIS.y), vec(-1, 2 * Y_AXIS.y)];
  const meta = { type: 'F', shape: F_outline, width: 2, children: [] };
  meta.addChild = (T, geom) => meta.children.push({ T, geom });
  meta.addChild([Y_AXIS.x, 0, 1.5, 0, Y_AXIS.x, Y_AXIS.y], { shape: hatOutline, draw: () => {} });
  meta.addChild(matMul(getTranslMat(0, 2 * Y_AXIS.y), matMul(
    [Y_AXIS.x, Y_AXIS.y, 0, -Y_AXIS.y, Y_AXIS.x, 0],
    [Y_AXIS.x, 0, 0, 0, Y_AXIS.x, 0]
  )), { shape: hatOutline, draw: () => {} });
  return meta;
}

function constructPatch(H, T, P, F) {
  const shapes = { H, T, P, F };
  const ret = { shape: [], width: H.width, children: [] };
  ret.addChild = (T, geom) => ret.children.push({ T, geom });

  for (const r of RULES) {
    if (r.length === 1) {
      ret.addChild(identity, shapes[r[0]]);
    } else if (r.length === 4) {
      const poly = ret.children[r[0]].geom.shape;
      const T = ret.children[r[0]].T;
      const P = matVecMul(T, poly[(r[1] + 1) % poly.length]);
      const Q = matVecMul(T, poly[r[1]]);
      const nshp = shapes[r[2]];
      const npoly = nshp.shape;
      ret.addChild(matchShapes(npoly[r[3]], npoly[(r[3] + 1) % npoly.length], P, Q), nshp);
    } else {
      const chP = ret.children[r[0]];
      const chQ = ret.children[r[2]];
      const P = matVecMul(chQ.T, chQ.geom.shape[r[3]]);
      const Q = matVecMul(chP.T, chP.geom.shape[r[1]]);
      const nshp = shapes[r[4]];
      const npoly = nshp.shape;
      ret.addChild(matchShapes(npoly[r[5]], npoly[(r[5] + 1) % npoly.length], P, Q), nshp);
    }
  }
  return ret;
}

function recentre(meta) {
  let cx = 0, cy = 0;
  for (const p of meta.shape) {
    cx += p.x;
    cy += p.y;
  }
  cx /= meta.shape.length;
  cy /= meta.shape.length;
  const tr = vec(-cx, -cy);
  for (let i = 0; i < meta.shape.length; i++) {
    meta.shape[i] = vecAdd(meta.shape[i], tr);
  }
  const M = getTranslMat(-cx, -cy);
  for (const ch of meta.children) {
    ch.T = matMul(M, ch.T);
  }
}

function constructMetatiles(patch) {
  const bps1 = matVecMul(patch.children[8].T, patch.children[8].geom.shape[2]);
  const bps2 = matVecMul(patch.children[21].T, patch.children[21].geom.shape[2]);
  const rbps = matVecMul(getRotMatAboutPoint(bps1, -2 * PI / 3), bps2);

  const p72 = matVecMul(patch.children[7].T, patch.children[7].geom.shape[2]);
  const p252 = matVecMul(patch.children[25].T, patch.children[25].geom.shape[2]);

  const llc = getIntersectPoint(bps1, rbps, matVecMul(patch.children[6].T, patch.children[6].geom.shape[2]), p72);
  let w = vecSub(matVecMul(patch.children[6].T, patch.children[6].geom.shape[2]), llc);

  const new_H_outline = [llc, bps1];
  w = matVecMul(getRotMat(-PI / 3), w);
  new_H_outline.push(vecAdd(new_H_outline[1], w));
  new_H_outline.push(matVecMul(patch.children[14].T, patch.children[14].geom.shape[2]));
  w = matVecMul(getRotMat(-PI / 3), w);
  new_H_outline.push(vecSub(new_H_outline[3], w));
  new_H_outline.push(matVecMul(patch.children[6].T, patch.children[6].geom.shape[2]));

  const new_H = { type: 'H', shape: new_H_outline, width: patch.width * 2, children: [] };
  new_H.addChild = (T, geom) => new_H.children.push({ T, geom });
  for (const i of [0, 9, 16, 27, 26, 6, 1, 8, 10, 15]) {
    new_H.addChild(patch.children[i].T, patch.children[i].geom);
  }

  const new_P_outline = [p72, vecAdd(p72, vecSub(bps1, llc)), bps1, llc];
  const new_P = { type: 'P', shape: new_P_outline, width: patch.width * 2, children: [] };
  new_P.addChild = (T, geom) => new_P.children.push({ T, geom });
  for (const i of [7, 2, 3, 4, 28]) {
    new_P.addChild(patch.children[i].T, patch.children[i].geom);
  }

  const new_F_outline = [
    bps2, matVecMul(patch.children[24].T, patch.children[24].geom.shape[2]),
    matVecMul(patch.children[25].T, patch.children[25].geom.shape[0]),
    p252, vecAdd(p252, vecSub(llc, bps1)),
  ];
  const new_F = { type: 'F', shape: new_F_outline, width: patch.width * 2, children: [] };
  new_F.addChild = (T, geom) => new_F.children.push({ T, geom });
  for (const i of [21, 20, 22, 23, 24, 25]) {
    new_F.addChild(patch.children[i].T, patch.children[i].geom);
  }

  const AAA = new_H_outline[2];
  const BBB = vecAdd(new_H_outline[1], vecSub(new_H_outline[4], new_H_outline[5]));
  const CCC = matVecMul(getRotMatAboutPoint(BBB, -PI / 3), AAA);
  const new_T_outline = [BBB, CCC, AAA];
  const new_T = { type: 'T', shape: new_T_outline, width: patch.width * 2, children: [] };
  new_T.addChild = (T, geom) => new_T.children.push({ T, geom });
  new_T.addChild(patch.children[11].T, patch.children[11].geom);

  recentre(new_H);
  recentre(new_P);
  recentre(new_F);
  recentre(new_T);

  return [new_H, new_T, new_P, new_F];
}

const toScreenMat = [1, 0, 0, 0, -1, 0];

const HAT_EDGES = [
  ['b', 210, 1], ['a', 300, 1], ['a', 0, 2], ['a', 60, 1],
  ['b', 330, 1], ['b', 30, 1], ['a', 120, 1], ['a', 180, 1],
  ['b', 90, 1], ['b', 150, 1], ['a', 240, 1], ['a', 180, 1], ['b', 270, 1],
];

const LOCAL_A = [{ x: 0, y: 0 }];
const LOCAL_B = [{ x: 0, y: 0 }];
for (let i = 0; i < HAT_EDGES.length - 1; i++) {
  const [type, deg, mult] = HAT_EDGES[i];
  const rad = (deg * PI) / 180;
  const dx = mult * Math.cos(rad);
  const dy = mult * Math.sin(rad);
  LOCAL_A.push(type === 'a' ? { x: LOCAL_A[i].x + dx, y: LOCAL_A[i].y + dy } : { ...LOCAL_A[i] });
  LOCAL_B.push(type === 'b' ? { x: LOCAL_B[i].x + dx, y: LOCAL_B[i].y + dy } : { ...LOCAL_B[i] });
}

const SQRT3 = Math.sqrt(3);
const CANON_U1X = LOCAL_A[1].x + SQRT3 * LOCAL_B[1].x;
const CANON_U1Y = LOCAL_A[1].y + SQRT3 * LOCAL_B[1].y;
const CANON_U2X = LOCAL_A[2].x + SQRT3 * LOCAL_B[2].x;
const CANON_U2Y = LOCAL_A[2].y + SQRT3 * LOCAL_B[2].y;
const CANON_DET_U = CANON_U1X * CANON_U2Y - CANON_U2X * CANON_U1Y;

function collectHatTiles(meta, S, level, tilesOut, ctxState, supertileType = null, supertileId = -1) {
  if (level <= 0) return;
  for (const ch of meta.children) {
    const geom = ch.geom;
    const T = matMul(S, ch.T);
    if (geom.shape && geom.shape.length === 13) {
      const vertices = geom.shape.map((p) => matVecMul(T, p));
      let cx = 0;
      let cy = 0;
      for (const v of vertices) {
        cx += v.x;
        cy += v.y;
      }
      cx /= vertices.length;
      cy /= vertices.length;
      let maxR2 = 0;
      for (const v of vertices) {
        const dx = v.x - cx;
        const dy = v.y - cy;
        const r2 = dx * dx + dy * dy;
        if (r2 > maxR2) maxR2 = r2;
      }
      const det = T[0] * T[4] - T[1] * T[3];
      tilesOut.push({
        id: tilesOut.length,
        vertices,
        centroid: { x: cx, y: cy },
        radius: Math.sqrt(maxR2),
        metatile: meta.type || 'H',
        supertile: supertileType || meta.type || 'H',
        supertileId,
        reflected: det > 0,
      });
    } else if (geom.children) {
      let nextSuperType = supertileType;
      let nextSuperId = supertileId;
      // level === 3 means child `geom` is an L1 supertile (contains ~4-29 hats)
      if (level === 3) {
        nextSuperType = geom.type || meta.type || 'H';
        nextSuperId = ctxState.nextSuperId++;
      }
      collectHatTiles(geom, T, level - 1, tilesOut, ctxState, nextSuperType, nextSuperId);
    }
  }
}

/**
 * Generate enriched Einstein hat tiles with metatile types, centroids, and chirality.
 * Level 0 = 4 hats, Level 1 = 76 hats, Level 2 = 460+ hats.
 */
export function generateEinsteinTiles(level = 2) {
  let tiles = [HInit(), TInit(), PInit(), FInit()];

  for (let i = 0; i < level; i++) {
    const patch = constructPatch(tiles[0], tiles[1], tiles[2], tiles[3]);
    tiles = constructMetatiles(patch);
  }

  const out = [];
  collectHatTiles(tiles[0], toScreenMat, level + 1, out, { nextSuperId: 0 }, null, -1);
  return out;
}

/**
 * Generate an L-level tiling decomposed into exact (A, B) lattice components so
 * every vertex and L1 supertile outline deforms continuously across the entire
 * Tile(a, b) continuum: Chevron (a=0) -> Hat (1, √3) -> Tile(1,1) -> Turtle (√3, 1) -> Comet (b=0).
 */
export function generateEinsteinContinuum(level = 4) {
  const raw = generateEinsteinTiles(level);
  const n = raw.length;

  // 1. Recover each tile's linear map L from canonical HAT_OUTLINE -> tile vertices
  const relA = new Array(n);
  const relB = new Array(n);
  for (let ti = 0; ti < n; ti++) {
    const verts = raw[ti].vertices;
    const v0 = verts[0];
    const w1x = verts[1].x - v0.x;
    const w1y = verts[1].y - v0.y;
    const w2x = verts[2].x - v0.x;
    const w2y = verts[2].y - v0.y;
    const m00 = (w1x * CANON_U2Y - w2x * CANON_U1Y) / CANON_DET_U;
    const m01 = (-w1x * CANON_U2X + w2x * CANON_U1X) / CANON_DET_U;
    const m10 = (w1y * CANON_U2Y - w2y * CANON_U1Y) / CANON_DET_U;
    const m11 = (-w1y * CANON_U2X + w2y * CANON_U1X) / CANON_DET_U;

    const rAx = new Float32Array(13);
    const rAy = new Float32Array(13);
    const rBx = new Float32Array(13);
    const rBy = new Float32Array(13);
    for (let vi = 0; vi < 13; vi++) {
      const pA = LOCAL_A[vi];
      const pB = LOCAL_B[vi];
      rAx[vi] = m00 * pA.x + m01 * pA.y;
      rAy[vi] = m10 * pA.x + m11 * pA.y;
      rBx[vi] = m00 * pB.x + m01 * pB.y;
      rBy[vi] = m10 * pB.x + m11 * pB.y;
    }
    relA[ti] = { x: rAx, y: rAy };
    relB[ti] = { x: rBx, y: rBy };
  }

  // 2. Build shared-vertex adjacency map to solve global (A, B) origins via BFS
  const keyOf = (x, y) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`;
  const vertMap = new Map();
  for (let ti = 0; ti < n; ti++) {
    const verts = raw[ti].vertices;
    for (let vi = 0; vi < 13; vi++) {
      const k = keyOf(verts[vi].x, verts[vi].y);
      let arr = vertMap.get(k);
      if (!arr) {
        arr = [];
        vertMap.set(k, arr);
      }
      arr.push((ti << 4) | vi);
    }
  }

  const visited = new Uint8Array(n);
  const origAx = new Float64Array(n);
  const origAy = new Float64Array(n);
  const origBx = new Float64Array(n);
  const origBy = new Float64Array(n);
  const queue = new Int32Array(n);
  let qHead = 0;
  let qTail = 0;

  visited[0] = 1;
  queue[qTail++] = 0;

  while (qHead < qTail) {
    const ti = queue[qHead++];
    const oAx = origAx[ti];
    const oAy = origAy[ti];
    const oBx = origBx[ti];
    const oBy = origBy[ti];
    const rA = relA[ti];
    const rB = relB[ti];
    const verts = raw[ti].vertices;

    for (let vi = 0; vi < 13; vi++) {
      const pAx = oAx + rA.x[vi];
      const pAy = oAy + rA.y[vi];
      const pBx = oBx + rB.x[vi];
      const pBy = oBy + rB.y[vi];
      const neighbors = vertMap.get(keyOf(verts[vi].x, verts[vi].y));
      for (let j = 0; j < neighbors.length; j++) {
        const packed = neighbors[j];
        const nti = packed >> 4;
        if (visited[nti]) continue;
        const nvi = packed & 15;
        visited[nti] = 1;
        origAx[nti] = pAx - relA[nti].x[nvi];
        origAy[nti] = pAy - relA[nti].y[nvi];
        origBx[nti] = pBx - relB[nti].x[nvi];
        origBy[nti] = pBy - relB[nti].y[nvi];
        queue[qTail++] = nti;
      }
    }
  }

  // 3. Center A and B coordinates independently by mean tile centroid
  let meanAx = 0;
  let meanAy = 0;
  let meanBx = 0;
  let meanBy = 0;
  const cxA = new Float64Array(n);
  const cyA = new Float64Array(n);
  const cxB = new Float64Array(n);
  const cyB = new Float64Array(n);

  for (let ti = 0; ti < n; ti++) {
    let sxA = 0;
    let syA = 0;
    let sxB = 0;
    let syB = 0;
    const oAx = origAx[ti];
    const oAy = origAy[ti];
    const oBx = origBx[ti];
    const oBy = origBy[ti];
    const rA = relA[ti];
    const rB = relB[ti];
    for (let vi = 0; vi < 13; vi++) {
      sxA += oAx + rA.x[vi];
      syA += oAy + rA.y[vi];
      sxB += oBx + rB.x[vi];
      syB += oBy + rB.y[vi];
    }
    cxA[ti] = sxA / 13;
    cyA[ti] = syA / 13;
    cxB[ti] = sxB / 13;
    cyB[ti] = syB / 13;
    meanAx += cxA[ti];
    meanAy += cyA[ti];
    meanBx += cxB[ti];
    meanBy += cyB[ti];
  }
  meanAx /= n || 1;
  meanAy /= n || 1;
  meanBx /= n || 1;
  meanBy /= n || 1;

  const tiles = new Array(n);
  let reflectedCount = 0;

  for (let ti = 0; ti < n; ti++) {
    const t = raw[ti];
    if (t.reflected) reflectedCount++;
    const vxA = new Float32Array(13);
    const vyA = new Float32Array(13);
    const vxB = new Float32Array(13);
    const vyB = new Float32Array(13);
    const vertices = new Array(13);
    const oAx = origAx[ti] - meanAx;
    const oAy = origAy[ti] - meanAy;
    const oBx = origBx[ti] - meanBx;
    const oBy = origBy[ti] - meanBy;
    const rA = relA[ti];
    const rB = relB[ti];

    for (let vi = 0; vi < 13; vi++) {
      const ax = oAx + rA.x[vi];
      const ay = oAy + rA.y[vi];
      const bx = oBx + rB.x[vi];
      const by = oBy + rB.y[vi];
      vxA[vi] = ax;
      vyA[vi] = ay;
      vxB[vi] = bx;
      vyB[vi] = by;
      vertices[vi] = { x: ax + SQRT3 * bx, y: ay + SQRT3 * by };
    }

    const cAx = cxA[ti] - meanAx;
    const cAy = cyA[ti] - meanAy;
    const cBx = cxB[ti] - meanBx;
    const cBy = cyB[ti] - meanBy;

    tiles[ti] = {
      ...t,
      vxA,
      vyA,
      vxB,
      vyB,
      cxA: cAx,
      cyA: cAy,
      cxB: cBx,
      cyB: cBy,
      vertices,
      centroid: { x: cAx + SQRT3 * cBx, y: cAy + SQRT3 * cBy },
    };
  }

  // 4. Extract L1 supertile boundary edges (splitting double-a edge 2->3 so interior edges cancel cleanly)
  const edgeMap = new Map();
  const addSeg = (sid, type, ax0, ay0, bx0, by0, ax1, ay1, bx1, by1) => {
    const hx0 = ax0 + SQRT3 * bx0;
    const hy0 = ay0 + SQRT3 * by0;
    const hx1 = ax1 + SQRT3 * bx1;
    const hy1 = ay1 + SQRT3 * by1;
    const k0 = keyOf(hx0, hy0);
    const k1 = keyOf(hx1, hy1);
    const ek = k0 < k1 ? `${sid}:${k0}|${k1}` : `${sid}:${k1}|${k0}`;
    if (edgeMap.has(ek)) {
      edgeMap.delete(ek); // shared interior edge inside same supertile -> cancel
    } else {
      edgeMap.set(ek, {
        ax0, ay0, bx0, by0,
        ax1, ay1, bx1, by1,
        mxA: (ax0 + ax1) * 0.5,
        myA: (ay0 + ay1) * 0.5,
        mxB: (bx0 + bx1) * 0.5,
        myB: (by0 + by1) * 0.5,
        type,
      });
    }
  };

  for (let ti = 0; ti < n; ti++) {
    const t = tiles[ti];
    if (t.supertileId < 0) continue;
    const { vxA, vyA, vxB, vyB, supertileId, supertile } = t;
    for (let i = 0; i < 13; i++) {
      const j = (i + 1) % 13;
      if (i === 2) {
        const mAx = (vxA[i] + vxA[j]) * 0.5;
        const mAy = (vyA[i] + vyA[j]) * 0.5;
        const mBx = (vxB[i] + vxB[j]) * 0.5;
        const mBy = (vyB[i] + vyB[j]) * 0.5;
        addSeg(supertileId, supertile, vxA[i], vyA[i], vxB[i], vyB[i], mAx, mAy, mBx, mBy);
        addSeg(supertileId, supertile, mAx, mAy, mBx, mBy, vxA[j], vyA[j], vxB[j], vyB[j]);
      } else {
        addSeg(supertileId, supertile, vxA[i], vyA[i], vxB[i], vyB[i], vxA[j], vyA[j], vxB[j], vyB[j]);
      }
    }
  }

  // Deduplicate shared boundaries between two neighboring supertiles so we draw each seam once
  const uniqueSeams = new Map();
  for (const seg of edgeMap.values()) {
    const k0 = keyOf(seg.ax0 + SQRT3 * seg.bx0, seg.ay0 + SQRT3 * seg.by0);
    const k1 = keyOf(seg.ax1 + SQRT3 * seg.bx1, seg.ay1 + SQRT3 * seg.by1);
    const gk = k0 < k1 ? `${k0}|${k1}` : `${k1}|${k0}`;
    if (!uniqueSeams.has(gk)) {
      uniqueSeams.set(gk, seg);
    }
  }

  return {
    tiles,
    supertileEdges: Array.from(uniqueSeams.values()),
    total: n,
    reflectedCount,
  };
}

/**
 * Generate a patch of Einstein hat tiles at the given level.
 * @param {number} level - Substitution level (0-2 recommended for performance)
 * @returns {Array<Array<{x,y}>>} Array of polygons, each polygon is array of vertices
 */
export function generateEinsteinPatch(level = 1) {
  return generateEinsteinTiles(level).map((t) => t.vertices);
}
