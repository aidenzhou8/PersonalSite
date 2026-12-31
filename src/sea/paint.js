import * as THREE from "three";

// Colours are authored and blended directly in display space, the way you would
// mix gouache by eye, so three's colour management is switched off.
THREE.ColorManagement.enabled = false;

const c = (hex) => new THREE.Color(hex);

const HOURS = [
  // midnight
  { top: c("#0b1433"), mid: c("#1c3560"), hor: c("#4a7391"), light: c("#a9c6e0"), shade: c("#1d2d58"), night: 1 },
  // dawn
  { top: c("#7f9fc0"), mid: c("#d9b9c4"), hor: c("#fbd3b4"), light: c("#ffe6cf"), shade: c("#7f7ba6"), night: 0 },
  // noon
  { top: c("#4f9db3"), mid: c("#9ccfc9"), hor: c("#eef0d6"), light: c("#fffbe9"), shade: c("#6b96a9"), night: 0 },
  // dusk
  { top: c("#4d4a86"), mid: c("#c96f7f"), hor: c("#fbb16e"), light: c("#ffd2a0"), shade: c("#674b83"), night: 0 },
];

// the same hours on paper, in ink: grey washes, and what warmth the paper has
const INK = [
  { top: c("#020309"), mid: c("#070b13"), hor: c("#1b2632"), light: c("#eaf0ec"), shade: c("#05080e"), night: 1 },
  { top: c("#dbe2e4"), mid: c("#f6e9da"), hor: c("#fef1de"), light: c("#fffaf0"), shade: c("#55545f"), night: 0 },
  { top: c("#d3e0df"), mid: c("#f0f1e7"), hor: c("#fbf7ec"), light: c("#fffef8"), shade: c("#505b60"), night: 0 },
  { top: c("#d9cfd0"), mid: c("#f6e5d1"), hor: c("#feefd9"), light: c("#fff7e8"), shade: c("#48424f"), night: 0 },
];

// what the sky turns to once its colour has come back
const ROSE = [
  { top: c("#070a26"), mid: c("#161a48"), hor: c("#54406a") },
  { top: c("#a3c2de"), mid: c("#f4bfc6"), hor: c("#ffcfa8") },
  { top: c("#9ccfe0"), mid: c("#dcebe2"), hor: c("#fdd8cc") },
  { top: c("#958bc2"), mid: c("#f29a9b"), hor: c("#ffb783") },
];

/** The colours the letters bring back to the ink, in the order the letters are in: see came() below. */
export const PIGMENTS = { hello: c("#3f9d72"), work: c("#f0b03c"), papers: c("#2f7fb8"), writing: c("#ee6f8e"), chess: c("#2d6f9c") };

export const LAMPS = 6;
export const U = {
  uTime: { value: 0 },
  uInk: { value: 0 }, // 0 painted in gouache, 1 in ink
  uTop: { value: c("#000") },
  uMid: { value: c("#000") },
  uHor: { value: c("#000") },
  uLight: { value: c("#000") },
  uShade: { value: c("#000") },
  uInside: { value: 0 }, // how far off the boat is, while we're looking into a cave
  uDen: { value: new THREE.Vector4(0, 0, 0, 0) }, // the round room in the cave (x, z, radius), and how long the way in is
  uDenWay: { value: new THREE.Vector3(1, 0, 0) }, // which way that goes, and half its width
  uNight: { value: 0 },
  uSun: { value: new THREE.Vector3() },
  uMoon: { value: new THREE.Vector3() },
  uKey: { value: new THREE.Vector3() },
  uOppTop: { value: c("#000") },
  uOppHor: { value: c("#000") },
  uRain: { value: 0 },
  uFog: { value: 0 },
  uAurora: { value: 0 },
  uBow: { value: 0 },
  // for the ending: how still the sea is, and who is under it (x, z, heading, glow)
  uStill: { value: 0 },
  uGuest: { value: new THREE.Vector4(0, 0, 0, 0) },
  // Paint spreading over the ink: where from (x, z), how far it has got, and whether it's on its way at all.
  // Then the colours it brings; how much is still in ink, taking it all together; and how far every line the
  // boat has ever drawn has come back.
  uFlood: { value: new THREE.Vector4(0, 0, 0, 0) },
  uPaint: { value: Array.from({ length: 5 }, () => c("#000")) },
  uMost: { value: 0 },
  uVoyage: { value: 0 },
  uClear: { value: 0 }, // how clean the air is, for seeing it all from above
  // how near each point of the sea is to a shore
  uShore: { value: null },
  uTrail: { value: null }, // when the boat was last at each point of it: see trail.js
  uOver: { value: null }, // the same, very roughly: where clouds should draw aside
  uAloft: { value: 0 },
  uFine: { value: 1 }, // whether there's time to paint what's close in separate dabs
  uBack: { value: 0 }, // how much further back than usual the camera is standing
  // the wind: which way (x, z) and how hard; how far it has blown since the beginning; and the ring of it
  // that goes out from a letter as it's opened (x, z, how far, how hard)
  uWind: { value: new THREE.Vector3(0, -1, 0.7) },
  uBlown: { value: new THREE.Vector2() },
  uBanks: { value: null },
  uMist: { value: 0.6 }, // how thick the mist is, in ink
  uBurst: { value: new THREE.Vector4(0, 0, 0, 0) },
  // the colours that have come back to the ink. Each spreads from its letter: x, z, how far it's got, how much
  uBloom: { value: Object.keys(PIGMENTS).map(() => new THREE.Vector4(0, 0, 0, 0)) },
  uLamp: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4(0, -99, 0, 0)) }, // the nearest lights at night: x, y, z, how bright
  uSky: { value: new THREE.Vector4(0, 0, 0, 0) }, // and how far they've got up the sky: gold, blue, rose, rock
};

function sample(t, key, out, hours = HOURS) {
  const s = (((t % 1) + 1) % 1) * 4;
  const i = Math.floor(s) % 4;
  const f = THREE.MathUtils.smoothstep(s - Math.floor(s), 0.12, 0.88);
  const a = hours[i][key];
  const b = hours[(i + 1) % 4][key];
  return typeof a === "number" ? a + (b - a) * f : out.copy(a).lerp(b, f);
}

// halfway between night and morning the colours would meet in grey, so first light has its own
const FIRST = { uTop: c("#5a63a0"), uMid: c("#e08a96"), uHor: c("#ffb27a"), uLight: c("#ffd3a1"), uShade: c("#74609a") };

// and between paper and black ink, the blue hour
const BLUE = { uTop: c("#1f2a55"), uMid: c("#5d5f92"), uHor: c("#f0a98c"), uLight: c("#ffdcc4"), uShade: c("#2b2a4a") };

const GOLD = c("#ffd98a");
const PALETTE = ["uTop", "uMid", "uHor", "uLight", "uShade"];
const grey = new THREE.Color();
const wash = new THREE.Color();
function overcast(col, k) {
  const l = (col.r * 0.3 + col.g * 0.55 + col.b * 0.15) * 0.86;
  col.lerp(grey.setRGB(l * 0.93, l * 1.0, l * 1.08), k);
}

/** t: 0 midnight, .25 dawn, .5 noon, .75 dusk */
export function setHour(t) {
  sample(t, "top", U.uTop.value);
  sample(t, "mid", U.uMid.value);
  sample(t, "hor", U.uHor.value);
  sample(t, "light", U.uLight.value);
  sample(t, "shade", U.uShade.value);
  U.uNight.value = sample(t, "night");
  const h = ((t % 1) + 1) % 1;
  const first = THREE.MathUtils.smoothstep(h, 0.07, 0.17) * (1 - THREE.MathUtils.smoothstep(h, 0.26, 0.42)) * 0.8;
  for (const k in FIRST) U[k].value.lerp(FIRST[k], first);
  if (U.uFlood.value.w > 0) PALETTE.forEach((k, i) => U.uPaint.value[i].copy(U[k].value));
  const ink = U.uInk.value;
  if (ink > 0) for (const [k, key] of [["uTop", "top"], ["uMid", "mid"], ["uHor", "hor"], ["uLight", "light"], ["uShade", "shade"]]) U[k].value.lerp(sample(t, key, wash, INK), ink);
  const { x: gold, z: rose } = U.uSky.value;
  if (ink * rose > 0) for (const [k, key] of [["uTop", "top"], ["uMid", "mid"], ["uHor", "hor"]]) U[k].value.lerp(sample(t, key, wash, ROSE), ink * rose * 0.9);
  if (ink * gold > 0) U.uLight.value.lerp(GOLD, ink * gold * 0.42 * (1 - U.uNight.value));
  const blue = Math.exp(-(((h - 0.125) / 0.042) ** 2)) + Math.exp(-(((h - 0.875) / 0.042) ** 2));
  if (ink > 0) for (const k in BLUE) U[k].value.lerp(BLUE[k], blue * ink * 0.85);
  const wet = U.uRain.value;
  for (const k of ["uTop", "uMid", "uHor"]) overcast(U[k].value, wet * 0.62);
  overcast(U.uLight.value, wet * 0.5);
  sample(t + 0.5, "top", U.uOppTop.value);
  sample(t + 0.5, "hor", U.uOppHor.value);
  if (ink > 0) for (const [k, key] of [["uOppTop", "top"], ["uOppHor", "hor"]]) U[k].value.lerp(sample(t + 0.5, key, wash, INK), U.uMost.value);
  const a = (t - 0.25) * Math.PI * 2;
  U.uSun.value.set(Math.cos(a) * 0.4 + 0.3, Math.sin(a) * 0.4, -1).normalize();
  U.uMoon.value.set(-Math.cos(a) * 0.4 + 0.3, -Math.sin(a) * 0.4, -1).normalize();
  const src = U.uNight.value > 0.5 ? U.uMoon.value : U.uSun.value;
  U.uKey.value.set(src.x * 2 + 0.25, Math.max(src.y, 0) + 0.5, THREE.MathUtils.lerp(0.35, -0.5, ink * U.uNight.value)).normalize();
}

/** For anything see-through: laid over the picture without touching its alpha, which is spoken for. */
const OVER = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
};

const NOISE = /* glsl */ `
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
  }
`;

/** Gusts are patches that travel over land and sea. `gustAt` in wind.js works out the same thing. */
const WIND = /* glsl */ `
  uniform vec3 uWind; uniform vec4 uBurst;
  float gust(vec2 p){
    vec2 q = p - uBlown;
    return (.16 + .84 * smoothstep(.42, .74, noise(q * .031) * .68 + noise(q * .083 + 31.) * .32)) * uWind.z;
  }
  // the ring that goes out from an opened letter
  float ringing(vec2 p){ float b = (length(p - uBurst.xy) - uBurst.z) / 9.; return uBurst.w * exp(-b * b); }
`;

/** How far inside the paint a place is, when it's spreading. It runs ahead in some places and hangs back in others. */
const FLOOD = /* glsl */ `
  uniform vec4 uFlood;
  float within(vec2 p){ return uFlood.z - length(p - uFlood.xy) + (noise(p * .045) - .5) * 34. + (noise(p * .21) - .5) * 9. + (noise(p * .9) - .5) * 3.; }
`;

