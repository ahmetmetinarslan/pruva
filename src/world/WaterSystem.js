import * as THREE from "three";

const MAX_WAKE_VESSELS = 24;

export class WaterSystem {
  constructor(scene, sunDirection) {
    this.scene = scene;
    this.wakeData = Array.from({ length: MAX_WAKE_VESSELS }, () => new THREE.Vector4(0, 0, 0, 0));

    this.headings = new Float32Array(MAX_WAKE_VESSELS);
    const geometry = new THREE.PlaneGeometry(560, 480, 270, 240);
    geometry.rotateX(-Math.PI / 2);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: sunDirection.clone().normalize() },
        uSunColor: { value: new THREE.Color("#FFE4B8") },
        uSkyZenith: { value: new THREE.Color("#5AA3D6") },
        uSkyHorizon: { value: new THREE.Color("#CBE6F5") },
        uDeepColor: { value: new THREE.Color("#062C51") },
        uMidColor: { value: new THREE.Color("#055376") },
        uShallowColor: { value: new THREE.Color("#0D9893") },
        uScatterColor: { value: new THREE.Color("#2EC5B6") },
        uFogColor: { value: new THREE.Color("#A3CBE0") },
        uFogDensity: { value: 0.0024 },
        uEast: { value: 0.0 },
        uBerth4Unlocked: { value: 0.0 },
        uBerth5Unlocked: { value: 0.0 },
        uHeadings: { value: this.headings },
        uVessels: { value: this.wakeData },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vWaveHeight;
        varying float vShelter;

        // Shelter attenuation inside harbor basin behind the breakwater
        float calcShelter(vec2 p) {
          float inBasinX = smoothstep(-40.0, -25.0, p.x) * (1.0 - smoothstep(32.0, 56.0, p.x));
          float inBasinZ = smoothstep(-10.0, 0.0, p.y) * (1.0 - smoothstep(14.0, 34.0, p.y));
          return clamp(inBasinX * inBasinZ, 0.0, 1.0);
        }

        // Single Gerstner-inspired wave evaluation returning (dy, dxSlope, dzSlope)
        vec3 evalWave(vec2 p, vec2 dir, float freq, float amp, float speed, float t) {
          float phase = dot(p, dir) * freq + t * speed;
          float s = sin(phase);
          float c = cos(phase);
          return vec3(amp * s, dir.x * freq * amp * c, dir.y * freq * amp * c);
        }

        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vec2 p = worldPos.xz;

          float shelter = calcShelter(p);
          float ampScale = mix(1.0, 0.28, shelter);

          vec3 w1 = evalWave(p, normalize(vec2(-0.55, -0.83)), 0.17, 0.24 * ampScale, 1.25, uTime);
          vec3 w2 = evalWave(p, normalize(vec2(0.45, -0.89)), 0.29, 0.13 * ampScale, 1.65, uTime);
          vec3 w3 = evalWave(p, normalize(vec2(-0.92, 0.39)), 0.48, 0.065 * ampScale, 2.20, uTime);
          vec3 w4 = evalWave(p, normalize(vec2(0.80, 0.60)), 0.85, 0.028 * ampScale, 2.85, uTime);

          float h = w1.x + w2.x + w3.x + w4.x;
          float sx = w1.y + w2.y + w3.y + w4.y;
          float sz = w1.z + w2.z + w3.z + w4.z;

          worldPos.y += h;
          vWorldPos = worldPos.xyz;
          vWorldNormal = normalize(vec3(-sx, 1.0, -sz));
          vWaveHeight = h;
          vShelter = shelter;

          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyZenith;
        uniform vec3 uSkyHorizon;
        uniform vec3 uDeepColor;
        uniform vec3 uMidColor;
        uniform vec3 uShallowColor;
        uniform vec3 uScatterColor;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uEast;
        uniform float uBerth4Unlocked;
        uniform float uBerth5Unlocked;
        uniform float uHeadings[${MAX_WAKE_VESSELS}];
        uniform vec4 uVessels[${MAX_WAKE_VESSELS}];

        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vWaveHeight;
        varying float vShelter;

