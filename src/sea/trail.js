import * as THREE from "three";
import * as P from "./paint";

const L = 560;
const NEVER = -9999;

/** The boat is a brush. This is the map of the sea it draws on, which goes round and round like the sea does. */
export class Trail {
  constructor(sea) {
    this.sea = sea;
    const size = sea.phone ? 1024 : 2048;
    this.map = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    // and one so rough that it only says roughly where: from above, clouds draw aside for it
    this.over = new THREE.WebGLRenderTarget(128, 128, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    this.stroke = P.trailMaterial();
    this.scene = new THREE.Scene();
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.stroke);
    sheet.frustumCulled = false;
    this.scene.add(sheet);
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.last = null;
    this.gone = 0;
    this.wide = 0;
    P.U.uTrail.value = this.map.texture;
    P.U.uOver.value = this.over.texture;
    this.wipe();
    // if the page loses its picture and gets it back, the map comes back blank, which would mean ink everywhere
    sea.renderer.domElement.addEventListener("webglcontextrestored", () => this.wipe());
  }

  /** A clean sheet. */
  wipe() {
    const { renderer } = this.sea;
    const ctx = renderer.getContext();
    for (const t of [this.map, this.over]) {
      renderer.setRenderTarget(t);
      ctx.clearBufferfv(ctx.COLOR, 0, new Float32Array([NEVER, NEVER, 0, 1]));
      // not everything can draw on a map like this. Without one, there's just no line
      if (ctx.checkFramebufferStatus(ctx.FRAMEBUFFER) !== ctx.FRAMEBUFFER_COMPLETE) this.without = true;
    }
    if (this.without) {
      const none = new THREE.DataTexture(new Uint16Array(4).fill(THREE.DataUtils.toHalfFloat(NEVER)), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType);
      none.needsUpdate = true;
      P.U.uTrail.value = P.U.uOver.value = none;
    }
    renderer.setRenderTarget(null);
  }

  /** Called before each picture: draws from where the boat was to where it is. */
  draw() {
    if (this.without) return;
    const { sea } = this;
    // from under the stern
    const x = sea.x + Math.sin(sea.heading) * 0.9;
    const z = sea.z + Math.cos(sea.heading) * 0.9;
    const { last } = this;
    if (!last) {
      this.last = { x, z };
      return;
    }
    const d = Math.hypot(x - last.x, z - last.z);
    if (d < 0.3) return;
    this.last = { x, z };
    // in the air, or put down somewhere else
    if (d > 4 || (sea.finale?.alt ?? 0) > 0.5 || P.U.uStill.value > 0.5) return;
    // slow, it draws a fuller line; and it begins from nothing
    this.wide += (1.05 - 0.45 * Math.min(1, Math.abs(sea.speed) / 11) - this.wide) * (1 - Math.exp(-d * 0.5));
    const u = this.stroke.uniforms;
    const cx = Math.floor(x / L) * L;
    const cz = Math.floor(z / L) * L;
    u.uFrom.value.set(last.x - cx, last.z - cz);
    u.uTo.value.set(x - cx, z - cz);
    u.uGone.value = this.gone;
    u.uWide.value = this.wide;
    this.gone += d;
    const { renderer } = sea;
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    // over the edge of the map is the other side of it
    const near = (v, reach) => (v < reach ? [0, L] : v > L - reach ? [0, -L] : [0]);
    for (const [target, reach] of [[this.map, 5], [this.over, 44]]) {
      renderer.setRenderTarget(target);
      u.uReach.value = reach;
      for (const mx of near(x - cx, reach + 5))
        for (const mz of near(z - cz, reach + 5)) {
          u.uMove.value.set(mx, mz);
          renderer.render(this.scene, this.camera);
        }
    }
    renderer.autoClear = auto;
  }

  dispose() {
    this.map.dispose();
    this.over.dispose();
    this.stroke.dispose();
  }
}
