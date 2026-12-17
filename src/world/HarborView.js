import { BUOYS } from "../game/MarineTraffic.js";
import { createTerminal } from "./Terminal.js";
import { buildMainland } from "./Mainland.js";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MapControls } from "three/addons/controls/MapControls.js";
import { setupLightingAndSky } from "./LightingSystem.js";
import { WaterSystem } from "./WaterSystem.js";

export function getUnits(state) {
  return [
    ...state.tugboats.map((unit) => [unit, "tug", "tugboat"]),
    ...state.sailors.map((unit) => [unit, "sailor", "sailor"]),
    ...state.cranes.map((unit) => [unit, "crane", "crane"]),
    ...state.excavators.map((unit) => [unit, "excavator", "excavator"]),
    ...state.trucks.map((unit) => [unit, "truck", "truck"]),
    ...(state.fuelBarge.unlocked ? [[state.fuelBarge, "fuelBarge", "fuel_barge"]] : []),
  ];
}

// Render portraits from the live fleet so paint and silhouettes match the pier.
function fleetPortraits(renderer, models) {
  const studio = new THREE.Scene();
  const light = new THREE.DirectionalLight(0xffefcc, 3.1);
  light.position.set(3, 6, 4);
  studio.add(light, new THREE.HemisphereLight(0xfff6de, 0xb4d8ff, 2.25));
  const lens = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 100);
  const size = renderer.getSize(new THREE.Vector2());
  renderer.setSize(112, 112, false);
  for (const key of ["tugboat", "sailor", "crane", "excavator", "truck", "fuel_barge"]) {
    const model = models.get(key).clone();
    studio.add(model);
    const bounds = new THREE.Box3().setFromObject(model);
    const center = bounds.getCenter(new THREE.Vector3());
    lens.position.copy(center).add(new THREE.Vector3(-22, 13, key === "sailor" ? 34 : 16));
    lens.lookAt(center);
    lens.zoom = 1.85 / Math.max(...bounds.getSize(new THREE.Vector3()).toArray());
    lens.updateProjectionMatrix();
    renderer.render(studio, lens);
    document.documentElement.style.setProperty("--" + key, "url(" + renderer.domElement.toDataURL() + ")");
    studio.remove(model);
  }
  renderer.setSize(size.x, size.y, false);
}