const COMMON = /* glsl */ `
  uniform float uTime, uNight, uRain, uFog, uAurora, uBow, uStill, uAloft, uBack, uClear, uInk;
  uniform vec3 uTop, uMid, uHor, uLight, uShade, uSun, uMoon, uKey;
  float keep = 0.; // how much of its own colour a thing holds on to, in ink, however far off it is
  ${NOISE}
  float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+vec2(17.3,9.1); a*=.5; } return s/.9375; }
  ${FLOOD}
  // What's in ink and what's in paint can depend on where it is. So from here on, "uInk" and the colours of the
  // hour are what they are at the place being painted, and every main() begins by saying where that is.
  uniform vec3 uPaint[5];
  float inkHere, wetHere = 0.; vec3 topHere, midHere, horHere, lightHere, shadeHere;
  void soakTo(float in_){
    inkHere = uInk; topHere = uTop; midHere = uMid; horHere = uHor; lightHere = uLight; shadeHere = uShade;
    if(uFlood.w <= 0.) return;
    float k = smoothstep(0., 5., in_); wetHere = smoothstep(0., 3., in_) * smoothstep(24., 3., in_); // the pigment gathers at its edge
    inkHere *= 1. - k;
    topHere = mix(topHere, uPaint[0], k); midHere = mix(midHere, uPaint[1], k); horHere = mix(horHere, uPaint[2], k);
    lightHere = mix(lightHere, uPaint[3], k); shadeHere = mix(shadeHere, uPaint[4], k);
  }
  void soak(vec2 p){ soakTo(uFlood.w > 0. ? within(p) : 0.); }
  #define uInk inkHere
  #define uTop topHere
  #define uMid midHere
  #define uHor horHere
  #define uLight lightHere
  #define uShade shadeHere
  vec3 skyBase(vec3 d){
    float h = max(d.y, 0.);
    vec3 k = mix(uHor, uMid, smoothstep(0., .24, h));
    k = mix(k, uTop, smoothstep(.12, .7, h));
    float g = max(dot(d, uSun), 0.);
    k = mix(k, uLight, pow(g, 14.) * .6 * (1.-uNight));
    float m = max(dot(d, uMoon), 0.);
    k = mix(k, uLight, pow(m, 40.) * .28 * uNight);
    // in ink all the light there is at night lies low, on the mist under the moon
    k = mix(k, uLight, uInk * uNight * pow(max(dot(normalize(d.xz + .0001), normalize(uMoon.xz)), 0.), 7.) * exp(-h * 9.) * .20);
    return k;
  }
  // what lies past the edge of sight; when the sea is still, it mirrors the sky all the way down
  vec3 far_(vec3 d){ return skyBase(normalize(vec3(d.x, max(.015, -d.y * uStill), d.z))); }
  // air is thick along the water and thin above it, so the world is clear from high up
  float reach(vec3 d){ return max(0., max(length(d.xz), length(d) * .3) - uBack); }
  // Mist, in ink: banks of it lying about on the water, with the wind moving them on. They stand at four
  // distances, but always in the same places in the world, so one island goes behind them as another comes
  // out. How thick they are in each direction has been worked out beforehand: see banksMaterial.
  // They lie low: they take the feet of things and leave the rest standing clear, however thick the weather.
  uniform sampler2D uBanks; uniform vec2 uBlown; uniform float uMist;
  float veil(vec3 d, float dist){
    float flat_ = max(length(d.xz), .02), a = d.x / (abs(d.x) + abs(d.z) + .0001);
    vec4 n = texture2D(uBanks, vec2(d.z >= 0. ? .25 - .25 * a : .75 + .25 * a, .5));
    vec4 t = vec4(34., 66., 112., 176.);
    vec4 y = max(cameraPosition.y + d.y / flat_ * (t + uBack), 0.);
    vec4 top = mix(vec4(4.), vec4(13.), smoothstep(.40, .78, n)) + uFog * 2.5;
    vec4 bank = smoothstep(.45 - .20 * uFog, .66 - .10 * uFog, n) * (1. - smoothstep(top * .30, top, y)) * smoothstep(t * .82, t * 1.12, vec4(dist)) * uMist * vec4(.55, .7, .75, .75);
    bank = 1. - bank;
    return (1. - bank.x * bank.y * bank.z * bank.w) * .92;
  }
  // weather between the eye and a thing: fog swallows, rain only veils
  vec3 murk(vec3 col, vec3 d, float dist){
    float f = uFog * .98 * (1. - exp(-pow(dist / mix(46., 110., uInk), 1.7))) * (1. - .66 * uInk);
    f = max(f, uRain * .6 * (1. - exp(-dist / 150.)));
    if(uInk > 0. && dist > 27.) f = 1. - (1. - f) * (1. - veil(d, dist) * uInk * (1. - keep * .35));
    return mix(col, far_(d), f);
  }
  // far off, things turn cool and quiet but keep their form, and stand in mist
  vec3 recede(vec3 col, vec3 d, float dist, float y){
    keep = max(keep, uClear * (1. - uInk));
    float f = 1. - exp(-pow(dist / 180., 2.1));
    vec3 cool = mix(uHor, mix(uMid, uShade, .62), .66);
    col = mix(col, cool, f * .86 * (1. - keep * .6));
    float mist = exp(-max(y, 0.) * .13) * smoothstep(30., 190., dist) * .8 * (1. - keep * (1. - uInk) * .85);
    if(uInk > 0.){
      // in ink, a thing further off is one paler wash, and its feet are bare paper
      float g = 1. - exp(-pow(dist / 125., 2.2));
      col = mix(col, mix(uHor, mix(uMid, uShade, .75), mix(.88, .66, smoothstep(80., 240., dist))), g * .92 * uInk * (1. - keep * .9));
      mist = mix(mist, exp(-max(y - .5, 0.) * .26) * smoothstep(40., 170., dist) * .92 * (1. - keep * .75), uInk);
    }
    return murk(mix(col, far_(d), mist), d, dist);
  }
  uniform vec4 uBloom[5], uSky;
  // How much of a letter's colour has reached here. It soaks outwards like a wash on wet paper: with a ragged
  // edge, and darkest just inside it, where the pigment gathers.
  float came(int i, vec2 p){
    vec4 b = uBloom[i];
    if(b.w <= 0. || uInk <= 0.) return 0.;
    if(b.z > 900.) return b.w;
    float in_ = b.z - length(p - b.xy) + (noise(p * .06) - .5) * 26. + (noise(p * .29) - .5) * 8.;
    return b.w * (smoothstep(0., 9., in_) + .5 * smoothstep(2., 9., in_) * smoothstep(34., 9., in_));
  }
  // 1 at the rim of the world, where everything has to have gone. Only from high up: from the
  // boat, far things have already sunk behind the horizon
  float rim(float dist){ float y = abs(cameraPosition.y); return smoothstep(40., 90., y) * smoothstep(mix(232., 150., clamp(y / 160., 0., 1.)), 264., dist); }
`;

const FOG = /* glsl */ `
  vec3 air(vec3 col, vec3 wp){
    vec3 d = wp - cameraPosition; float dist = reach(d); d = normalize(d);
    float f = 1. - exp(-pow(dist / 150., 1.7));
    f += .28 * exp(-max(wp.y,0.) * .22) * smoothstep(25., 120., dist);
    float clean = uClear * (1. - uInk);
    f *= (1. - .6 * uStill) * (1. - .6 * keep) * (1. - .6 * clean);
    f = max(min(f, 1.), smoothstep(mix(215., mix(90., 150., clean), clamp(cameraPosition.y / 160., 0., 1.)), 268., dist));
    return murk(mix(col, far_(d), f), d, dist);
  }
`;

const SKY = /* glsl */ `
      float folds(vec2 p){
        float s = 0., a = .5;
        for(int i=0;i<4;i++){ float n = 1. - abs(2. * noise(p) - 1.); s += a * n * n; p = p * 2.03 + vec2(17.3, 9.1); a *= .5; }
        return s / .9375;
      }
      // hills come and go around the horizon; between them there is only sea
      float crest(vec2 a, float f, float base, float amp, float jag, float seed){
        float here = smoothstep(.30, .68, noise(a * 1.7 + seed));
        vec2 p = a * f + seed;
        return base * here + amp * here * (mix(fbm(p), folds(p), jag) - .12);
      }
      vec3 range(vec3 k, vec3 d, float f, float base, float amp, float jag, float seed, float depth, float cool, float snow){
        if(d.y > base + amp * .9) return k;
        vec2 a = normalize(d.xz), t = vec2(-a.y, a.x);
        float h = crest(a, f, base, amp, jag, seed);
        float in_ = smoothstep(h + .0018, h - .0018, d.y) * smoothstep(.0, .006, h);
        if(in_ <= 0.) return k;
        // slopes that face the sun catch it; the edge wanders down the hill
        vec3 src = uNight > .5 ? uMoon : uSun;
        float side = sign(a.x * src.z - a.y * src.x);
        float down = (h - d.y) / amp;
        float rag = noise(vec2(dot(a, vec2(31., 17.)), d.y * 60.) + a * 30.) - .5;
        vec2 s = a + t * side * (down * .13 + rag * .02);
        float slope = crest(s + t * .022 * side, f, base, amp, jag, seed) - crest(s, f, base, amp, jag, seed);
        float lit = smoothstep(.0008, -.006, slope) * smoothstep(.95, .1, down);
        vec3 body = mix(uHor, mix(uMid, uShade, cool), depth);
        vec3 sun = mix(uHor, uLight, .55);
        body = mix(body, sun, lit * mix(.42, .22, uNight));
        float cap = smoothstep(-.012, .012, d.y - amp * .36 - base + rag * .05) * snow;
        body = mix(body, mix(mix(uHor, uShade, .22), uLight, .35 + lit * .5), cap * mix(.75, .3, uNight));
        // blue stone at the top, green under it
        vec3 ore = mix(vec3(.20, .55, .50), vec3(.14, .38, .60), smoothstep(.75, .1, down)) * mix(1., .34, uNight);
        body = mix(body, mix(ore, sun, lit * .45 + .12), uSky.w * uInk * (1. - cap) * mix(.34, .62, depth));
        body = mix(body, uHor, smoothstep(.055, .0, d.y) * .5);
        return mix(k, body, in_);
      }
      // one great mountain, a little east of north: a long climb from the west to a
      // leaning horn, a drop, and two lesser summits that never got over it
      vec3 summit(vec3 k, vec3 d){
        vec2 a = normalize(d.xz);
        float x = atan(dot(a, vec2(.9915, .13)), dot(a, vec2(.13, -.9915)));
        if(abs(x) > .8 || d.y > .20) return k;
        float jag = folds(vec2(x * 8.5 + 3.4, 5.)) - .42;
        vec3 at = vec3(.03, .235, -.30), top = vec3(.176, .112, .088);
        vec3 wide = vec3(x < .03 ? .60 : .30, x < .235 ? .24 : .40, .30);
        vec3 hs = top * pow(max(vec3(0.), 1. - abs(x - at) / wide), vec3(x < .03 ? 1.75 : 1.15, 1.3, 1.35));
        float hm = max(hs.x, max(hs.y, hs.z));
        float h = hm + jag * .05 * smoothstep(.0, .09, hm) * (1. - .55 * smoothstep(.13, .176, hm));
        float in_ = smoothstep(h + .0014, h - .0014, d.y) * smoothstep(.0, .008, h);
        if(in_ <= 0.) return k;
        float cx = hs.x == hm ? at.x : hs.y == hm ? at.y : at.z, up = hs.x == hm ? top.x : hs.y == hm ? top.y : top.z;
        // spurs fan out from each summit, narrow at the top and wide below
        float q = (x - cx) / (up + .045 - d.y);
        float bend = noise(vec2(q * 2.2, d.y * 26.)) * .5;
        float spur = folds(vec2(q * 1.5 + cx * 40. + bend, 2. + d.y * 7.));
        vec3 src = uNight > .5 ? uMoon : uSun;
        float side = sign(atan(src.x, -src.z) - .13 - cx);
        float lit = smoothstep(-.10, .12, side * q * .22 + (spur - .43) * 1.3 - .03);
        float line = .066 + (spur - .45) * .085 + (noise(vec2(q * 9., d.y * 90.)) - .5) * .016;
        float snow = smoothstep(-.0025, .0025, d.y - line);
        // too steep for it to lie, high on the dark side
        snow *= 1. - .85 * smoothstep(.52, .62, noise(vec2(q * 5. + 3., d.y * 44.))) * (1. - lit);
        vec3 rock = mix(uHor, mix(uMid, uShade, .6), .5);
        rock = mix(rock, mix(uHor, uLight, .45), lit * mix(.36, .2, uNight));
        rock = mix(rock, mix(vec3(.16, .40, .61), uLight, lit * .4) * mix(1., .34, uNight), uSky.w * uInk * .6);
        vec3 white = mix(mix(uHor, uShade, .36), mix(uHor, uLight, .85), lit * mix(1., .62, uNight));
        vec3 body = mix(rock, white, snow * mix(.95, .6, uNight));
        body = mix(body, uHor, smoothstep(.10, .0, d.y) * .8);
        return mix(k, body, in_);
      }
      // three curtains hung around the sky, crisp at the hem and fading upwards
      vec3 aurora(vec3 d){
        vec2 a = normalize(d.xz); float rad = length(d.xz) / (d.y + .25);
        vec3 sum = vec3(0.);
        for(int i=0;i<3;i++){
          float n = float(i);
          float w = fbm(a * (1.7 + n * .5) + vec2(n * 5.3 + uTime * .018, n - uTime * .012));
          float up = 2.75 - n * .55 - rad + (w - .5) * 2.6;
          float hem = smoothstep(0., .07, up) * exp(-max(up, 0.) * 2.1);
          float rays = .45 + .75 * noise(vec2(atan(a.x, -a.y) * 26. + w * 14., uTime * .22 + n * 9.));
          sum += hem * rays * mix(vec3(.25, .95, .66), vec3(.62, .36, .92), smoothstep(.05, .75, up)) * (1. - n * .22);
        }
        return sum * smoothstep(.02, .14, d.y);
      }
      vec3 skyAll(vec3 d){
        vec3 k = skyBase(d);

        if(uNight > .01 && d.y > .03){
        // stars, and a soft river of them
        vec2 sp = d.xz / (abs(d.y) + .35) * 46.;
        vec2 id = floor(sp);
        float r = hash(id);
        float river = smoothstep(.42, .75, fbm(d.xy * 3. + 4.)) * smoothstep(.5, .0, abs(d.x * .8 + d.y * .6 - .25));
        vec2 off = vec2(hash(id + 7.), hash(id + 13.)) * .6 + .2;
        float star = smoothstep(.16 + .14 * hash(id + 2.), .0, length(fract(sp) - off)) * step(mix(.80 - river * .3, .962, uInk), r);
        float up = smoothstep(.03, .25, d.y) * uNight * (1. - uRain);
        k += vec3(.42, .5, .72) * river * .3 * up * (1. - uInk);
        k += vec3(1., .96, .86) * star * up * (.65 + .35 * sin(uTime * 1.7 + r * 90.));
        }

        if(uAurora > .01 && d.y > 0.) k += aurora(d) * uAurora * .62;

        // sun and moon
        float sd = acos(clamp(dot(d, uSun), -1., 1.));
        float red = uInk * (1. - uRain) * (1. - uNight);
        k = mix(k, vec3(1., .66, .42), red * (exp(-sd * 5.5) * .55 + exp(-sd * 1.9) * .16));
        vec3 disc = mix(mix(uLight, vec3(1., .96, .82), .4), vec3(.94, .20, .10) * (.93 + .14 * fbm(d.xy * 34.)), uInk);
        k = mix(k, disc, smoothstep(.071, .067, sd + uInk * (noise(d.xy * 160.) - .5) * .0018) * (1. - uRain));
        float md = acos(clamp(dot(d, uMoon), -1., 1.));
        float moonUp = smoothstep(.15, .7, uNight) * (1. - uRain * .9);
        vec3 moon = mix(vec3(.98, .96, .87), vec3(.80, .84, .86), smoothstep(.5, .62, fbm(d.xy * 26. + 3.)));
        k += uLight * uInk * moonUp * (exp(-md * 11.) * .36 + exp(-md * 3.6) * .09);
        k = mix(k, moon, smoothstep(.061, .057, md) * moonUp);

        if(d.y > .01){
        // clouds, laid down in two washes
        vec2 q = d.xz / (max(d.y, 0.) + .16);
        float f = fbm(q * .75 + vec2(uTime * .008, 0.));
        float cl = smoothstep(.01, .1, d.y);
        f += uRain * .13;
        vec3 cloud = mix(mix(uHor, uMid, .35), uLight, .45 * (1. - uNight));
        cl *= 1. - .62 * uInk;
        cl *= 1. - uInk * smoothstep(.09, .065, sd) * .85; // nothing drifts across the sun
        k = mix(k, cloud, smoothstep(.54, .59 + .12 * uInk, f) * cl * mix(.62, .22, uNight));
        k = mix(k, mix(cloud, uLight, .7), smoothstep(.64, .68 + .1 * uInk, f) * cl * mix(.75, .12, uNight));
        // and gold leaf, once there's gold: laid on in torn sheets, along the edges of the clouds
        if(uSky.x * uInk > 0. && f > .46){
          float torn = fbm(q * 3.4 + 11.), leaf = smoothstep(.60, .64, f + (torn - .5) * .26) * smoothstep(.36, .52, noise(q * 9.) * .5 + torn * .5);
          k = mix(k, mix(vec3(.97, .76, .34), vec3(1., .90, .62), torn), leaf * uSky.x * uInk * smoothstep(.03, .14, d.y) * smoothstep(.09, .16, sd) * mix(.60, .10, uNight) * (1. - uRain));
        }
        }

        // after rain, opposite the sun
        if(uBow > .01){
          float b = acos(clamp(dot(d, -uSun), -1., 1.));
          float x = (b - .66) / .085;
          vec3 hue = clamp(vec3(1.4 - abs(x - 1.) * 2.6, 1.3 - abs(x - .55) * 3., 1.3 - abs(x - .12) * 3.), 0., 1.);
          k = mix(k, k * .72 + hue * .5, smoothstep(0., .15, x) * smoothstep(1., .85, x) * uBow * .75);
        }

        // mountains too far away to ever reach
        vec3 bare = k;
        k = range(k, d, 4.6, .012, .150, 1., 11.3, .30, .5, 1.);
        k = summit(k, d);
        k = range(k, d, 3.1, .016, .078, .35, 4.7, .46, .55, 0.);
        k = range(k, d, 8.5, .006, .034, .5, 23.1, .62, .62, 0.);
        // in ink they're one wash each, darkest along the top, and their feet are bare paper
        k = mix(k, bare, uInk * smoothstep(.052, .008, d.y + (noise(d.xz * 9.) - .5) * .022));
        // and snow is only the paper, left alone
        k = mix(k, min(k * k / max(bare, vec3(.2)), bare * 1.02), uInk * mix(.6, 1., smoothstep(-.02, .06, dot(k - bare, vec3(.33)))) * (1. - uNight));
        k = mix(k, skyBase(d), uRain * .45 * smoothstep(.3, .1, d.y));
        k = mix(k, uHor, exp(-max(d.y, 0.) * 70.) * .6);
        k = mix(k, far_(d), smoothstep(0., -.03, d.y));
        k = mix(k, far_(d), uFog * .96 * smoothstep(.62, .06, d.y) * (1. - .72 * uInk));
        if(uInk > 0. && d.y < .42) k = mix(k, far_(d), veil(d, 400.) * uInk * .6);
        return k;
      }
`;

