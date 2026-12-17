import * as THREE from "three";

/**
 * Semi-realistic sunlit Mediterranean coastal lighting setup with procedural sky dome
 * and PMREM environment reflections so Stylized PBR materials pop cleanly.
 */
export function setupLightingAndSky(renderer, scene) {
  scene.background = new THREE.Color("#A3CBE0");
  scene.fog = new THREE.FogExp2("#A3CBE0", 0.0042);

  // Sun direction: golden late-afternoon southwest sun casting readable harbor shadows
  const sunDirection = new THREE.Vector3(0.62, 0.58, 0.52).normalize();

  // Procedural sky dome for horizon gradient + soft atmospheric bloom
  const skyGeo = new THREE.SphereGeometry(240, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: sunDirection },
      uZenith: { value: new THREE.Color("#4C93CC") },
      uHorizon: { value: new THREE.Color("#C7E3F2") },
      uSunGlow: { value: new THREE.Color("#FFE4B8") },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uSunGlow;
      varying vec3 vWorldDir;
      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uZenith, pow(h, 0.58));
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunGlow * pow(sunAmt, 14.0) * 0.35;
        col += vec3(1.0, 0.96, 0.85) * smoothstep(0.997, 0.9996, sunAmt) * 1.4;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // Build PMREM IBL environment from the sky dome so metals & PBR surfaces get crisp natural bounce
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(skyGeo.clone(), skyMat.clone());
  envScene.add(envSky);
  const envSeaFloor = new THREE.Mesh(
    new THREE.SphereGeometry(220, 16, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: "#154B66", side: THREE.BackSide })
  );
  envScene.add(envSeaFloor);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.72;
  envSky.geometry.dispose();
  envSky.material.dispose();
  envSeaFloor.geometry.dispose();
  envSeaFloor.material.dispose();
  pmrem.dispose();

  // Warm key sunlight with tight PCF shadow frustum covering the entire active harbor
  const sunLight = new THREE.DirectionalLight("#FFE7C2", 2.75);
  sunLight.position.copy(sunDirection).multiplyScalar(95);
  sunLight.position.x += 40;
  sunLight.target.position.set(40, 0, 2);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -113;
  sunLight.shadow.camera.right = 113;
  sunLight.shadow.camera.top = 90;
  sunLight.shadow.camera.bottom = -90;
  sunLight.shadow.camera.near = 15;
  sunLight.shadow.camera.far = 210;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.028;
  sunLight.shadow.intensity = 0.78;
  scene.add(sunLight.target);
  scene.add(sunLight);

  // Cool azure sky / deep sea bounce fill light
  const hemiLight = new THREE.HemisphereLight("#7EC2EB", "#26475C", 0.92);
  scene.add(hemiLight);

  // Subtle lighthouse beacon rotating spot / glow pulse
  const beaconLight = new THREE.PointLight("#FFD27D", 32, 30, 2);
  beaconLight.position.set(-33, 13.0, 34.5);
  scene.add(beaconLight);

  return { sunDirection, sunLight, hemiLight, beaconLight, skyDome, envRT };
}