export async function createHarborView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 340);
  const controls = new MapControls(camera, canvas);
  controls.enableDamping = true;
  controls.enableRotate = false;
  controls.mouseButtons.LEFT = null;
  controls.mouseButtons.MIDDLE = THREE.MOUSE.PAN;
  controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
  controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
  controls.minDistance = 35;
  controls.maxDistance = 190;
  controls.maxTargetRadius = 199;
  controls.screenSpacePanning = false;

  function focusPort(area, level = 1) {
    if (area === "west") return resetCamera();
    const freight = area === "freight";
    controls.target.set(freight ? 38 : 75 + level * 12, 0, freight ? -17 : 13);
    const distance = freight ? 34 : 92;
    camera.position.copy(controls.target).add(new THREE.Vector3(8,distance,distance));
    controls.update();
  }

  function resetCamera() {
    const portrait = canvas.clientWidth / canvas.clientHeight < 1.25;
    controls.target.set(6, 0, 18);
    camera.position.set(16, portrait ? 116 : 92, portrait ? 123 : 108);
    controls.update();
  }

  function resize() {
    camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    camera.updateProjectionMatrix();
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  }

  window.addEventListener("resize", resize);
  resize();
  resetCamera();

  const lighting = setupLightingAndSky(renderer, scene);
  const water = new WaterSystem(scene, lighting.sunDirection);
  buildMainland(scene);
  const loader = new GLTFLoader();
  const keys = ["highway", "harbor_base", "buoy_green", "buoy_red", "tugboat", "sailor", "crane",
    "excavator", "truck", "fuel_barge", "ship_coaster", "ship_bulk", "ship_container", "ship_tanker", "ship_naval"];
  const models = new Map(await Promise.all(keys.map(async (key) => {
    const { scene: model } = await loader.loadAsync(window.PRUVA_MODELS?.[key] ?? (import.meta.env.BASE_URL + "assets/models/" + key + ".glb"));
    model.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
      }
    });
    return [key, model];
  })));

  fleetPortraits(renderer, models);
  const updateTerminal = createTerminal(scene, models.get("highway"));
  const harbor = models.get("harbor_base");
  scene.add(harbor);
  // Leave turning room for long hulls at the west berth.
  harbor.getObjectByName("Breakwater").position.x -= 5.5;
  const concrete = new THREE.MeshStandardMaterial({ color: 0xbcb5a6, roughness: .91 });
  function deck(x, z, width, depth) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(width, 1.6, depth), concrete);
    slab.position.set(x, .79, z);
    slab.receiveShadow = true;
    scene.add(slab);
    return slab;
  }
  deck(-39, -14, 7, 17);
  const access = deck(44, -5, 23, 5.8);
  const fuelDepot = harbor.getObjectByName("FuelStationActive");
  const fuelSite = harbor.getObjectByName("FuelStationLocked");
  const berthVisuals = [4, 5].map((index) => ({
    index: index - 1,
    open: harbor.getObjectByName("Berth" + index + "Active"),
    closed: harbor.getObjectByName("LockedBerth" + index),
  }));
  // Leave a full beam of manoeuvring space beside the fourth berth.
  for (const group of [berthVisuals[1].open, berthVisuals[1].closed]) group.position.x += 13;
  const buoys = BUOYS.map(([x, z, color]) => {
    const model = models.get("buoy_" + color).clone();
    model.position.set(x, 0, z);
    scene.add(model);
    return model;
  });

  const entities = new Map();
  const position = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(0.88, 1, 44),
    new THREE.MeshBasicMaterial({ color: 0x74f2e2, side: THREE.DoubleSide, depthWrite: false }),
  );
  marker.rotation.x = -Math.PI / 2;
  scene.add(marker);

  const ropePositions = new Float32Array(3 * 2 * 24);
  const ropes = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(ropePositions, 3)),
    new THREE.LineBasicMaterial({ color: 0xe3c293 }),
  );
  ropes.frustumCulled = false;
  scene.add(ropes);

  const cargo = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.95, 0.8, 0.95),
    new THREE.MeshStandardMaterial({ color: 0xc08948, roughness: 0.85 }),
    64,
  );
  cargo.frustumCulled = false;
  cargo.castShadow = true;
  cargo.receiveShadow = true;
  scene.add(cargo);
  const cargoMatrix = new THREE.Matrix4();

  // Plot only approved tracks. Use the planner's own clock and sample by
  // distance so that the dots remain evenly spaced through slow manoeuvres.
  const dots = new THREE.InstancedMesh(
    new THREE.CircleGeometry(.33, 10).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: .84, depthWrite: false }),
    200,
  );
  dots.frustumCulled = false;
  scene.add(dots);
  const matrix = new THREE.Matrix4();
  const inbound = new THREE.Color("#9cffe8");
  const outbound = new THREE.Color("#ffcd70");
  function showRoutes(state, traffic) {
    let count = 0;
    for (const tug of state.tugboats) {
      const route = traffic.routes.get(tug);
      if (!route || !tug.targetShipId) continue;
      const ship = state.ships.find(s => s.id === tug.targetShipId);
      const track = route.tracks.get(ship);
      if (!track) continue;
      const leaving = tug.state === "escorting" || tug.state === "to_exit";
      let last = ship;
      for (let t = route.time; t <= route.duration && count < dots.instanceMatrix.count; t += .12) {
        const pose = track(t);
        if (pose.z > 58) break;
        if (Math.hypot(pose.x-last.x,pose.z-last.z) < 1.75) continue;
        dots.setMatrixAt(count,matrix.makeTranslation(pose.x,.36,pose.z));
        dots.setColorAt(count++,leaving ? outbound : inbound);
        last = pose;
      }
    }
    dots.count = count;
    if (count) {
      dots.instanceMatrix.needsUpdate = true;
      dots.instanceColor.needsUpdate = true;
    }
  }

  function draw(state, time, traffic) {
    showRoutes(state, traffic);
    updateTerminal(state);
    access.visible = !state.berths[3].unlocked && (state.berths[4].unlocked || state.fuelBarge.unlocked);
    for (const berth of berthVisuals) {
      const open = state.berths[berth.index].unlocked || (berth.index === 4 && state.fuelBarge.unlocked);
      if (berth.open) berth.open.visible = open;
      if (berth.closed) berth.closed.visible = !open;
    }
    fuelDepot.visible = state.fuelBarge.unlocked;
    fuelSite.visible = !state.fuelBarge.unlocked;
    water.setUnlocks(state.berths[3].unlocked, state.berths[4].unlocked || state.fuelBarge.unlocked, state.upgrades.east);

    const live = new Set();
    const wakes = [];
    const units = [...getUnits(state), ...state.ships.map((ship) => [ship, "ship", ship.modelKey])];
    for (const [unit, kind, key] of units) {
      live.add(unit.id);
      let visual = entities.get(unit.id);
      if (!visual) {
        const model = models.get(key).clone();
        if (unit.scale) model.scale.setScalar(unit.scale);
        model.userData.target = { kind, id: unit.id };
        visual = {
          model,
          flag: kind === "ship" && attachFlag(model, unit),
          holds: model.children.flatMap((root) => root.children.filter((child) => /^Cargo_/.test(child.name))),
          load: model.getObjectByName("Truck_CargoLoad"),
          turret: model.getObjectByName("CraneTurret"),
          boom: model.getObjectByName("CraneBoom"),
          arm: model.getObjectByName("LoaderArm"),
        };
        entities.set(unit.id, visual);
        scene.add(model);
      }

      if (visual.flag) visual.flag.rotation.y = .4 + .24 * Math.sin(time * 4 + unit.x);
      const floating = unit.y === undefined;
      const ship = kind === "ship";
      const load = ship && unit.cargoTotal ? unit.cargoOnShip / unit.cargoTotal : 0;
      const phase = time * (ship ? 1.26 : 1.96) + unit.x * .12 + unit.z * .09;
      const swell = floating ? (ship ? .105 : .17) * (unit.berthId && !unit.speed ? .45 : 1) : 0;
      const heave = swell * (Math.sin(phase) + .38 * Math.sin(phase * 1.42));
      const pitch = swell * Math.cos(phase) * .14 - (unit.speed || 0) * .002;
      const roll = swell * Math.sin(phase * .76) * .19 - (unit.turnRate || 0) * .065;
      visual.model.position.set(unit.x, (unit.y ?? 0) + heave + (ship ? .26 - load * .32 : 0), unit.z);
      visual.model.rotation.set(pitch, unit.rotY, roll, "YXZ");
      visual.holds.forEach((hold, index) => {
        hold.visible = index < Math.ceil(load * visual.holds.length);
      });
      if (visual.load) visual.load.visible = unit.carrying > 0;
      if (visual.turret) visual.turret.rotation.y = unit.turretRotY;
      if (visual.boom) visual.boom.rotation.x = unit.boomPitch;
      if (visual.arm) visual.arm.rotation.x = unit.armPitch;
      if (floating) {
        wakes.push({ x: unit.x, z: unit.z, speed: unit.speed ?? 0, heading: unit.rotY, radius: unit.radius ?? 3.4 });
      }
    }
    for (const [id, visual] of entities) {
      if (live.has(id)) continue;
      scene.remove(visual.model);
      entities.delete(id);
    }

    for (const [index, buoy] of buoys.entries()) {
      buoy.position.y = Math.sin(time * 1.8 + index) * 0.18;
      buoy.rotation.z = Math.sin(time * 1.3 + index) * 0.075;
    }

    let ropeCount = 0;
    let cargoCount = 0;
    function addRope(x, y, z, endX, endY, endZ) {
      ropePositions.set([x, y, z, endX, endY, endZ], ropeCount * 6);
      ropeCount++;
    }
    for (const tug of state.tugboats) {
      if (tug.state !== "towing" && tug.state !== "escorting") continue;
      const ship = state.ships.find((vessel) => vessel.id === tug.targetShipId);
      if (!ship) continue;
      const dx = tug.x - ship.x;
      const dz = tug.z - ship.z;
      const length = Math.max(1, Math.hypot(dx, dz));
      const reach = Math.min(length * .45, ship.radius * .87);
      addRope(tug.x, 1.4, tug.z, ship.x + dx / length * reach, 1.8, ship.z + dz / length * reach);
    }
    for (const berth of state.berths) {
      const ship = state.ships.find((vessel) => vessel.id === berth.shipId);
      if (!ship) continue;
      if (["unloading", "loading", "waiting_exit", "awaiting_escort"].includes(ship.status)) {
        const dx = Math.sin(ship.rotY) * ship.radius * 0.66;
        const dz = Math.cos(ship.rotY) * ship.radius * 0.66;
        berth.bollards.forEach((bollard, i) => {
          const side = i === 0 ? -1 : 1;
          addRope(bollard.x, bollard.y, bollard.z, ship.x + side * dx, 1, ship.z + side * dz);
        });
      }
      for (let i = 0; i < berth.quayCargo && cargoCount < cargo.instanceMatrix.count; i++) {
        const fifth = berth.index === 5;
        cargoMatrix.makeTranslation(
          fifth ? 62.8 + Math.floor(i / 3) : berth.shipPos.x - 4.8 + (i % 3) * 1.12,
          2.02,
          fifth ? 16.5 + (i % 3) * 1.12 : -4.5 - Math.floor(i / 3) * 1.12,
        );
        cargo.setMatrixAt(cargoCount++, cargoMatrix);
      }
    }
    cargo.count = cargoCount;
    cargo.instanceMatrix.needsUpdate = true;
    ropes.geometry.setDrawRange(0, ropeCount * 2);
    ropes.geometry.attributes.position.needsUpdate = true;

    const selected = entities.get(state.selection?.id)?.model;
    const selectedBerth = state.berths.find((berth) => berth.id === state.selection?.id);
    marker.visible = Boolean(selected || selectedBerth);
    if (selected) {
      const radius = (state.ships.find((ship) => ship.id === state.selection.id)?.radius ?? 3) + 0.6;
      marker.scale.setScalar(radius);
      marker.position.copy(selected.position);
      marker.position.y = state.selection.kind === "ship" || state.selection.kind === "tug" ||
        state.selection.kind === "fuelBarge" ? 0.45 : 1.76;
    } else if (selectedBerth) {
      marker.scale.setScalar(2.7);
      marker.position.set(selectedBerth.craneHomePos.x, 1.76, selectedBerth.craneHomePos.z);
    }

    lighting.beaconLight.intensity = 21 + 11 * Math.sin(time * 1.4);
    water.update(time, wakes);
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
  }

  function pick(event) {
    raycaster.setFromCamera({
      x: event.clientX / canvas.clientWidth * 2 - 1,
      y: 1 - event.clientY / canvas.clientHeight * 2,
    }, camera);
    const meshes = [...entities.values()].map(({ model }) => model);
    const hit = raycaster.intersectObjects(meshes, true)[0];
    let node = hit?.object;
    while (node && !node.userData.target) node = node.parent;
    return node?.userData.target;
  }

  function project(x, y, z) {
    position.set(x, y, z).project(camera);
    return {
      x: (position.x + 1) * canvas.clientWidth / 2,
      y: (1 - position.y) * canvas.clientHeight / 2,
      visible: Math.abs(position.x) < 1 && Math.abs(position.y) < 1 && Math.abs(position.z) <= 1,
    };
  }

  function updateCamera(dt, keysDown) {
    const strafe = Number(keysDown.has("KeyD") || keysDown.has("ArrowRight")) -
      Number(keysDown.has("KeyA") || keysDown.has("ArrowLeft"));
    const forward = Number(keysDown.has("KeyW") || keysDown.has("ArrowUp")) -
      Number(keysDown.has("KeyS") || keysDown.has("ArrowDown"));
    const turn = Number(keysDown.has("KeyQ")) - Number(keysDown.has("KeyE"));
    const offset = camera.position.clone().sub(controls.target);
    if (turn) camera.position.copy(offset.applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn * dt)).add(controls.target);
    if (forward || strafe) {
      const motion = new THREE.Vector3(-offset.x, 0, -offset.z).normalize();
      const side = new THREE.Vector3(-motion.z, 0, motion.x);
      motion.multiplyScalar(forward).addScaledVector(side, strafe).normalize().multiplyScalar(dt * 37);
      camera.position.add(motion);
      controls.target.add(motion);
    }
    controls.update();
  }

  return { draw, pick, project, resetCamera, focusPort, updateCamera };
}