// how long a line drawn on the sea takes to dry away, in seconds
const DRIES = 260;

/**
 * One stroke of the boat's, onto the map of the sea. What's kept is when it was drawn: first for the line itself,
 * where away from the middle counts as longer ago, so that it dries from the edges in; and then when the
 * water it was thinned with will have crept out as far as here. The latest of everything drawn is what stays.
 */
export function trailMaterial() {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.CustomBlending,
    blendEquation: THREE.MaxEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    uniforms: { uTime: U.uTime, uFrom: { value: new THREE.Vector2() }, uTo: { value: new THREE.Vector2() }, uMove: { value: new THREE.Vector2() }, uSpan: { value: 560 }, uGone: { value: 0 }, uWide: { value: 1 }, uReach: { value: 5 } },
    vertexShader: /* glsl */ `
      uniform vec2 uFrom, uTo, uMove; uniform float uSpan, uReach; varying vec2 vP;
      void main(){
        vec2 low = min(uFrom, uTo) - uReach, high = max(uFrom, uTo) + uReach;
        vP = mix(low, high, position.xy * .5 + .5);
        gl_Position = vec4((vP + uMove) / uSpan * 2. - 1., 0., 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec2 uFrom, uTo; uniform float uTime, uGone, uWide, uReach; varying vec2 vP; ${NOISE}
      void main(){
        vec2 go = uTo - uFrom, at = vP - uFrom; float k = clamp(dot(at, go) / max(dot(go, go), 1e-4), 0., 1.);
        float r = length(at - go * k), s = uGone + k * length(go);
        if(uReach > 9.){ gl_FragColor = vec4(r > uReach ? -9999. : uTime - max(0., r - 4.) / uReach * ${(DRIES * 1.6).toFixed(1)}); return; }
        // the hand presses harder in some places than in others
        float wide = uWide * (.62 + .62 * noise(vec2(s * .16, 3.)) + .22 * noise(vec2(s * .7, 9.)));
        float line = uTime - max(0., r - wide * .42) / (wide * .62) * ${DRIES.toFixed(1)};
        float creep = max(0., r - wide * .5), wash = uTime + creep * creep * 24.;
        if(r > 4.8) discard;
        gl_FragColor = vec4(line, r < 1.2 + wide * 2.2 ? wash : -9999., 0., 1.);
      }`,
  });
}

