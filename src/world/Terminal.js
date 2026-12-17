import * as THREE from "three";

// Distances in metres along the inbound lane, turning circle and return lane.
function road(d) {
  const arc = Math.PI * 4.5;
  if (d <= 146) return [176-d, -23.5, -Math.PI/2];
  if (d >= 146 + arc) return [30 + d-146-arc, -14.5, Math.PI/2];
  const a = (d-146)/4.5;
  return [30-4.5*Math.sin(a), -19-4.5*Math.cos(a), a-Math.PI/2];
}

// Group the repeated terminal architecture into one draw per section.
function buildSection(scene, fill) {
  const entries = [];
  fill((x,y,z,w,h,d,c) => entries.push({x,y,z,w,h,d,c}));
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(),
    new THREE.MeshStandardMaterial({roughness:.84}), entries.length);
  const pos = new THREE.Object3D();
  const color = new THREE.Color();
  entries.forEach(({x,y,z,w,h,d,c},i) => {
    pos.position.set(x,y,z);
    pos.scale.set(w,h,d);
    pos.updateMatrix();
    mesh.setMatrixAt(i,pos.matrix);
    mesh.setColorAt(i,color.set(c));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

const cream = 0xffecc0, tar = 0x475767, gold = 0xffb132, steel = 0x254456;
const colors = [0x317e87,0xe09136,0xb14b36,0xe7d2a4];

function east(scene, x, i) {
  return buildSection(scene, box => {
    box(x,.39,-6.75,23,2.4,10.5,0xb7ac91);
    box(x,1.62,-8.5,23,.09,4.3,tar);
    box(x,1.68,-2.05,23,.2,1.1,cream);
    box(x,1.8,-2.38,23,.08,.22,gold);
    for (let j=-10;j<=10;j+=4) {
      box(x+j,1.7,-8.5,2,.04,.15,cream);
      box(x+j,.65,-1.4,.85,1.87,.72,steel);
      box(x+j,1.88,-2,.45,.54,.45,steel);
    }
    // Rail-mounted gantry at the landside edge of the container yard.
    for (const dx of [-8,8]) {
      for (const z of [-17,-21]) {
        box(x+dx,5.26,z,.6,7.25,.68,0x287888);
        box(x+dx,2.1,z,.95,.83,1.44,steel);
      }
      box(x+dx,8.9,-19,1,1,5.1,cream);
    }
    box(x,9,-19,19,1.2,1.42,0x287888);
    box(x+4,8.4,-18.2,2.34,2.13,1.84,gold);
    box(x+4,8.5,-17.22,1.94,1.2,.16,steel);
    for (let j=-1;j<=1;j++) {
      for (let k=0;k<1+(i+j+1)%3;k++) {
        box(x+j*4.85,2.69+k*2.03,-19,4.66,2,2.27,colors[(j+k+i+1)%4]);
        for(let rib=-2;rib<=2;rib++)
          box(x+j*4.85+rib*.85,2.69+k*2.03,-17.85,.1,1.85,.06,tar);
      }
    }
  });
}

export function createTerminal(scene, highway) {
  const piers = [83,106,129,152,175].map((x,i)=>east(scene,x,i));
  const feeder = buildSection(scene,box => {
    box(63.7,.44,-9.82,15.6,2.31,4.65,0xb7ac91);
    box(63.7,1.62,-8.5,15.6,.09,4.3,tar);
  });
  buildSection(scene,box=>{
    box(112,.6,-19,158,1.98,14,0xb2a689);
    box(105,1.67,-23.5,164,.1,4.25,tar);
    box(105,1.67,-14.5,164,.1,4.25,tar);
    box(27,1.66,-19,9,.1,12.9,tar);
    for(let x=32;x<185;x+=5) {
      box(x,1.75,-25.36,3,.03,.12,cream);
      box(x,1.75,-12.6,3,.03,.12,cream);
    }
    for(const x of [41,68,97,121,149]) {
      box(x,5,-26,.23,7,.23,steel);
      box(x,8.6,-25,.26,.22,2.3,steel);
      box(x,8.45,-24,.56,.23,.78,cream);
    }
    // The customs canopy spans both lanes.
    for (const z of [-25.7,-19,-12.25]) {
      box(51,4.83,z,.7,6.4,.7,steel);
      box(51,2.63,z,1.03,1.87,1.03,gold);
    }
    box(51,8.11,-19,5.2,.6,14.6,0xc1523c);
    box(51,7.7,-19,5,.26,14.4,cream);
    box(51,3.15,-19,3.8,3,2.6,cream);
    box(51,3.78,-19,3.95,1.35,2.8,steel);
    for(const x of [30,37]) {
      box(x,5,-20.86,.54,6.9,.56,gold);
      box(x,8.45,-22,.74,.8,6.6,gold);
    }
    box(33.5,8.45,-23.5,8,.83,.96,gold);
    box(33.5,8.45,-19,8,.83,.96,gold);
  });
  const cargo = new THREE.InstancedMesh(new THREE.BoxGeometry(3.52,1.86,2.12),
    new THREE.MeshStandardMaterial({roughness:.76}),12);
  cargo.castShadow = cargo.receiveShadow = true;
  cargo.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  for(let i=0;i<12;i++) {
    cargo.setMatrixAt(i,matrix.makeTranslation(31.6+i%4*3.86,2.57+Math.floor(i/4)*1.9,-19));
    cargo.setColorAt(i,new THREE.Color(colors[(i+1)%4]));
  }
  scene.add(cargo);
  scene.add(highway);
  const tractor = highway.getObjectByName("Tractor");
  const trailer = highway.getObjectByName("Trailer");
  const box = highway.getObjectByName("Manifest");
  return state => {
    const level = state.upgrades.east;
    feeder.visible = level > 0;
    piers.forEach((p,i)=>p.visible = i < level);
    cargo.count = state.freight.stock;
    const truck = state.freight.truck;
    highway.visible = !!truck;
    if (!truck) return;
    const [x,z,yaw] = road(truck.distance);
    highway.position.set(x,1.73,z);
    tractor.rotation.y = yaw;
    const [rearX,rearZ] = road(truck.distance-5);
    trailer.rotation.y = Math.atan2(x-rearX,z-rearZ);
    box.visible = !truck.unloaded;
    const lift = 1 - Math.max(0,truck.wait)/4;
    box.position.set(4.5*THREE.MathUtils.smoothstep(lift,.3,.8),
      3.25*Math.sin(lift*Math.PI),0);
  };
}

