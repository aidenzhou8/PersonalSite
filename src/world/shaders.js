import * as THREE from "three";

/**
 * Custom GLSL Sky Dome Shader:
 * Atmospheric vertical gradient + procedural starfield + animated aurora ribbons +
 * celestial sun/moon disc with blazing Total Eclipse corona mode.
 */
export function createSkyMaterial(reality) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color(reality.skyTop) },
      uMidColor: { value: new THREE.Color(reality.skyMid) },
      uHorizonColor: { value: new THREE.Color(reality.skyHorizon) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.52, -0.72).normalize() },
      uSunColor: { value: new THREE.Color(reality.sunColor) },
      uAccentColor: { value: new THREE.Color(reality.accent) },
      uEclipse: { value: reality.eclipse ? 1.0 : 0.0 },
      uStarStrength: { value: reality.isLight ? 0.0 : 1.0 },
      uWarp: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uAccentColor;
      uniform float uEclipse;
      uniform float uStarStrength;
      uniform float uWarp;
      varying vec3 vWorldDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);

        // Smooth 3-stop sky gradient
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.34, h));
        col = mix(col, uTopColor, smoothstep(0.28, 0.92, h));

        // Subtle atmospheric horizon glow
        float horizBand = exp(-abs(d.y) * 9.0);
        col += uAccentColor * horizBand * 0.12;

        // Procedural twinkling starfield (visible in dark/eclipse/elsewhere realities)
        if (uStarStrength > 0.01 && d.y > 0.02) {
          vec3 grid = floor(d * 210.0);
          float rnd = hash31(grid);
          if (rnd > 0.992) {
            vec3 cellCenter = normalize(grid + 0.5);
            float dist = length(d - cellCenter) * 210.0;
            float twinkle = 0.55 + 0.45 * sin(uTime * (1.8 + fract(rnd * 91.7) * 3.0) + rnd * 120.0);
            float star = smoothstep(0.32, 0.0, dist) * twinkle * smoothstep(0.02, 0.25, d.y);
            col += vec3(0.95, 0.97, 1.0) * star * uStarStrength * 1.15;
          }
        }

        // Ethereal Aurora Ribbons in the upper sky
        if (uStarStrength > 0.01 && d.y > 0.08) {
          float az = atan(d.z, d.x);
          float wave1 = sin(az * 3.0 + uTime * 0.14 + sin(d.y * 8.0 - uTime * 0.12));
          float wave2 = cos(az * 5.0 - uTime * 0.09 + d.y * 6.0);
          float ribbon = exp(-pow((d.y - 0.36 - wave1 * 0.09) * 9.5, 2.0));
          float shimmer = 0.5 + 0.5 * wave2;
          col += uAccentColor * ribbon * shimmer * uStarStrength * 0.22;
        }

        // Hyperdrive star streaks when warp active
        if (uWarp > 0.01) {
          float az = atan(d.z, d.x);
          float streak = pow(0.5 + 0.5 * sin(az * 48.0 + uTime * 14.0), 10.0);
          col += uAccentColor * streak * uWarp * 0.65;
        }

        // Celestial Sun / Moon / Total Eclipse Corona
        float sunDot = dot(d, normalize(uSunDir));
        float sunAngle = acos(clamp(sunDot, -1.0, 1.0));
        if (uEclipse > 0.5) {
          // Pitch-black occulting moon disc + blazing golden solar corona!
          float corona = exp(-abs(sunAngle - 0.062) * 34.0) * 1.85;
          float flare = exp(-sunAngle * 7.5) * 0.55;
          float rays = 0.75 + 0.25 * sin(atan(d.y - uSunDir.y, d.x - uSunDir.x) * 10.0 + uTime * 0.4);
          col += uSunColor * (corona * rays + flare);
          float moonMask = smoothstep(0.060, 0.054, sunAngle);
          col = mix(col, vec3(0.01, 0.01, 0.02), moonMask);
        } else {
          float disc = smoothstep(0.048, 0.036, sunAngle);
          float halo = exp(-sunAngle * 8.0) * 0.42;
          col += uSunColor * (disc * 1.3 + halo);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Custom GLSL Infinite Aperiodic Ocean Shader:
 * Layered Gerstner-like wave normals, Fresnel reflection, geometric hex/hat caustic shimmer,
 * shoreline glow rings around all 5 sea-level islands, and distance fog blending.
 */
export function createOceanMaterial(reality, islandCenters) {
  const islandUniforms = [];
  for (let i = 0; i < 5; i++) {
    const c = islandCenters[i] || [0, 0, 0, 18];
    islandUniforms.push(new THREE.Vector4(c[0], c[1], c[2], c[3]));
  }

  return new THREE.ShaderMaterial({
    transparent: false,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(reality.oceanDeep) },
      uShallowColor: { value: new THREE.Color(reality.oceanShallow) },
      uGlowColor: { value: new THREE.Color(reality.oceanGlow) },
      uFogColor: { value: new THREE.Color(reality.fogColor) },
      uFogDensity: { value: reality.fogDensity },
      uSunDir: { value: new THREE.Vector3(0.45, 0.52, -0.72).normalize() },
      uSunColor: { value: new THREE.Color(reality.sunColor) },
      uIslands: { value: islandUniforms },
      uBlueprint: { value: reality.wireframe ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w1 = sin(wp.x * 0.065 + uTime * 0.85) * cos(wp.z * 0.055 + uTime * 0.72);
        float w2 = sin((wp.x * 0.11 - wp.z * 0.09) + uTime * 1.25) * 0.45;
        float h = (w1 + w2) * 0.42;
        wp.y += h;
        vWorldPos = wp.xyz;
        vWave = h;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uGlowColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec4 uIslands[5];
      uniform float uBlueprint;
      varying vec3 vWorldPos;
      varying float vWave;

      // Subtle triangular/hexagonal geometric lattice caustic echo of the Einstein grid
      float hexGrid(vec2 p) {
        vec2 r = vec2(1.0, 1.7320508);
        vec2 h = r * 0.5;
        vec2 a = mod(p, r) - h;
        vec2 b = mod(p - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        float edge = max(abs(gv.x), dot(abs(gv), normalize(r)));
        return smoothstep(0.455, 0.498, edge);
      }

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float distCam = length(cameraPosition - vWorldPos);

        // Analytical perturbed normal for glossy reflections
        float nx = cos(vWorldPos.x * 0.065 + uTime * 0.85) * 0.09 + cos(vWorldPos.x * 0.14 - uTime * 1.1) * 0.05;
        float nz = sin(vWorldPos.z * 0.055 + uTime * 0.72) * 0.09 + sin(vWorldPos.z * 0.13 + uTime * 1.0) * 0.05;
        vec3 N = normalize(vec3(-nx, 1.0, -nz));

        float fresnel = pow(1.0 - max(dot(N, viewDir), 0.0), 3.4);
        vec3 col = mix(uDeepColor, uShallowColor, clamp(fresnel * 0.85 + vWave * 0.25 + 0.18, 0.0, 1.0));

        // Specular sun/moon glitter path across water
        vec3 H = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(N, H), 0.0), 96.0);
        col += uSunColor * spec * 0.9;

        // Subtle animated aperiodic/hexagonal caustic grid shimmering near the surface
        float gridFade = exp(-distCam * 0.0085);
        float g1 = hexGrid(vWorldPos.xz * 0.14 + vec2(uTime * 0.03, -uTime * 0.02));
        col += uGlowColor * g1 * gridFade * (uBlueprint > 0.5 ? 0.36 : 0.095);

        // Shoreline glowing ripple rings around each sea-level island
        float shoreGlow = 0.0;
        for (int i = 0; i < 5; i++) {
          vec4 isl = uIslands[i];
          float d = length(vWorldPos.xz - isl.xz) - isl.w;
          if (d > -2.0 && d < 18.0) {
            float ring = sin(d * 1.35 - uTime * 2.2) * 0.5 + 0.5;
            float env = exp(-max(0.0, d) * 0.24) * smoothstep(-2.0, 0.5, d);
            shoreGlow += env * (0.35 + 0.65 * pow(ring, 3.0));
          }
        }
        col += uGlowColor * clamp(shoreGlow, 0.0, 1.0) * 0.42;

        // Exponential squared fog into the horizon sky
        float fogFactor = 1.0 - exp(-pow(distCam * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Swirling Event-Horizon Black Hole / Portal Shader for the Secret /elsewhere Gate!
 */
export function createPortalMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(0x38bdf8) },
      uColorB: { value: new THREE.Color(0xf472b6) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;

      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;
        float angle = atan(vUv.y, vUv.x);
        float spiral = sin(angle * 5.0 - uTime * 3.8 + 8.0 / (r + 0.22));
        float ring = exp(-pow((r - 0.56) * 5.5, 2.0));
        float innerVoid = smoothstep(0.28, 0.42, r);
        float outerFade = smoothstep(1.0, 0.55, r);
        vec3 col = mix(uColorA, uColorB, 0.5 + 0.5 * spiral);
        float alpha = (ring * 1.1 + (0.35 + 0.35 * spiral) * innerVoid) * outerFade;
        gl_FragColor = vec4(col * (1.1 + ring * 0.9), clamp(alpha, 0.0, 0.95));
      }
    `,
  });
}