/** How thick the mist is all the way round us, at each of the four distances `veil` looks for it. */
export function banksMaterial() {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { uTime: U.uTime, uBlown: U.uBlown, uBack: U.uBack, uEye: { value: new THREE.Vector2() } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uBack; uniform vec2 uBlown, uEye; varying vec2 vUv; ${NOISE}
      void main(){
        float u = vUv.x; vec2 d = u < .5 ? vec2(1. - 4. * u, 0.) : vec2(4. * u - 3., 0.);
        d.y = (1. - abs(d.x)) * (u < .5 ? 1. : -1.); d = normalize(d);
        vec4 t = vec4(34., 66., 112., 176.), n;
        for(int i=0;i<4;i++){
          vec2 q = uEye + d * (t[i] + uBack) - uBlown * .45;
          n[i] = noise(q * .0135 + float(i) * 7.3) * .66 + noise(q * .047 + vec2(0., uTime * .016)) * .34;
        }
        gl_FragColor = n;
      }`,
  });
}

/** Air for solid things. Seen from high up, at the rim, they dissolve into exactly what is behind them. */
const DISTANCE = /* glsl */ `
  vec3 distant(vec3 col, vec3 wp){
    vec3 d = wp - cameraPosition; float dist = reach(d); d = normalize(d);
    col = recede(col, d, dist, wp.y);
    float gone = rim(dist);
    if(gone > 0.) col = mix(col, d.y > 0. ? skyAll(d) : far_(d), gone);
    return col;
  }
`;

const VERT = /* glsl */ `
  attribute vec3 tint; attribute float glow; attribute float sway; attribute vec2 brush;
  #ifdef STONE
    attribute vec4 apart; varying vec4 vApart;
  #endif
  uniform float uTime, uSwim;
  varying vec3 vP, vN, vC; varying float vG, vS, vW; varying vec2 vB;
  varying vec3 vLocal;
  uniform vec2 uBlown; ${NOISE} ${WIND}
  void main(){
    vec3 p = position;
    vLocal = position;
    #ifdef SWIM
      float w = uTime * 1.1 - p.z * .16;
      p.y += sin(w) * .055 * max(p.z + 7., 0.) ;
    #endif
    vec4 wp = modelMatrix * vec4(p, 1.);
    float s = sin(uTime * 1.3 + wp.x * .35 + wp.z * .27) + .5 * sin(uTime * 2.3 + wp.x * .9);
    wp.x += s * sway * .16; wp.z += s * sway * .08;
    vW = 0.;
    if(sway > .001){
      // a gust leans on it, and it shivers for as long as that lasts
      vec2 push = uWind.xy * gust(wp.xz) + normalize(wp.xz - uBurst.xy + .001) * ringing(wp.xz) * 1.6;
      vW = length(push);
      wp.xz += push * sway * (.62 + .22 * sin(uTime * 6.1 + wp.x * .8 + wp.z * .6) + .10 * sin(uTime * 9.7 + wp.z * 1.9));
      wp.y -= vW * vW * sway * .14;
    }
    vP = wp.xyz; vN = mat3(modelMatrix) * normal; vC = tint; vG = glow; vS = sway; vB = brush;
    #ifdef STONE
      vApart = apart;
    #endif
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FRAG = /* glsl */ `
  ${COMMON} ${SKY} ${DISTANCE}
  uniform float uLit, uGrain, uCloud, uInside, uFine; uniform vec4 uLamp[${LAMPS}];
  varying vec3 vP, vN, vC, vLocal; varying float vG, vS, vW; varying vec2 vB;
  #ifdef STONE
    varying vec4 vApart;
    // Close to, the ground is laid down in dabs of the brush: along the level, and down anything steep.
    // Moves p to the middle of the dab it's in, so that a dab is all one colour in one light.
    float dab(inout vec3 p, vec3 n, float by){
      vec3 m = abs(n); bool flat_ = m.y > .62, side = m.x > m.z;
      vec2 size = flat_ ? vec2(.66, .9) : vec2(1.05, .44);
      vec2 u = (flat_ ? p.xz : vec2(side ? p.z : p.x, p.y)) * size;
      vec2 q = u + (vec2(noise(u * 3.1), noise(u * 3.1 + 40.)) - .5) * .4 + (vec2(noise(u * 13.), noise(u * 13. + 9.)) - .5) * .06;
      vec2 id = floor(q), mid = q; float least = 9., tone = .5;
      for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
        vec2 c = id + vec2(float(i), float(j)); float h = hash(c + 3.);
        c += .5 + (vec2(h, hash(c + 71.)) - .5) * .8;
        vec2 to = q - c; float d = dot(to, to) + h * .16;
        if(d < least){ least = d; mid = c; tone = h; }
      }
      vec2 go = (mid - q) / size * by;
      if(flat_) p.xz += go; else { p.y += go.y; if(side) p.z += go.x; else p.x += go.x; }
      return (tone - .5) * by;
    }
  #endif
  // Strokes pulled down a rock face by a brush that's running dry: long the way the rock falls, narrow
  // across it, and each with a beginning and an end. wide: how many to a metre.
  float pulled(float across, float down, float wide){
    float u = across * wide + (noise(vec2(across * .3, down * .09)) - .5) * 1.5 * wide;
    float row = floor(u), f = fract(u) - .5;
    float at_ = down * .085 + hash(vec2(row, 3.)) * 40.;
    float body = smoothstep(.42, .66, noise(vec2(at_ * 1.6, row * 7.1)));
    float edge = .10 + .34 * body, aa = fwidth(u) * .8;
    float hair = noise(vec2(u * 9., down * .5 + row * 5.));
    return body * smoothstep(edge + aa, edge - .16 - aa, abs(f)) * smoothstep(.12, .52, hair + body * .3) * smoothstep(1.2, .4, aa);
  }
  void main(){ soak(vP.xz);
    #ifdef STONE
      // rock seen from within: out of the way if it's in front of us, and dark if it isn't
      if(!gl_FrontFacing && uInside > 0.){
        if(length(vP - cameraPosition) < uInside) discard;
        gl_FragColor = vec4(mix(vec3(.035, .03, .08), vec3(.03, .1, .12), smoothstep(2., 0., vP.y)), 1.);
        return;
      }
    #endif
    vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
    float x = dot(n, uKey) * .5 + .5;
    vec3 a = vC, p = vLocal;
    float away = length(vP - cameraPosition), close = 1. - smoothstep(30., 110., away), by = 0.;
    #ifdef STONE
      float s = vApart.w, sw = fwidth(s);
      float earth = clamp(-vG, 0., 1.) * uInk;
      by = clamp(-vG, 0., 1.) * uFine * (1. - smoothstep(26., 100., away)) * (1. - uInk);
      if(by > .004){
        float tone = dab(p, n, by);
        x += tone * .09;
        // of the two colours that meet here, this dab is one or the other
        float rag = tone * .6 + (noise(vLocal.xz * 1.7 + vLocal.y * vec2(1.3, .9)) - .5) * .5;
        a += vApart.rgb * (smoothstep(-.06 - sw, .06 + sw, s + rag) - .5 - clamp(s, -.5, .5)) * by * .9;
        a *= 1. + tone * .055;
      }
    #endif
    float brush = fbm(p.xz * .55 + p.y * vec2(.31, .47)) - .5;
    #ifdef STONE
      x += brush * .42 * (1. - earth * .55);
    #else
      x += brush * .42 * (1. - uInk * .55);
    #endif
    // leaves are put down in dabs, so the light arrives on them in pieces
    float leafy = smoothstep(.02, .08, vS);
    x += leafy * close * (noise(vLocal.xz * 2.7 + vLocal.y * 2.3) - .5) * .5;
    x += leafy * min(vW, 1.4) * .17; // and turn their pale sides up as the wind goes over
    #ifdef STONE
      float flat_ = smoothstep(.55, .8, n.y), steep = (1. - flat_) * (1. - leafy);
      // beds that were laid down flat and have since had time to bend, or the marks of rain
      float mark = uGrain < .5
        ? smoothstep(.34, .66, noise(vec2(p.y * .5 + fbm(p.xz * .06) * 3.4, 4. + dot(p.xz, vec2(.09, .13)))))
        : smoothstep(.3, .7, noise(vec2(dot(p.xz, vec2(.83, .61)) * 1.1 + p.y * .04, p.y * .06 + 9.)));
      a *= 1. + steep * (mark - .55) * mix(.17, .24, uGrain) * (1. - earth);
      a *= 1. + flat_ * (1. - leafy) * close * (noise(p.xz * vec2(1.9, 2.6) + noise(p.xz * .4) * 3.) - .5) * .2;
      a *= 1. - .2 * steep * smoothstep(.7, .25, vP.y);
    #endif
    a *= 1. + brush * .22;
    float loud = 0., has = 0., pull = 0., wet = .75; vec3 pigment = vec3(0.);
    if(uInk > 0.){
      // everything is ink but red things, blossom, and leaves that have turned
      float l = dot(a, vec3(.3, .55, .15)), mine = step(vB.y, -.9);
      loud = mix(max(smoothstep(.17, .30, a.r - max(a.g, a.b)), step(.5, vB.x)), max(vB.x, 0.), mine);
      vec3 ink = vec3(l * mix(.62, 1., smoothstep(.34, .70, l)));
      // a leaf is one touch of the brush, wet or dry
      ink = mix(ink, vec3(.05 + .66 * smoothstep(.26, .80, l)), mine * step(.02, vS));
      ink *= 1. + min(vB.x, 0.) * .7;
      #ifdef STONE
        // the ground is hardly touched: one pale wash, wetter in the hollows, and bare on top
        float pool = fbm(p.xz * .075 + p.y * .05 + 20.);
        float land = mix(mix(.70, .86, smoothstep(.30, .62, pool)), mix(.52, .74, smoothstep(.28, .64, pool)), steep);
        ink = mix(ink, vec3(land + (l - .6) * .22), earth);
        wet = mix(wet, smoothstep(.22, .66, pool), earth);
      #endif
      ink *= vec3(1.03, 1., .95);
      a = mix(a, mix(mix(ink, a, .12), mix(vec3(dot(a, vec3(.3, .55, .15))), a, 1.18), loud), uInk);
      keep = max(loud, mine * .5) * uInk;
      #ifdef STONE
        if(earth > .01 && steep > .01){
          // which way the rock faces decides which way is across it
          vec3 m = abs(n); float turn = smoothstep(-.14, .14, m.x - m.z);
          float shy = smoothstep(.86, .40, x) * .8 + .2, far = smoothstep(120., 40., away);
          float big = mix(pulled(p.x, p.y, .55), pulled(p.z + 31., p.y, .55), turn);
          float thin = mix(pulled(p.x + 9., p.y * 1.7, 1.5), pulled(p.z + 57., p.y * 1.7, 1.5), turn);
          pull = max(big, thin * .75 * smoothstep(75., 25., away)) * steep * shy * earth * mix(.55, 1., far);
          pull *= smoothstep(-.97, -.62, n.y); // nothing runs down a ceiling
          a *= 1. - pull * .58;
          keep = max(keep, pull * .5);
        }
      #endif
      // Colour that has come back, a letter at a time. It's ground stone: malachite for whatever grows, ochre
      // for sand and straw, and azurite for rock, thickest at the top and running out before the water.
      vec4 back = vec4(came(0, vP.xz), came(1, vP.xz), came(4, vP.xz), came(3, vP.xz));
      if(back.x + back.y + back.z + back.w > 0.){
        float L = dot(vC, vec3(.3, .55, .15)), deep = smoothstep(.30, .78, L);
        vec3 own = clamp(mix(vec3(L), vC, 1.7), 0., 1.);
        float leaf = smoothstep(-.02, .05, vC.g - vC.r) * smoothstep(0., .06, vC.g - vC.b);
        float straw = smoothstep(.07, .22, min(vC.r, vC.g) - vC.b) * (1. - leaf);
        float rock = 0., foot = 0., bloom_ = smoothstep(.02, .10, vC.b - vC.g) * smoothstep(.05, .16, max(vC.r, vC.b) - vC.g);
        #ifdef STONE
          bloom_ *= 1. - earth;
          rock = earth * steep * smoothstep(1., 11., vLocal.y + brush * 5.) * (1. - leaf * .5);
          foot = earth * steep * smoothstep(7., 1.5, vLocal.y + brush * 4.) * .55;
          // whatever lies flat enough to grow on is green to some degree, and it runs down over the edge a little
          float lawn = earth * smoothstep(.50, .78, n.y + brush * .3) * smoothstep(.8, 2.2, vLocal.y);
          leaf = max(leaf, lawn * .62); straw *= 1. - lawn * .45;
          // on anything steeper it's moss, and comes in patches
          if(leaf > .02 && n.y < .97) leaf *= mix(1., smoothstep(.34, .66, noise(p.xz * .7 + p.y * vec2(.55, .4)) * .7 + noise(p.xz * 2.3 + p.y * 1.7) * .3 + (n.y - .66) * 1.5), earth);
        #endif
        vec4 q = back * vec4(leaf * (1. - rock) * 1.15, max(straw * (1. - rock), foot), rock, bloom_);
        q.xyz *= mix(.55, 1.05, wet);
        pigment = q.x * mix(own, mix(vec3(.04, .40, .32), vec3(.44, .77, .46), deep), .66)
          + q.y * mix(own, mix(vec3(.70, .40, .12), vec3(1., .82, .44), deep), .6)
          + q.z * mix(vec3(.07, .27, .47), vec3(.36, .64, .74), deep * .7 + brush * .8)
          + q.w * own;
        float all = q.x + q.y + q.z + q.w;
        pigment /= max(all, .001);
        has = min(all, 1.) * (1. - loud);
        keep = max(keep, has * .6 * uInk);
      }
    }
    // moonlight is softer: shadows borrow blue from the sea, edges melt
    vec3 dark = a * mix(uShade * 1.18, uShade * .95 + uHor * .34, uNight);
    #ifdef STONE
      // a cliff in shade is a second wash over the first, not a hole in the paper
      dark = mix(dark, a * mix(uShade, uHor, .46), earth * (1. - uNight * .7));
    #endif
    dark *= 1. + uNight * .22 * (1. - abs(n.y));
    // cloud lets the light through: its underside is only a little cooler than its top
    dark = mix(dark, a * mix(mix(uShade, uHor, .55), uLight, .34) * mix(1.12, 1.5, uNight), uCloud);
    vec3 lit = a * uLight * mix(1.06, .78, uNight);
    float soft = uNight * .10 + uRain * .06, edge = .035 * by;
    #ifdef STONE
      soft += earth * .11;
    #endif
    vec3 k = mix(dark, mix(dark, lit, .56), smoothstep(.40 - soft + edge, .49 + soft - edge, x));
    k = mix(k, lit, smoothstep(.66 - soft * .5 + edge, .74 + soft - edge, x) * (1. - uRain * .45));
    if(uInk * loud > 0.){
      // and what colour there is goes on straight from the pot: its shadows are more of itself, never grey
      vec3 own = vC * (1. + brush * .2);
      float rosy = smoothstep(-.2, -.08, vC.b - vC.g) * smoothstep(.04, .14, vC.r - vC.g);
      own = mix(own, own * vec3(1.02, .85, .93), rosy);
      own = clamp(mix(vec3(dot(own, vec3(.3, .55, .15))), own, mix(1.6, 1.32, rosy)), 0., 1.);
      vec3 low = own * mix(mix(vec3(.80, .58, .62), vec3(.93, .66, .78), rosy), vec3(.42, .36, .52), uNight);
      vec3 high = own * mix(vec3(1.05), uLight * .8, uNight);
      k = mix(k, mix(low, high, smoothstep(.30, .66, x)), loud * uInk);
    }
    if(has > 0.){
      vec3 low = pigment * mix(vec3(.46, .50, .62), vec3(.24, .28, .46), uNight);
      vec3 high = pigment * mix(vec3(1.06) * mix(vec3(1.), vec3(1.06, 1., .86), uSky.x), uLight * .74, uNight);
      vec3 laid = mix(mix(low, high, .5), low, smoothstep(.52, .30, x));
      laid = mix(laid, high, smoothstep(.50, .74, x)) * (1. + brush * .35) * (1. - pull * .5);
      k = mix(k, laid, has * uInk * .92);
    }
    if(uInk * uNight > .01){
      float dusky = uInk * uNight; vec3 e = (cameraPosition - vP) / away;
      // moonlight catches whatever turns away from us towards it
      float brink = pow(max(0., 1. - abs(dot(n, e))), 2.6) * smoothstep(-.15, .65, dot(n, normalize(vec3(uMoon.x, uMoon.y + .35, uMoon.z))));
      k += uLight * brink * (1. - leafy * .6) * .46 * dusky * (.6 + brush);
      // and lamps light what's near them
      vec3 of = mix(a, mix(vec3(dot(vC, vec3(.3, .55, .15))), vC, 1.3), .55), warm = vec3(0.);
      for(int i=0;i<${LAMPS};i++){
        vec3 to = uLamp[i].xyz - vP; float d2 = dot(to, to);
        if(uLamp[i].w <= 0. || d2 > 1100.) continue;
        float in_ = 1. - d2 / 1100.;
        warm += mix(vec3(1., .40, .12), vec3(1., .70, .34), 1. / (1. + d2 * .03)) * uLamp[i].w * in_ * in_ / (1. + d2 * .045) * (.25 + .75 * max(dot(n, to / sqrt(d2 + .01)), 0.));
      }
      k += of * warm * 1.5 * dusky * (1. + brush * .8);
    }
    #ifdef SWIM
      vec2 sp = vLocal.zy * 1.5 + vLocal.x * .6;
      float star = smoothstep(.36, .0, length(fract(sp) - .5 - (hash(floor(sp)) - .5) * .5)) * step(.62, hash(floor(sp) + 3.));
      k += vec3(.75,.95,1.) * star * uNight * (.6 + .4 * sin(uTime * 2. + hash(floor(sp)) * 30.));
    #endif
    #ifdef STONE
      // the sea laps at it
      float lap = vP.y - .1 - .07 * sin(uTime * 1.1 + (vP.x + vP.z) * .5) - .12 * noise(vP.xz * 1.6 + uTime * .3);
      k = mix(k, mix(uHor, uLight, .7), smoothstep(.13, .05, abs(lap)) * .6 * (1. - uAloft));
      // the wash runs out before it gets to the water
      k = mix(k, mix(uHor, uLight, .5), uInk * steep * smoothstep(5.5, .2, vP.y + brush * 4.) * .62 * (1. - uAloft));
    #endif
    float g = clamp(max(vG, 0.) * uNight + uLit, 0., 1.);
    k = mix(k, vec3(1., .82, .5), g);
    k = distant(k, vP);
    // What outline it's to be given: see edgeMaterial. Nothing is none at all, and 1 is one that goes by the
    // place it's in. Things that move bring their own with them, from .1 to .5, or it would change as they go.
    float line = clamp(1. + vB.y, 0., 1.);
    #ifndef STONE
      line *= .1 + .4 * noise(vLocal.xz * .9 + vLocal.y * vec2(.7, .5) + 3.);
    #else
      if(line < .99) line *= .45; // a light touch, the same all round
    #endif
    gl_FragColor = vec4(k, line);
  }
`;

/** `grain`: 0 for rock in level beds, 1 for rock fluted by the rain. */
export function gouache({ stone = false, swim = false, grain = 0, cloud = 0 } = {}) {
  const defines = {};
  if (stone) defines.STONE = 1;
  if (swim) defines.SWIM = 1;
  return new THREE.ShaderMaterial({
    defines,
    uniforms: { ...U, uLit: { value: 0 }, uSwim: { value: 0 }, uGrain: { value: grain }, uCloud: { value: cloud } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.DoubleSide,
  });
}

export function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: U,
    vertexShader: `varying vec3 vP; void main(){ vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `
      ${COMMON} ${SKY}
      varying vec3 vP;
      void main(){
        // it gets to the sky last, from the bottom up
        vec3 up_ = normalize(vP - cameraPosition);
        soakTo(uFlood.z - 190. - max(up_.y, 0.) * 260. + (uFlood.w > 0. ? fbm(up_.xz * 2.6 + up_.y * 3.) - .5 : 0.) * 80.);
        vec3 d = normalize(vP - cameraPosition);
        gl_FragColor = vec4(skyAll(d), 1.);
      }`,
  });
}

export const RIPPLES = 30;
export const waterShader = {
  name: "Sea",
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vP;
    void main(){ vUv = textureMatrix * vec4(position,1.); vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */ `
    ${COMMON} ${FOG} ${WIND}
    uniform vec3 uPigment[5]; uniform vec4 uLamp[${LAMPS}];
    uniform sampler2D tDiffuse, uShore, uTrail; uniform vec4 uRipples[${RIPPLES}]; uniform vec4 uGuest, uDen; uniform vec3 uDenWay; uniform float uVoyage;
    varying vec4 vUv; varying vec3 vP;
    // Short strokes of the brush lying on the water, each across our view of it. They swell, and go.
    float marks(vec2 p, float cell, float dist, float seed, float more){
      vec2 id = floor(p / cell);
      float h = hash(id + seed), h2 = hash(id + seed + 19.7), h3 = hash(id + seed + 5.3);
      if(h > .62 * smoothstep(.44, .70, noise(id * cell * .055 + seed)) + more) return 0.;
      vec2 c = (id + .5 + (vec2(h2, h3) - .5) * .3) * cell, to = p - c, go = normalize(c - cameraPosition.xz + .001);
      float a = dot(to, vec2(-go.y, go.x)), b = dot(to, go);
      float life = smoothstep(-.2, .8, sin(uTime * (.3 + h2 * .4) + h3 * 40.));
      float half_ = cell * (.18 + .22 * h2) * (.6 + .4 * life), e = 1. - a * a / (half_ * half_);
      if(e <= 0. || life <= 0.) return 0.;
      b += a * a / half_ * (h3 - .5) * .5 + a * (h2 - .5) * .22 + (noise(vec2(a * 2.2, h * 90.)) - .5) * .06 * cell * .3;
      float wide = (.018 + dist * .0042) * sqrt(e) * (.45 + h3), aa = dist * dist / max(cameraPosition.y, 2.) * .0007 + .004;
      return smoothstep(wide + aa, wide - aa, abs(b)) * life * (.5 + .5 * noise(vec2(a * 6., b * 9. + h * 30.)));
    }
    void main(){ soak(vP.xz);
      vec3 v = cameraPosition - vP; float dist = length(v); v /= dist;
      float near = exp(-dist * .012);
      vec2 p = vP.xz;
      vec2 g = vec2(noise(p*.32 + uTime*.22), noise(p*.32 + 40. - uTime*.19)) - .5;
      g += (vec2(noise(p*1.1 - uTime*.4), noise(p*1.1 + 80. + uTime*.35)) - .5) * .45;
      // where a gust comes down, the water is ruffled
      float blown = min(gust(p) + ringing(p), 1.6) * (1. - uStill);
      g *= (1. - uStill * .94) * (1. + blown * .7);
      float ring = 0.;
      for(int i=0;i<${RIPPLES};i++){
        vec4 r = uRipples[i]; float age = uTime - r.z;
        if(r.w <= 0. || age > 6.) continue;
        vec2 to = p - r.xy; float d = length(to) + .001; float x = d - age * 2.1 - .25;
        float w = exp(-x*x*3.5) * r.w * exp(-age*.62);
        ring += w; g += to / d * w * sin(x * 5.) * 1.7;
      }
      if(uRain > .01 && dist < 90.){
        for(int i=0;i<2;i++){
          vec2 q = p * (.62 + float(i) * .33) + float(i) * 17.3;
          vec2 id = floor(q);
          float T = uTime * (.9 + float(i) * .25) + hash(id) * 9.;
          float f = fract(T), beat = floor(T);
          vec2 to = fract(q) - .3 - .4 * vec2(hash(id + beat * 1.7), hash(id + beat * 2.9 + 5.));
          float w = smoothstep(.055, .0, abs(length(to) - f * .3)) * (1. - f) * step(hash(id + beat), uRain * .85);
          ring += w * 1.5 * exp(-dist * .022); g += normalize(to + .0001) * w * .5;
        }
      }
      vec2 uv = vUv.xy / vUv.w + g * vec2(.016, .05) * (.25 + near);
      vec3 refl = texture2D(tDiffuse, clamp(uv, .002, .998)).rgb;
      float fr = mix(.42, .97, pow(1. - max(v.y, 0.), 3.2));
      fr = mix(fr, .96, uStill);
      vec3 deep = mix(uShade, uTop, .45) * mix(.92, .7, uNight);
      vec3 k = mix(deep, refl, fr);
      // under the roof of the cave there's no sky for it to be the colour of
      float roof = 0.;
      if(uInk > 0. && uDen.z > 0.){
        vec2 r = p - uDen.xy; float al = dot(r, uDenWay.xy), la = abs(dot(r, vec2(-uDenWay.y, uDenWay.x)));
        roof = uInk * smoothstep(.4, -1.6, min(length(r) - uDen.z, max(la - uDenWay.z, max(-al, al - uDen.w))));
      }
      if(uInk > 0.){
        // the sea is mostly paper. What stands in it is told by a few broken strokes
        vec3 bare = mix(mix(uHor, uLight, .35), mix(uMid, uShade, .22), smoothstep(60., 3., dist) * .5);
        bare = mix(bare, mix(uTop, uHor, .10 + .55 * smoothstep(8., 130., dist)), uNight);
        float dry = noise(p * .55 + g * 2.) * .6 + noise(p * 1.7 + 30. + uTime * .05) * .4;
        float told = smoothstep(.32, .62, dry) * mix(.56, .36, smoothstep(20., 90., dist));
        told *= smoothstep(.04, .34, length(refl - skyBase(normalize(vec3(-v.x, v.y, -v.z)))));
        k = mix(k, mix(bare, refl, told), uInk * (1. - uStill * .7));
        k = mix(k, vec3(.028, .03, .042) + refl * .7, roof);
      }
      // its own colour, once that has come back: deep straight down and far out, and pale between
      // (and in paint too, when we're looking straight down on it)
      float above = uClear * (1. - uInk) * smoothstep(12., 50., cameraPosition.y), sea = max(came(2, p) * uInk, above) * (1. - roof);
      if(sea > 0.){
        float pool = noise(p * .035 + g * .5) * .64 + noise(p * .11 + 9.) * .36, down = smoothstep(.10, .62, v.y);
        float deep_ = max(down * .8, smoothstep(40., 190., dist) * .75) + (pool - .5) * .9;
        vec3 blue = mix(vec3(.36, .78, .80), vec3(.03, .33, .62), clamp(deep_ - above * .34, 0., 1.));
        blue = mix(blue, blue * vec3(.16, .24, .34) + vec3(.0, .012, .03), uNight);
        k = mix(k, mix(blue, k * mix(blue, vec3(1.), .35) * 1.1, .30), min(sea, 1.2) * .80);
      }
      // and any colour on its way across goes over the water as a ring of pigment
      if(uInk > 0.) for(int i=0;i<5;i++){
        vec4 b = uBloom[i];
        if(b.w <= 0. || b.z > 900.) continue;
        float in_ = b.z - length(p - b.xy) + (noise(p * .06) - .5) * 26. + (noise(p * .29) - .5) * 8. + g.x * 5.;
        float f = smoothstep(0., 5., in_) * exp(-max(in_ - 5., 0.) / (7. + b.z * .10)) * smoothstep(420., 200., b.z);
        k = mix(k, uPigment[i] * mix(1., .55, uNight) * (.86 + .3 * noise(p * .5)), f * .78 * uInk);
      }
      // over sand and rock the water is shallow, and clear, and another colour
      vec2 bent = p + g * 1.6;
      float shore = texture2D(uShore, bent / 560.).r * (1. - uAloft);
      vec3 pale = mix(mix(mix(uHor, vec3(.33, .80, .74), .62) * uLight, vec3(.52, .90, .84), above), vec3(.12, .44, .52), uNight);
      k = mix(k, pale, smoothstep(.05, .95, shore) * mix(.62, .42, uNight) * (1. - uInk * .85 + sea * .75) * (1. - uRain * .4) * mix(1., .5, uStill));
      float lace = shore + (noise(p * 1.3 + uTime * .12) - .5) * .20 + sin(uTime * .8 + noise(p * .12) * 9.) * .035;
      k = mix(k, mix(uHor, uLight, .75), (smoothstep(.80, .84, lace) * smoothstep(.95, .88, lace) + .5 * smoothstep(.60, .63, lace) * smoothstep(.69, .65, lace)) * .55 * near * (1. - roof * .8));
      // dry-brush strokes on the swell
      float s = noise(p * vec2(.42, .5) + g + uTime * .06);
      k = mix(k, uLight, smoothstep(.75, .79, s) * near * (1. - uStill) * .20 * (1. - uNight * .6) * (1. - uRain) * (1. - uInk));
      k = mix(k, deep, smoothstep(.24, .19, s) * near * .22 * (1. - uStill) * (1. - uInk));
      if(uInk > 0.){
        float m = max(marks(p, 3.1, dist, 3., blown * .34) * smoothstep(46., 22., dist), marks(p, 7.3, dist, 51., blown * .2) * smoothstep(120., 60., dist));
        k = mix(k, mix(uShade, uLight, uNight * .4), uInk * m * .5 * (1. - roof) * (1. - uStill) * (1. - smoothstep(.05, .3, shore)));
      }
      vec4 inked = vec4(0.);
      float shown = max(uInk * (1. - uStill), uVoyage);
      // (halfway between somewhere it's been and somewhere it hasn't, the map says nothing sensible)
      float torn = uVoyage > 0. ? fwidth(texture2D(uTrail, (p + g * .55) / 560.).g) : 0.;
      if(shown > 0.){
        // The line the boat has drawn: ink by day, and light by night. It goes on wet and dark, creeps outwards
        // as a pale wash, and dries away from the edges in.
        vec2 drawn = texture2D(uTrail, (p + g * .55) / 560.).rg;
        float age = (uTime - drawn.x) / ${DRIES.toFixed(1)}, since = uTime - drawn.y;
        // for the ending it all comes back, however long ago it dried
        if(uVoyage > 0. && drawn.y > -9000. && torn < 120.) age = mix(age, min(age, max(0., drawn.y - drawn.x) / ${DRIES.toFixed(1)}), uVoyage);
        // seen from far off it's drawn with a wider brush, or it would be too thin to see
        float room = .82 + dist * .010;
        if(age < room || (since > 0. && since < ${DRIES.toFixed(1)})){
          float hair = noise(p * 1.9 + 60.) * .55 + noise(p * 5.3) * .45, far = smoothstep(30., 110., dist);
          hair = mix(hair, .5, far);
          float line = smoothstep(room, room * .66, age + (hair - .5) * .75) * mix(.86, .30, smoothstep(.0, .9, age / room));
          line *= smoothstep(.1, 2.4, uTime - drawn.x + far * 9.) * mix(.55 + .75 * hair, 1., far); // it takes a moment to bite
          float wash = since > 0. ? smoothstep(0., 14. + max(since, 0.) * .5, since + .01) * (1. - smoothstep(10., ${DRIES.toFixed(1)} * .5, since)) * (.6 + .5 * noise(p * .7 + 20.)) : 0.;
          vec3 wet = mix(uShade * .55, uLight * vec3(.84, .92, 1.), uNight);
          wet = mix(wet, vec3(1., .91, .68), uVoyage * (1. - uInk)); // and where the paint has been, it's gold
          k = mix(k, mix(k, wet, mix(.26, .09, uNight)), wash * shown);
          inked = vec4(wet, line * shown * mix(.74, .60, uNight));
          k = mix(k, inked.rgb, inked.a);
        }
      }
      // the road of light
      vec3 src = uNight > .5 ? uMoon : uSun;
      float road = smoothstep(.965, .9995, dot(-normalize(v.xz), normalize(src.xz)));
      float gl = smoothstep(.62, .7, noise(p * vec2(.5, .9) + vec2(uTime * .5, -uTime * .3)));
      if(uInk > 0.){
        // in ink it's laid down in level strokes, the same colour as what it comes from
        vec2 sd = normalize(src.xz), rel = p - cameraPosition.xz; float al = dot(rel, sd), la = dot(rel, vec2(-sd.y, sd.x)), w = dot(p, sd);
        float n = mix(noise(vec2(la * .5, w * 1.5 - uTime * .35)), noise(vec2(la * .2 + 9., w * .42 - uTime * .12)), smoothstep(14., 40., dist));
        n = mix(n, noise(vec2(la * .07 + 4., w * .13 - uTime * .05)), smoothstep(50., 130., dist));
        float in_ = smoothstep(1., .35, abs(la) / (max(al, 0.) * .085 + .3) + (n - .5) * .7) * step(0., al);
        vec3 glow = mix(mix(vec3(.94, .30, .16), vec3(1., .72, .28), came(1, p) * .7), uLight, uNight);
        k = mix(k, glow, uInk * in_ * (1. - roof) * smoothstep(.52, .60, n) * mix(.72, .62, uNight) * smoothstep(-.08, .06, src.y) * (1. - max(uRain, uFog) * .9) * (1. - uStill * .85));
        road *= 1. - uInk;
        // every lamp has a road of its own, long and broken, and a pool of light at its foot
        if(uNight > .02) for(int i=0;i<${LAMPS};i++){
          vec4 l = uLamp[i]; if(l.w <= 0.) continue;
          vec2 to = l.xz - cameraPosition.xz; float far = length(to); to /= max(far, .01);
          float al2 = dot(rel, to), la2 = dot(rel, vec2(-to.y, to.x)), under = length(p - l.xz);
          float glowing = exp(-under * under / (5. + l.y * 5.)) * .13;
          float wide = .30 + al2 * .016;
          if(al2 > 0. && abs(la2) < wide * 2.4){
            // brightest where a mirror would put it, and drawn out towards us and away
            float mid = far * cameraPosition.y / (cameraPosition.y + l.y), way = (al2 - mid) / (al2 > mid ? far * .10 + 2. : far * .34 + 3.);
            float w2 = dot(p, to), n2 = mix(noise(vec2(la2 * .9 + l.x, w2 * 1.5 - uTime * .4)), noise(vec2(la2 * .4 + l.z, w2 * .42 - uTime * .14)), smoothstep(16., 60., al2));
            glowing += exp(-way * way) * smoothstep(1., .25, abs(la2) / wide + (n2 - .5) * 1.1) * smoothstep(.40, .56, n2) * .85;
          }
          k += mix(vec3(1., .44, .14), vec3(1., .74, .40), min(1., glowing)) * glowing * l.w * uInk * uNight * (1. - uFog * .7) * (1. - roof);
        }
      }
      k = mix(k, uLight, road * gl * .72 * (1. - above * .62) * (1. - uStill * .85) * smoothstep(-.08, .06, src.y) * (1. - max(uRain, uFog) * .85));
      k += ring * mix(uLight * .20, vec3(.22, .85, .78), uNight) * .85 * (1. - uInk);
      k = mix(k, mix(uShade, uLight, max(uNight, roof)), min(ring, 1.) * uInk * mix(.4, .22, roof));
      // something very large, coming up from below
      if(uGuest.w > .001){
        vec2 q = p - uGuest.xy; float s = sin(uGuest.z), c = cos(uGuest.z);
        float a = -q.x * s - q.y * c, b = q.x * c - q.y * s;
        float size = .45 + .55 * uGuest.w; a /= size; b /= size;
        b += sin(uTime * 1.1 + a * .16) * .5 * smoothstep(4., -14., a);
        float e = length(vec2(b / mix(1.2, 3.9, smoothstep(-15., 2., a)), a / 13.5));
        e = min(e, length(vec2((abs(b) - 4.6) / 3.4, (a - 4. + abs(b) * .4) / 1.5)));
        e = min(e, length(vec2(b / 5., (a + 14. + abs(b) * .3) / 1.5)));
        float body = smoothstep(1.15, .62, e) * uGuest.w;
        vec2 sp = vec2(a, b) * 1.1; float r = hash(floor(sp));
        float spark = smoothstep(.34, 0., length(fract(sp) - .5)) * step(.7, r) * (.5 + .5 * sin(uTime * 2. + r * 40.));
        float dim = uInk * (1. - uNight);
        k = mix(k, mix(vec3(.30, .74, .80), uShade * .8, dim), body * .62) + vec3(.7, .95, 1.) * spark * body * .7 * (1. - dim);
      }
      k *= 1. - wetHere * vec3(.34, .24, .12);
      keep = min(sea, 1.) * smoothstep(12., 60., cameraPosition.y); // from up there it's blue a long way out
      k = air(k, vP);
      // from high up, what's been drawn can still be read when the sea around it has gone to bare paper
      if(inked.a > 0.) k = mix(k, mix(uHor, inked.rgb, .74), inked.a * smoothstep(24., 60., cameraPosition.y) * smoothstep(330., 200., dist));
      gl_FragColor = vec4(k, 1.);
    }`,
};

/** Points of light that make up the drawing, on the sea or in the night sky. */
export function lightsMaterial(size, bias) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uDraw: { value: 0 }, uShow: { value: 0 }, uRise: { value: 0 }, uPx: { value: 800 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float at, lit, big; uniform float uTime, uDraw, uShow, uRise, uPx; varying float vA, vB;
      void main(){
        vec3 p = position;
        float seed = fract(at * 517.3 + p.x * .71);
        // asleep, so it breathes
        float in_ = sin(uTime * .85) * .014 * smoothstep(-95., -40., p.z);
        p.xz += (p.xz - vec2(5., 15.)) * in_;
        p.y += uRise * (260. + seed * 160.);
        vec4 m = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * m;
        // drawn as if nearer than it is: over the islands, but never over the whale
        vec4 n = projectionMatrix * vec4(m.xy, m.z + min(${bias.toFixed(1)}, -m.z * .5), 1.);
        gl_Position.z = n.z / n.w * gl_Position.w;
        float born = clamp((uDraw - at) * 22., 0., 1.);
        float pop = 1. + 1.6 * born * (1. - born) * 4. * (1. - big);
        gl_PointSize = max(2., uPx * ${size.toFixed(2)} * mix(1., 5.5, big) * (.8 + seed * .4) * pop / -m.z);
        vA = born * lit * uShow * (.82 + .18 * sin(uTime * (1. + seed) + seed * 40.));
        vB = big;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA, vB;
      void main(){
        float r = length(gl_PointCoord - .5) * 2.;
        if(r > 1. || vA < .004) discard;
        float core = smoothstep(mix(.4, .16, vB), 0., r), halo = pow(1. - r, 2.4);
        gl_FragColor = vec4((vec3(1., .86, .58) * core * mix(.8, 1., vB) + vec3(1., .58, .25) * halo * mix(.26, .6, vB)) * vA, 1.);
      }`,
  });
}

/** Falling rain: thin upright strips that recycle through a box around the boat. */
export function rainMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: U,
    ...OVER,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 seed; uniform float uTime, uRain, uInk; uniform vec2 uBlown; uniform vec3 uWind; varying float vA, vV;
      void main(){
        vec3 c = cameraPosition;
        vec3 box_ = vec3(118., 34., 118.);
        // it comes down with the wind behind it. In ink every drop is a line ruled from the sky, finer the further off
        float fall = 24. + seed.x * 8.;
        vec3 p = seed * box_;
        p.y -= uTime * fall; p.xz += uBlown * .9;
        p = mod(p - c + box_ * .5, box_) - box_ * .5 + c;
        float far = length(p.xz - c.xz);
        vec3 side = normalize(vec3(-(p.z - c.z), 0., p.x - c.x)), along = normalize(vec3(-uWind.x * 6.5, 28., -uWind.y * 6.5));
        float long_ = mix(1.5, 2.2 + seed.z * 3.4 + far * .035, uInk), wide = mix(.022 + far * .0011, .008 + far * .00085, uInk);
        p += side * position.x * wide + along * position.y * long_;
        vV = position.y;
        vA = step(fract(seed.z * 7.13), uRain) * smoothstep(7., 13., far) * mix(smoothstep(32., 18., far), smoothstep(58., 34., far), uInk) * step(0., p.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight, uHor, uShade; uniform float uInk, uNight; varying float vA, vV;
      void main(){
        if(vA < .01) discard;
        vec3 k = mix(mix(uHor, uLight, .6) * 1.08, mix(mix(uShade, uHor, .18), uLight * .8, uNight), uInk);
        gl_FragColor = vec4(k, vA * mix(.42, mix(.50, .34, uNight) * (1. - .6 * vV), uInk));
      }`,
  });
}

/** The view through the door: always the other half of the day. */
export function elsewhereMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: U,
    vertexShader: `varying vec3 vP, vL; void main(){ vL=position; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `
      ${COMMON} ${SKY} ${DISTANCE} uniform vec3 uOppTop, uOppHor; varying vec3 vP, vL;
      void main(){ soak(vP.xz);
        float h = vL.y / 11.;
        vec3 k = mix(uOppHor, uOppTop, smoothstep(.05, .9, h + (fbm(vL.xy*.6 + uTime*.1)-.5)*.25));
        vec2 s = vL.xy * 2.2; float r = hash(floor(s));
        k += (1.-uNight) * step(.75, r) * smoothstep(.2, 0., length(fract(s)-.5)) * smoothstep(.2,.5,h);
        gl_FragColor = vec4(distant(k, vP), 1.);
      }`,
  });
}

/** Petals (fall) or smoke (rise): everything happens in the vertex shader. */
export function driftMaterial({ color, rise = false, size = 1, height = 16 }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uColor: { value: c(color) }, uPx: { value: 800 } },
    ...OVER,
    vertexShader: /* glsl */ `
      attribute float seed; uniform float uTime, uPx, uInk; uniform vec3 uWind; varying float vA, vR; varying vec3 vP;
      void main(){
        float k = fract(seed * 7.31 + uTime * ${(rise ? 0.09 : 0.045).toFixed(3)} * (.7 + seed * .6));
        vec3 p = position;
        ${
          rise
            ? `p += vec3(sin(uTime+seed*20.)*.3*k, k*${height.toFixed(1)}, 0.);`
            : `p.y -= k * ${height.toFixed(1)}; p.x += sin(uTime*1.4+seed*40.)*.9; p.z += cos(uTime+seed*30.)*.8;`
        }
        vec4 w = modelMatrix * vec4(p,1.); w.xz += uWind.xy * ${rise ? "k * k * 5." : "k * 8."}; vP = w.xyz;
        vec4 m = viewMatrix * w; gl_Position = projectionMatrix * m;
        gl_PointSize = uPx * ${size.toFixed(2)} * ${rise ? "(.5+k*2.2)" : "1."} / -m.z;
        vA = smoothstep(0.,.08,k) * smoothstep(1.,${rise ? ".35" : ".9"},k)${rise ? " * mix(1., smoothstep(5., 20., -m.z), uInk)" : ""}; vR = uTime*2.*(seed-.5) + seed*6.28;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON} uniform vec3 uColor; varying float vA, vR; varying vec3 vP;
      void main(){ soak(vP.xz);
        vec2 q = gl_PointCoord - .5; float s=sin(vR), k=cos(vR); q = mat2(k,-s,s,k)*q;
        ${rise ? "" : "q.y *= 1.9;"}
        if(length(q) > .46) discard;
        vec3 d = vP - cameraPosition; float dist = reach(d);
        vec3 tone = ${rise ? "uColor" : "mix(uColor, vec3(.97, .42, .52), uInk * .85)"}; keep = ${rise ? "0." : "uInk"};
        gl_FragColor = vec4(recede(tone * mix(uLight, uShade*1.4, uNight*.6), normalize(d), dist, vP.y), vA * ${rise ? ".3 * smoothstep(.46, .2, length(q))" : "1."} * (1. - rim(dist)));
      }`,
  });
}