        // Dave Hoskins hash without sine (artifact-free across GPUs)
        float hash12(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = hash12(i);
          float b = hash12(i + vec2(1.0, 0.0));
          float c = hash12(i + vec2(0.0, 1.0));
          float d = hash12(i + vec2(1.0, 1.0));
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        float fbm(vec2 p) {
          float s = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            s += a * vnoise(p);
            p = p * 2.03 + vec2(13.7, 7.1);
            a *= 0.5;
          }
          return s;
        }

        float sdBox(vec2 p, vec2 c, vec2 halfExt) {
          vec2 d = abs(p - c) - halfExt;
          return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
        }

        // Approximate signed distance to harbor quay walls, breakwater & piers
        float harborDistance(vec2 p) {
          float dMainQuay = sdBox(p, vec2(-1.5, -13.75), vec2(34.5, 12.25));
          float dBreakwater = sdBox(p - vec2(clamp(p.y, 0.0, 34.0)*.27, 0.), vec2(-45.5, 5.), vec2(4.3, 25.));
          float dTip = length(p - vec2(-33., 34.5)) - 4.2;
          float d = min(dMainQuay, min(dBreakwater, dTip));

          if (uBerth4Unlocked > 0.5) {
            float dB4 = sdBox(p, vec2(44.5, -13.75), vec2(11.5, 12.25));
            d = min(d, dB4);
          }
          if (uBerth5Unlocked > 0.5) {
            float dB5 = sdBox(p, vec2(65.5, 11.2), vec2(4.75, 12.75));
            d = min(d, min(dB5, sdBox(p, vec2(52., -5.), vec2(19.5, 2.9))));
          }
          float shore = -25.8 + smoothstep(55.,120.,abs(p.x-10.)) *
            (48. + 12.*cos(.08*p.x) + 7.*sin(.19*p.x));
          if (p.x > 10.) shore = -25.8 + 12.4*smoothstep(49.,74.,p.x);
          if (uEast > 0.) {
            float extent = 11.5*uEast;
            d = min(d, sdBox(p,vec2(71.5+extent,-6.75),vec2(extent,5.25)));
          }
          return min(d, p.y - shore - 1.5);
        }