const flags = new Map();
const cloth = new THREE.PlaneGeometry(2.1, 1.4, 10, 1).translate(1.05, 0, 0);
const vertices = cloth.attributes.position;
for (let i = 0; i < vertices.count; i++) {
  vertices.setZ(i, .14 * Math.sin(vertices.getX(i) * 4));
}
const pole = new THREE.CylinderGeometry(.045, .065, 4.1, 8);
const polePaint = new THREE.MeshStandardMaterial({ color: 0xffe8b2 });
function attachFlag(model, unit) {
  if (!flags.has(unit.flag)) {
    const canvas = document.createElement("canvas");
    canvas.width = 192;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#e01938";
    ctx.fillRect(0,0,192,128);
    if (unit.flag === "TR") {
      for (const [x,r,color] of [[66,34,"white"],[75,27,"#e01938"]]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x,64,r,0,2*Math.PI);
        ctx.fill();
      }
      ctx.fillStyle = "white";
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i%2 ? 7 : 17;
        ctx.lineTo(110 - r*Math.cos(i*Math.PI/5),64 + r*Math.sin(i*Math.PI/5));
      }
      ctx.fill();
    } else {
      ctx.fillStyle = unit.flag === "IT" ? "#008f55" : "#153f8b";
      ctx.fillRect(0,0,64,128);
      ctx.fillStyle = "white";
      ctx.fillRect(64,0,64,128);
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    flags.set(unit.flag, new THREE.MeshBasicMaterial({map, side: THREE.DoubleSide}));
  }
  const mast = new THREE.Mesh(pole, polePaint);
  mast.position.set(0, 3.1, -unit.radius * .81 / unit.scale);
  const flag = new THREE.Mesh(cloth, flags.get(unit.flag));
  flag.position.y = 1.32;
  mast.add(flag);
  model.add(mast);
  return flag;
}