/** Long thin strokes of wind. Each `at` is where it began (x, y, z) and how far its head has got. */
export function ribbonMaterial(ribbons, colour) {
  const n = ribbons.length;
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uAt: { value: ribbons.map((r) => r.at) }, uWay: { value: ribbons.map((r) => r.way) }, uColor: { value: colour } },
    ...OVER,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform vec4 uAt[${n}], uWay[${n}]; uniform float uStill; varying vec3 vP; varying float vU, vV, vA, vSeed;
      vec3 path(vec4 at, vec4 way, float s, float strand){
        // they run together, draw apart in the middle, and rise and fall as they go
        float apart = strand * (.32 + .30 * sin(s * .13 + way.z + strand));
        vec2 xz = at.xz + way.xy * s + vec2(-way.y, way.x) * (sin(s * .09 + way.z) * 1.5 + sin(s * .037 + way.z * 2.) * 3. + apart * .8);
        float y = at.y + sin(s * .21 + way.z * 3.) * .62 + sin(s * .37 + way.z * 5. + strand * .5) * .20 + sin(s * .06 + way.z) * at.y * .25 + apart;
        return vec3(xz.x, max(.3, y), xz.y);
      }
      void main(){
        int k = int(position.z + .5); vec4 at = uAt[k], way = uWay[k];
        float strand = float(k % 3) - 1., own = fract(way.z * 7.3 + strand * .37), long_ = 9. + own * 9.;
        float head = at.w - abs(strand) * (1.5 + own * 4.);
        float s = max(0., head - position.x * long_);
        vec3 p = path(at, way, s, strand), to = path(at, way, s + .2, strand) - p, eye = cameraPosition - p; float far = length(eye);
        vU = position.x; vV = position.y; vSeed = way.z + strand * 3.7; vP = p;
        // pressed down just behind the tip, and lifted away to nothing
        float u = position.x, body = smoothstep(0., .22, u) * pow(max(0., 1. - u), 1.1) * 1.35;
        p += normalize(cross(to, eye) + .0001) * position.y * (.016 + far * .0019) * body * (strand == 0. ? 1.25 : .8);
        vA = at.w < 0. ? 0. : smoothstep(0., 10., head - u * long_) * smoothstep(98., 66., at.w) * smoothstep(7., 18., far) * (1. - smoothstep(0., .4, uStill)) * smoothstep(75., 48., far);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON} uniform vec3 uColor; varying vec3 vP; varying float vU, vV, vA, vSeed;
      void main(){ soak(vP.xz);
        // a few hairs of the brush, running dry towards the end
        float hair = noise(vec2(vV * 2.6 + vSeed, vU * 5. + vSeed)) * .6 + noise(vec2(vV * 6. + vSeed, vU * 17.)) * .4;
        float a = vA * smoothstep(1., .6, abs(vV)) * smoothstep(.08 + vU * .40, .36 + vU * .40, hair);
        if(a < .01) discard;
        vec3 d = vP - cameraPosition; float dist = reach(d);
        vec3 ink = mix(mix(uShade, uMid, .28), uLight, uNight);
        ink = mix(ink, uColor * mix(1., .9, uNight), .42);
        vec3 k = mix(mix(uLight, vec3(1.), .5), ink, uInk);
        gl_FragColor = vec4(murk(k, normalize(d), dist), a * mix(.42, .62, uInk) * (1. - uFog * .5) * (1. - rim(dist)));
      }`,
  });
}

/** Petals, or flecks of colour, that the wind has picked up. There are only as many as it can carry. */
export function fleckMaterial(colour) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uColor: { value: colour }, uPx: { value: 800 } },
    ...OVER,
    vertexShader: /* glsl */ `
      attribute float seed; uniform float uTime, uPx; varying float vA, vR, vF, vSeed; varying vec3 vP;
      uniform vec2 uBlown; ${NOISE} ${WIND}
      void main(){
        vec3 c = cameraPosition; vec2 box_ = vec2(92.);
        float own = fract(seed * 91.7), quick = .92 + own * .22;
        vec2 xz = position.xz * box_ + uBlown * quick * 1.25;
        xz += vec2(sin(uTime * 1.3 + seed * 90.), cos(uTime * 1.1 + seed * 70.)) * .7;
        xz = mod(xz - c.xz + box_ * .5, box_) - box_ * .5 + c.xz;
        float g = gust(xz) + ringing(xz) * 1.4, up = fract(position.y + uTime * .021 * (.5 + own));
        vP = vec3(xz.x, .5 + (1. - up) * (1. - up) * 13. + sin(uTime * 2.1 + seed * 50.) * .35, xz.y);
        vec4 m = viewMatrix * vec4(vP, 1.); gl_Position = projectionMatrix * m;
        float far = length(xz - c.xz);
        vA = smoothstep(.12 + own * .4, .42 + own * .4, g) * smoothstep(0., .08, up) * smoothstep(1., .92, up) * smoothstep(46., 36., far) * smoothstep(3., 7., far);
        gl_PointSize = max(2.2, uPx * (.17 + .17 * fract(seed * 37.)) / -m.z);
        vR = uTime * (1.2 + own * 2.) + seed * 40.; vF = uTime * (2.3 + own * 2.4) + seed * 60.; vSeed = own;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON} uniform vec3 uColor; varying float vA, vR, vF, vSeed; varying vec3 vP;
      void main(){ soak(vP.xz);
        if(vA < .02) discard;
        vec2 q = gl_PointCoord - .5; float s = sin(vR), k = cos(vR); q = mat2(k, -s, s, k) * q;
        // it tumbles, so we see it edge on as often as not
        q.y *= 1.5 / max(.32, abs(sin(vF)));
        q.x += q.y * q.y * .8;
        if(length(q) > .46) discard;
        vec3 d = vP - cameraPosition; float dist = reach(d);
        vec3 tone = mix(vec3(.97, .66, .60), uColor * (.82 + .4 * vSeed), uInk); keep = uInk;
        tone *= mix(vec3(1.), vec3(.74, .78, .92), uNight) * (sin(vF) > 0. ? 1. : .84);
        gl_FragColor = vec4(recede(tone, normalize(d), dist, vP.y), vA);
      }`,
  });
}

/** Banks of mist: soft upright cards that always face us, standing just in front of what they veil. */
export function mistMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: U,
    ...OVER,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec2 corner; attribute vec4 card; uniform float uTime; varying vec2 vQ; varying float vSeed; varying vec3 vP;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.);
        vec3 to = vec3(cameraPosition.x - w.x, 0., cameraPosition.z - w.z);
        float far = length(to); to /= max(far, .001);
        w.xyz += to * min(card.z, far * .5);
        w.xyz += vec3(to.z, 0., -to.x) * (corner.x * card.x + sin(uTime * .05 + card.w * 9.) * card.x * .22);
        w.y += corner.y * card.y;
        vQ = corner; vSeed = card.w; vP = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON} varying vec2 vQ; varying float vSeed; varying vec3 vP;
      void main(){ soak(vP.xz);
        float body = 1. - dot(vQ, vQ);
        if(body <= 0.) discard;
        float n = fbm(vQ * vec2(2.1, 1.1) + vSeed * 31. + vec2(uTime * .012, 0.));
        float a = smoothstep(.30, .62, n * .75 + body * .45 - .18) * smoothstep(0., .5, body);
        vec3 d = vP - cameraPosition; float dist = reach(d);
        vec3 k = mix(uHor, uLight, mix(.42, .12, uNight) * smoothstep(-.6, .7, vQ.y + (n - .5)));
        a *= smoothstep(mix(18., 48., uInk), mix(60., 112., uInk), dist) * (1. - rim(dist)) * mix(.62, .4, uNight) * (1. - uInk);
        a *= 1. - smoothstep(.22, .5, abs(normalize(d).y)); // from above, a card is only an edge
        gl_FragColor = vec4(murk(k, normalize(d), dist), a);
      }`,
  });
}