        void main() {
          vec2 p = vWorldPos.xz;
          vec3 V = normalize(cameraPosition - vWorldPos);

          // Micro surface ripples in fragment shader for crisp semi-realistic highlights
          float r1 = fbm(p * vec2(.56, 1.34) + vec2(uTime * 0.32, -uTime * 0.21));
          float r2 = fbm(p * vec2(.9, 2.2) + vec2(-uTime * 0.26, uTime * 0.38));
          vec3 microN = normalize(vec3((r1 - 0.5) * 0.48, 1.0, (r2 - 0.5) * 0.61));
          vec3 N = normalize(mix(vWorldNormal, normalize(vWorldNormal + vec3(microN.x, 0.0, microN.z)), 0.65));

          // Depth color gradient from harbor walls outward
          float distWall = abs(harborDistance(p));
          float shallowMask = 1.0 - smoothstep(0.0, 18.0, distWall);
          float midMask = 1.0 - smoothstep(10.0, 52.0, distWall);

          vec3 waterCol = mix(uDeepColor, uMidColor, midMask);
          waterCol = mix(waterCol, uShallowColor, shallowMask * 0.82);

          // Subsurface wave-crest scatter when waves face away from sun
          float crestScatter = smoothstep(0.04, 0.28, vWaveHeight) * (0.4 + 0.6 * max(dot(-uSunDir, V), 0.0));
          waterCol = mix(waterCol, uScatterColor, crestScatter * 0.32);

          // Subtle turquoise caustics shimmer in shallow water
          float causticNoise = abs(fbm(p * 0.35 + vec2(uTime * 0.16, uTime * 0.12)) - 0.5);
          float caustics = (1.0 - smoothstep(0.0, 0.12, causticNoise)) * shallowMask * 0.16;
          waterCol += uScatterColor * caustics;

          // Sky reflection & Fresnel (water F0 = 0.02 -> ~pow5)
          vec3 R = reflect(-V, N);
          float skyT = clamp(R.y * 0.8 + 0.2, 0.0, 1.0);
          vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, pow(skyT, 0.65));
          float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 4.2);
          vec3 color = mix(waterCol, skyRefl, clamp(fresnel * 0.82, 0.0, 0.85));

          // Sun specular glints (sharp + broad halo)
          vec3 H = normalize(uSunDir + V);
          float ndh = max(dot(N, H), 0.0);
          float specTight = pow(ndh, 320.0) * 1.45;
          float specBroad = pow(ndh, 28.0) * 0.14;
          float sparkle = smoothstep(.72, .86, r2) * smoothstep(.48, .73, r1);
          color += uSunColor * (specTight + specBroad + sparkle * 1.45);
          color += skyRefl * smoothstep(.58, .82, r2) * .10;
          color *= .64 + .36 * smoothstep(0., 5., distWall);

          // Shoreline / pier wall foam
          float foamNoise = fbm(p * 0.72 + vec2(uTime * 0.25, -uTime * 0.18));
          float shoreWave = sin(distWall * 2.8 - uTime * 2.2) * 0.5 + 0.5;
          float shoreBand = (1.0 - smoothstep(0.0, .79, distWall)) * (0.16 + 0.72 * foamNoise);
          float shoreRipple = (1.0 - smoothstep(0.8, 3.2, distWall)) * smoothstep(0.62, 0.92, shoreWave * foamNoise * 1.55);

          // Offshore wave crest whitecaps
          float crestFoam = smoothstep(0.16, 0.32, vWaveHeight) * smoothstep(0.45, 0.75, foamNoise) * (1.0 - vShelter * 0.85);

          // Dynamic moving vessel wakes & bow foam
          float wakeFoam = 0.0;
          for (int i = 0; i < ${MAX_WAKE_VESSELS}; i++) {
            vec4 vData = uVessels[i];
            if (vData.w > 0.05) {
              vec2 dp = p - vData.xy;
              vec2 bow = vec2(sin(uHeadings[i]), cos(uHeadings[i]));
              float aft = -dot(dp, bow);
              float across = abs(dot(dp, vec2(bow.y, -bow.x)));
              float radius = vData.w;
              float hull = length(vec2(across * 2.45, aft)) / radius;
              color *= .55 + .45 * smoothstep(.76, 1.42, hull);
              float moving = smoothstep(.1, 8., vData.z);
              float wake = aft + radius * .84;
              float edge = abs(across - (.16 * radius + wake * .27 + .8 * (r1-.5)));
              float trail = smoothstep(0., radius, wake) * (1. - smoothstep(radius, radius * 4., wake));
              float churn = (1. - smoothstep(.2, 1.55, edge)) * trail;
              float wash = (1. - smoothstep(.0, radius * .45, across)) * smoothstep(.7, 1., aft/radius) * trail;
              wakeFoam += (churn + wash) * moving * smoothstep(.26,.72,foamNoise);
              wakeFoam += (1.-smoothstep(.02,.21,abs(hull-1.))) * (.12+.55*moving) * foamNoise;
            }
          }

          float totalFoam = clamp(shoreBand + shoreRipple * 0.65 + crestFoam * 0.55 + wakeFoam, 0.0, 1.0);
          vec3 foamColor = mix(vec3(0.82, 0.91, 0.94), vec3(0.95, 0.97, 0.98), foamNoise);
          color = mix(color, foamColor, totalFoam * 0.88);

          // Exponential distance fog matching scene.fog
          float camDist = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * camDist * camDist);
          color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.position.set(6, 0, 26);
    this.mesh.receiveShadow = false;
    this.scene.add(this.mesh);
  }

  setUnlocks(berth4Unlocked, berth5Unlocked, east) {
    this.material.uniforms.uEast.value = east;
    this.material.uniforms.uBerth4Unlocked.value = berth4Unlocked ? 1.0 : 0.0;
    this.material.uniforms.uBerth5Unlocked.value = berth5Unlocked ? 1.0 : 0.0;
  }

  update(elapsed, vessels) {
    this.material.uniforms.uTime.value = elapsed;
    const count = Math.min(vessels.length, MAX_WAKE_VESSELS);
    for (let i = 0; i < MAX_WAKE_VESSELS; i++) {
      if (i < count) {
        const v = vessels[i];
        this.headings[i] = v.heading;
        this.wakeData[i].set(v.x, v.z, v.speed, v.radius);
      } else {
        this.wakeData[i].set(0, 0, 0, 0);
      }
    }
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