/** Small lights over the grass, after dark. */
export function fireflyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uPx: { value: 800 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float seed; uniform float uTime, uPx, uNight; varying float vA;
      void main(){
        vec3 p = position; float s = seed * 61.;
        p += vec3(sin(uTime * .31 + s) * 1.6, sin(uTime * .47 + s * 2.) * .5, cos(uTime * .27 + s * 3.) * 1.6);
        vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m;
        gl_PointSize = max(1.5, uPx * .5 / -m.z);
        vA = uNight * smoothstep(.1, .9, sin(uTime * (.8 + seed) + s)) * smoothstep(130., 40., -m.z);
      }`,
    fragmentShader: `varying float vA; void main(){ float r = length(gl_PointCoord - .5) * 2.; if(r > 1. || vA < .01) discard; gl_FragColor = vec4((vec3(1.,.95,.6) * smoothstep(.35, .0, r) + vec3(.75,.85,.3) * pow(1. - r, 2.5) * .5) * vA, 1.); }`,
  });
}

/** Water going over an edge. uv: across (-1 to 1), and how far along it has come. */
export function fallsMaterial(side = new THREE.Vector3()) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uPart: { value: 0 }, uSide: { value: side }, uGlow: { value: 0 } },
    ...OVER,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uPart; uniform vec3 uSide; varying vec2 vQ; varying vec3 vP; varying float vGap;
      void main(){
        vQ = uv; vGap = smoothstep(17., 5., position.y) * uPart;
        vec4 w = modelMatrix * vec4(position + uSide * uv.x * vGap * 2.6, 1.); vP = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON} uniform float uGlow; varying vec2 vQ; varying vec3 vP; varying float vGap;
      void main(){ soak(vP.xz);
        float t = uTime * 7.;
        float n = noise(vec2(vQ.x * 3.4, vQ.y * .22 - t * .22)) * .65 + noise(vec2(vQ.x * 9., vQ.y * .5 - t * .5)) * .35;
        vec3 k = mix(mix(uMid, uHor, .45), uLight, smoothstep(.22, .52, n) * mix(.95, .6, uNight));
        k = mix(k, uLight, smoothstep(5., 0., vP.y) * .5 * (1. - uNight * .5));
        k = mix(k, mix(vec3(.35, .95, .9), vec3(1., .8, .5), smoothstep(12., 0., vP.y)), uGlow * uNight * (.35 + .4 * n));
        if(uInk > 0.){
          // bare paper, and a few long hairs of ink coming down it
          float hair = noise(vec2(vQ.x * 11., vQ.y * .16 - t * .12)) * .7 + noise(vec2(vQ.x * 26., vQ.y * .3 - t * .3)) * .3;
          k = mix(k, mix(mix(uHor, uLight, .6), uShade, smoothstep(.56, .74, hair) * .5), uInk);
        }
        float a = smoothstep(1., .72, abs(vQ.x) + (n - .5) * mix(.35, 1.1, uInk));
        // for a small boat it draws itself aside, like a curtain
        a *= mix(1., smoothstep(vGap * .74 - .1, vGap * .74 + .08, abs(vQ.x) + (n - .5) * .3), smoothstep(0., .15, vGap));
        vec3 d = vP - cameraPosition; float dist = reach(d);
        gl_FragColor = vec4(recede(k, normalize(d), dist, vP.y), a * (1. - rim(dist)));
      }`,
  });
}

/** Pictures on the wall of the cave, which go about their business. */
export function paintingsMaterial(map, den) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, tMap: { value: map }, uWake: { value: 0 }, uDen: { value: new THREE.Vector4(den.r, den.top, den.w, 0) } },
    ...OVER,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 place; attribute vec3 what; uniform float uTime, uWake; uniform vec4 uDen;
      varying vec2 vQ; varying vec3 vWhat; varying float vA;
      void main(){
        float wave = place.w == 0. ? 0. : sin(uTime * 1.3 + what.z) * .12;
        float y = max(.3, place.y - position.y * place.z + wave);
        float r = uDen.x * sqrt(max(.02, 1. - pow(y / uDen.y, 2.4))) * .9;
        float mid = place.x - uTime * place.w;
        float a = mid + position.x * place.z / r;
        vec3 p = vec3(cos(a) * r, y, sin(a) * r);
        // nobody is painted across the way in
        float off = abs(atan(sin(mid), cos(mid)));
        vA = smoothstep((uDen.z + place.z * .5) / uDen.x, (uDen.z + place.z * 1.6) / uDen.x, off);
        // they come alight from the far wall outwards
        vA *= smoothstep(0., .22, uWake * 1.3 - (3.1416 - off) / 3.1416 - what.y * .08);
        vQ = position.xy * .5 + .5; vWhat = what;
        // and never seen from behind
        vec4 w = modelMatrix * vec4(p, 1.);
        vA *= smoothstep(0., .3, dot(normalize(modelMatrix[3].xz - w.xz), normalize(cameraPosition.xz - w.xz)));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON} uniform sampler2D tMap; varying vec2 vQ; varying vec3 vWhat; varying float vA;
      void main(){ soak(cameraPosition.xz);
        if(vA < .01) discard;
        float frame = floor(mod(uTime * 5. + vWhat.z, 6.));
        vec2 q = clamp(vQ, .01, .99);
        float a = texture2D(tMap, vec2((q.x + frame) / 6., (q.y + vWhat.x) / 8.)).a;
        a *= .55 + .6 * noise(vQ * 9. + vWhat.z * 7.); // the wall shows through the paint
        vec3 k = mix(vec3(1., .62, .28), vec3(1., .86, .55), fract(vWhat.y * 7.));
        k = mix(k, mix(vec3(.42, .95, .86), vec3(1., .34, .18), uInk), step(.68, fract(vWhat.y * 13.)));
        if(vWhat.x == 3. || vWhat.x == 7.) k = vec3(1., .8, .45);
        gl_FragColor = vec4(k * a * vA * (.98 + .16 * sin(uTime * 1.1 + vWhat.z)), 1.);
      }`,
  });
}

/** Strings of light, tuned by whoever strung them. */
export function stringsMaterial(n) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uRing: { value: new Array(n).fill(0) }, uShow: { value: 0.5 } },
    ...OVER,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 to; attribute vec2 along; attribute float id; uniform float uTime, uRing[${n}];
      varying float vR, vU, vS; varying vec3 vP;
      void main(){
        float u = along.x, r = uRing[int(id + .5)];
        vec3 p = mix(position, to, u);
        p.y -= sin(u * 3.1416) * 1.1;
        p.y += sin(u * 3.1416 * (1. + mod(id, 3.))) * sin(uTime * (31. + id) ) * r * .55;
        vec4 w = modelMatrix * vec4(p, 1.);
        vec3 eye = cameraPosition - w.xyz; float far = length(eye);
        vec3 dir = mat3(modelMatrix) * normalize(to - position);
        w.xyz += normalize(cross(dir, eye)) * along.y * (.035 + far * .0011) * (1. + r * 1.6);
        vP = w.xyz; vR = r; vU = u; vS = along.y;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON} uniform float uShow; varying float vR, vU, vS; varying vec3 vP;
      void main(){ soak(vP.xz);
        vec3 d = vP - cameraPosition; float dist = reach(d);
        // light runs along them even when nobody is playing
        float glint = pow(.5 + .5 * sin(vU * 9. - uTime * 1.3 + vP.y), 6.);
        vec3 k = mix(mix(uLight, vec3(1.), .4), vec3(1., .84, .5), min(1., vR * 1.4 + uNight * .4));
        float a = (uShow * (.38 + .4 * glint) + vR) * (1. - vS * vS * .6) * (1. - rim(dist)) * exp(-dist * .006);
        gl_FragColor = vec4(murk(k, normalize(d), dist), min(1., a));
      }`,
  });
}

/** The tops of clouds, from above. */
export function cloudsMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uShow: { value: 0 } },
    ...OVER,
    side: THREE.DoubleSide,
    vertexShader: `attribute float layer; varying float vL; varying vec3 vP; void main(){ vL = layer; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${COMMON} uniform float uShow; uniform sampler2D uOver; varying float vL; varying vec3 vP;
      void main(){ soak(vP.xz);
        vec3 d = vP - cameraPosition; float dist = length(d); d /= dist;
        vec2 p = vP.xz * .021 + uTime * vec2(.006, .003);
        float n = fbm(p + noise(p * 2.3 + 7.) * .5), up = .26 + vL * .30;
        if(uInk > 0. && d.y < -.02){
          // in ink they open over anything that's been drawn on the sea, as seen from here
          vec2 below = cameraPosition.xz - d.xz * cameraPosition.y / d.y;
          float since = (uTime - texture2D(uOver, below / 560.).r) / ${DRIES.toFixed(1)};
          // raggedly, where they're thin already, with a few wisps left hanging in the gap
          float rag = (noise(vP.xz * .045 + 3.) - .5) * .8 + (noise(vP.xz * .13 + uTime * .02) - .5) * .4;
          up += uInk * smoothstep(1.15, .30, since + (n - .5) * 1.3 + rag) * .62;
        }
        float a = smoothstep(up, up + .09, n);
        if(a * uShow < .01) discard;
        // which side of the billow this is, from how fast it thickens towards the light
        float lit = clamp((fbm(p + noise(p * 2.3 + 7.) * .5 - normalize(uKey.xz + .001) * .16) - n) * -3.2 + .5, 0., 1.);
        vec3 k = mix(mix(uMid, uShade, .4), mix(uLight, vec3(1.), .25), smoothstep(.12, .85, vL * .7 + lit * .45));
        k = mix(k, k * .55 + uHor * .2, uNight * .7);
        k = mix(k, far_(vec3(d.x, .02, d.z)), smoothstep(90., 290., dist) * .85);
        gl_FragColor = vec4(k, a * uShow * mix(.8, .95, vL) * smoothstep(318., 240., length(d.xz) * dist));
      }`,
  });
}

/** Someone made of fireflies. uForm: 0 scattered over the hill, 1 himself. */
export function deerMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uPx: { value: 800 }, uForm: { value: 0 }, uFade: { value: 0 }, uWalk: { value: 0 }, uStep: { value: 0 }, uHome: { value: new THREE.Vector4() } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 leg, from; attribute float seed; uniform vec4 uHome; uniform float uTime, uPx, uForm, uFade, uWalk, uStep; varying float vA; varying vec3 vK;
      void main(){
        vec3 p = position;
        if(leg.y > 0.){
          float w = uWalk + leg.x, down = max(0., leg.y - p.y), k = down / leg.y;
          float lift = max(0., cos(w)) * uStep;
          p.z -= sin(w) * .34 * down * uStep;
          p.z += lift * k * (1. - k) * 5.;
          p.y += lift * 1.5 * k * k;
        }
        p.y += sin(uWalk * 2.) * .16 * uStep + sin(uTime * .8) * .05;
        p.y += smoothstep(-3., -6., position.z) * sin(uWalk * 2. + 1.) * .22 * uStep;
        float s = seed * 61.;
        p += vec3(sin(uTime * .9 + s), sin(uTime * 1.1 + s * 2.), cos(uTime * .8 + s * 3.)) * .07;
        // each finds its place in its own time, by a roundabout way
        float f = smoothstep(seed * .62, seed * .62 + .38, uForm);
        vec3 h = from + vec3(sin(uTime * .31 + s) * 1.6, sin(uTime * .47 + s * 2.) * .5, cos(uTime * .27 + s * 3.) * 1.6) + uHome.xyz;
        // the hill they come from, as seen from where he's standing
        h.xz = vec2(h.x * cos(uHome.w) - h.z * sin(uHome.w), h.x * sin(uHome.w) + h.z * cos(uHome.w));
        float a = (1. - f) * f * 7.;
        vec3 q = mix(h, p, f); q.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * q.xz; q.y += f * (1. - f) * 14.;
        vec4 m = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * m;
        float beat = .62 + .38 * sin(uTime * (1. + seed * 1.6) + s);
        gl_PointSize = clamp(uPx * mix(.34, .52, fract(seed * 7.)) / -m.z, 2., 26.);
        vA = uFade * beat * mix(.55, 1., f);
        vK = mix(vec3(1., .93, .6), vec3(.55, 1., .86), smoothstep(8., 1., position.y) * f);
      }`,
    fragmentShader: `varying float vA; varying vec3 vK; void main(){ float r = length(gl_PointCoord - .5) * 2.; if(r > 1. || vA < .01) discard; gl_FragColor = vec4((vK * smoothstep(.42, .0, r) + vK * vec3(.8, .8, .5) * pow(1. - r, 2.4) * .42) * vA, 1.); }`,
  });
}

// How far an outline is softened to either side while it's being worked out, in brush widths.
const SPREAD = "1.75";

/**
 * Finds every place where something stands in front of something else, for the outlines in ink. Each is a
 * step between two neighbouring pixels, and is shared between them. Nothing here is a plain yes or no: what
 * only just counts as an edge gets a line that only just shows, or lines would blink as we go by.
 * Out: edges across, edges up, and (times both of those) how wide the line is and how wet.
 */
export function edgeMaterial() {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tScene: { value: null }, tDepth: { value: null }, uPixel: { value: new THREE.Vector2() }, uScale: { value: 1 },
      uBack: U.uBack, uFog: U.uFog, uRain: U.uRain, uNight: U.uNight, uFlood: U.uFlood,
      uInv: { value: new THREE.Matrix4() }, // from the picture back out into the world
      uLean: { value: new THREE.Vector2() }, // which way the light comes across the picture
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tScene, tDepth; uniform vec2 uPixel, uLean; uniform float uScale, uBack, uFog, uRain, uNight; uniform mat4 uInv; varying vec2 vUv;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
      ${FLOOD}
      // one over the distance, which changes evenly across anything flat
      float nigh(vec2 uv){ return (1400.3 - (texture2D(tDepth, uv).r * 2. - 1.) * 1399.7) / 840.; }
      float near, own; vec2 at, to;
      // four pixels in a row, and the step between the middle two
      float edge(float a, float b, float c, float e, vec2 uv, vec2 o){
        float jump = abs(c - b), over = jump - max(abs(b - a), abs(e - c)), n = max(b, c), d = 1. / n;
        float gap = mix(.3, 2.8, smoothstep(9., 80., d)) * b * c;
        if(over < gap * .5) return 0.;
        float s = smoothstep(.5, 1.7, over / gap);
        // small folds in the ground are drawn faintly
        s *= mix(1., smoothstep(.7, 4.5, 1. / min(b, c) - d), smoothstep(8., 20., d - uBack));
        vec2 in_ = c > b ? o : -o, me = c > b ? uv + o : uv;
        // Leaves, wool and rope are never outlined: they say so in the picture's alpha. A blade narrower than a
        // pixel is blended with what's behind it, though, and could be taken for something that moves.
        float mine = texture2D(tScene, me + in_).a, says = min(texture2D(tScene, me).a, mine);
        s *= smoothstep(.02, .1, says);
        // so then, and far off, anything thinner than the brush goes without
        float slim = smoothstep(.35, .75, (n - nigh(me + in_ * 3.2 * uScale)) / jump);
        s *= 1. - slim * max(smoothstep(14., 42., d - uBack), smoothstep(.98, .9, says));
        to -= in_ / uPixel * s;
        if(n > near){ near = n; at = me; own = mine; }
        return s;
      }
      void main(){
        vec2 x = vec2(uPixel.x, 0.), y = vec2(0., uPixel.y);
        float c = nigh(vUv), l = nigh(vUv - x), r = nigh(vUv + x), d = nigh(vUv - y), u = nigh(vUv + y);
        gl_FragColor = vec4(0.);
        // most of the picture isn't near an edge at all
        if(max(max(abs(l - c), abs(r - c)), max(abs(u - c), abs(d - c))) < .12 * c * c) return;
        float ll = nigh(vUv - x * 2.), rr = nigh(vUv + x * 2.), dd = nigh(vUv - y * 2.), uu = nigh(vUv + y * 2.);
        near = 0.; own = 1.; at = vUv; to = vec2(0.);
        float h = edge(ll, l, c, r, vUv - x, x) + edge(l, c, r, rr, vUv, x);
        float v = edge(dd, d, c, u, vUv - y, y) + edge(d, c, u, uu, vUv, y);
        if(h + v < .004) return;
        float far = 1. / near - uBack;
        vec4 w = uInv * vec4(vec3(at, texture2D(tDepth, at).r) * 2. - 1., 1.); w /= w.w;
        // How wide the brush goes, and where it has run dry, belongs to the place on the thing itself. Far
        // things take a coarser pattern, but one fades into the other: stretched, it would slide along them.
        vec2 place = vec2(w.x + w.y * .6, w.z - w.y * .75);
        float coarse = smoothstep(18., 60., 1. / near);
        float wide = mix(noise(place * .62), noise(place * .17 + 5.), coarse);
        // what moves has brought its own
        float goes = smoothstep(.75, .55, own);
        wide = mix(wide, clamp((own - .1) / .4, 0., 1.), goes);
        wide = clamp(wide * 1.25 - .12 + .32 * dot(normalize(to + .0001), uLean), .06, 1.);
        float wet = mix(noise(place * 1.7 + 7.), noise(place * .5 + 11.), coarse);
        wet = mix(.35, 1., max(goes, smoothstep(.10, .48, wet + wide * .4)));
        // at night the drawing is done in moonlight, on the sides that face it
        wet *= mix(1., smoothstep(-.25, .65, dot(normalize(to + .0001), uLean)), uNight * (1. - goes));
        wide *= mix(1., .55, smoothstep(24., 110., far));
        // in fog the washes go first, and leave the drawing
        wet *= 1. - max(uFog * .72, uRain * .35) * smoothstep(20., 100., 1. / near);
        // far off, a thing's feet are bare paper (see recede), and a line there would have nothing to belong to
        wet *= (1. - exp(-max(w.y - 1.6, 0.) * .55) * smoothstep(38., 80., far)) * smoothstep(150., 95., far);
        if(uFlood.w > 0.) wet *= smoothstep(5., 0., within(w.xz)); // and paint covers it
        gl_FragColor = vec4(h, v, (h + v) * wide, (h + v) * wet) * .5;
      }`,
  });
}

/** Softens the edges from side to side. The paper does the other direction itself. */
export function softenMaterial() {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { tLine: { value: null }, uPixel: { value: new THREE.Vector2() }, uScale: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tLine; uniform vec2 uPixel; uniform float uScale; varying vec2 vUv;
      void main(){
        float wide = ${SPREAD} * uScale, all = 0.; vec4 s = vec4(0.);
        for(int i=-3;i<=3;i++){
          float o = float(i) * 2. - sign(float(i)) * .5, g = exp(-o * o / (2. * wide * wide)) * (i == 0 ? 1. : 2.);
          s += texture2D(tLine, vUv + vec2(o * uPixel.x, 0.)) * g; all += g;
        }
        gl_FragColor = s / all;
      }`,
  });
}

/** Final pass: a Kuwahara filter (pools colour into brush marks) plus paper tooth, and in ink, the line. */
export function paperMaterial() {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tScene: { value: null }, tDepth: { value: null }, uPixel: { value: new THREE.Vector2() }, uScale: { value: 1 }, uTooth: { value: 1 },
      uInk: U.uInk, uNight: U.uNight, uShade: U.uShade, uLight: U.uLight, uMost: U.uMost, tLine: { value: null },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tScene, tDepth, tLine; uniform vec2 uPixel; uniform float uScale, uTooth, uInk, uMost, uNight; uniform vec3 uShade, uLight; varying vec2 vUv;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
      vec3 best; float low, brush;
      void sector(vec2 uv, vec2 s){
        vec3 m = vec3(0.), q = vec3(0.);
        for(int i=0;i<3;i++) for(int j=0;j<3;j++){
          vec3 t = texture2D(tScene, uv + vec2(float(i), float(j)) * 1.5 * s * uPixel * uScale * brush).rgb;
          m += t; q += t*t;
        }
        m /= 9.; q = abs(q/9. - m*m); float v = q.r + q.g + q.b;
        if(v < low){ low = v; best = m; }
      }
      // The outlines have been found already (see edgeMaterial) and softened from side to side. Softening
      // them up and down as well makes of them a smooth hill along every edge, and how high up it we are
      // says how far off the edge is, to much less than a pixel.
      float stroke(vec2 uv){
        float wide = ${SPREAD} * uScale, all = 0.; vec4 s = vec4(0.);
        for(int i=-3;i<=3;i++){
          float o = float(i) * 2. - sign(float(i)) * .5, g = exp(-o * o / (2. * wide * wide)) * (i == 0 ? 1. : 2.);
          s += texture2D(tLine, uv + vec2(0., o * uPixel.y)) * g; all += g;
        }
        s /= all;
        float sum = s.x + s.y;
        if(sum < .002) return 0.;
        // edges that run across and edges that run up are counted apart, so a slanting one comes out no fainter
        float high = length(s.xy) * wide * 2.5066, off = wide * sqrt(max(0., -2. * log(min(high, 1.))));
        float half_ = s.z / sum * 2.5 * uScale;
        return smoothstep(half_ + .8, half_ - .8, off) * smoothstep(.1, .9, half_) * s.w / sum;
      }
      void main(){
        vec2 px = vUv / uPixel / uScale;
        // a smaller brush for things further off
        float z = texture2D(tDepth, vUv).r * 2. - 1.;
        float dist = 2. * .3 * 1400. / (1400.3 - z * 1399.7);
        brush = mix(1., .45, smoothstep(25., 130., dist));
        // the hand is never perfectly steady (but in ink that shows as lines that squirm when we move)
        vec2 uv = vUv + (vec2(noise(px*.07), noise(px*.07+90.)) - .5) * uPixel * uScale * 3.2 * brush * (1. - uMost);
        low = 1e5; best = vec3(0.);
        sector(uv, vec2(1.,1.)); sector(uv, vec2(-1.,1.)); sector(uv, vec2(1.,-1.)); sector(uv, vec2(-1.,-1.));
        vec3 k = mix(best, texture2D(tScene, uv).rgb, .12);
        if(uInk > 0.){
          // dark on light, and at night, light on dark
          vec3 line = mix(uShade * mix(.42, .3, uNight), uLight * vec3(.66, .72, .80), uNight * smoothstep(.34, .20, dot(k, vec3(.3, .55, .15))));
          k = mix(k, line, stroke(vUv) * uInk * mix(.9, .8, uNight));
        }
        px = vUv / uPixel / uTooth;
        float tooth = noise(px*.85)*.5 + noise(px*vec2(.22,.9))*.3 + hash(floor(px))*.2;
        k *= 1. + (tooth - .5) * mix(.11, .12, uMost);
        vec2 e = vUv - .5; k *= 1. - dot(e,e) * .22 * (1. - uMost);
        gl_FragColor = vec4(k, 1.);
      }`,
  });
}

export function haloTexture() {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const g = cv.getContext("2d");
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,.75)");
  r.addColorStop(0.25, "rgba(255,255,255,.28)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}
