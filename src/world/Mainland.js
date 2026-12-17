import * as THREE from "three";

// The quay meets a continuous coast. Keep the working basin clear even at low zoom.
function shore(x) {
  if (x > 10) return -25.8 + 12.4 * THREE.MathUtils.smoothstep(x, 49, 74);
  const extent = Math.abs(x - 10);
  return -25.8 + THREE.MathUtils.smoothstep(extent, 55, 120) *
    (48 + 12 * Math.cos(x * .08) + 7 * Math.sin(x * .19));
}

function height(x, z) {
  const inland = shore(x) - z;
  const hills = 15 + 6 * Math.cos(x * .076 + z * .026) + 4 * Math.sin(x * .132 - z * .06);
  const plateau = x > 28 && z > -26 ? 1.43 : 2.7;
  return Math.min(plateau, .6 + inland * .39) + THREE.MathUtils.smoothstep(inland, 26, 82) * hills;
}

function roadZ(x) {
  return shore(x) - 23 + Math.sin(.054 * x) * 2.1;
}

export function buildMainland(scene) {
  let seed = 741;
  function random() {
    seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
    return seed / 4294967296;
  }
  const ground = new THREE.PlaneGeometry(520, 320, 260, 160);
  ground.rotateX(-Math.PI / 2);
  const vertices = ground.attributes.position;
  const colors = [];
  const tone = new THREE.Color();
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i);
    const z = vertices.getZ(i) - 108;
    const inland = shore(x) - z;
    const y = height(x, z);
    vertices.setXYZ(i, x, y, z);
    tone.set(inland < 5 ? "#e6ca91" : y > 15 ? "#668254" : "#a6ae61");
    tone.multiplyScalar(.89 + random() * .14 + .1 * Math.sin(x * .34 + z * .2));
    colors.push(tone.r, tone.g, tone.b);
  }
  ground.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  ground.computeVertexNormals();
  const coast = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .94 }));
  coast.receiveShadow = true;
  scene.add(coast);

  const pieces = { box: [], crown: [], cypress: [] };
  function add(shape, color, x, y, z, w, h, d, heading = 0, pitch = 0) {
    pieces[shape].push({ color, x, y, z, w, h, d, heading, pitch });
  }
  function tree(x, z, tall) {
    const y = height(x,z);
    const scale = .72 + random() * .75;
    add("box", "#694d37", x, y + 1, z, .45, 2.4, .45);
    if (tall) add("cypress", "#255b48", x, y + 3.2 * scale, z, 1.2 * scale, 6.4 * scale, 1.2 * scale);
    else add("crown", random() < .5 ? "#608741" : "#819a46", x, y + 2.4, z, 2.1 * scale, 1.8 * scale, 2.2 * scale);
  }
  for (let x = -178; x <= 178; x += 2) {
    const z = roadZ(x);
    const dz = roadZ(x + 2) - z;
    const rot = -Math.atan2(dz, 2);
    add("box", "#82796a", x+1, 2.76, z+dz/2, Math.hypot(2,dz)+.38, .12, 4.6, rot);
    if (x % 4 === 0) add("box", "#f2dfb5", x, 2.84, z, 1.6, .04, .14, rot);
    if (random() < .38) tree(x, z+3.7, true);
    if (x < -44) {
      const size = random()*3 + 1;
      add("crown", "#b4a27e", x, .45, shore(x), size, size * .74, size, x);
      tree(x, shore(x)-8, random() < .45);
    }
  }
  for (let i = 0; i < 630; i++) {
    const x = random()*330-165;
    const z = shore(x) - 32 - random()*100;
    tree(x,z,random()<.22);
  }
  for (let x = -133; x <= 140; x+=9) {
    const z = roadZ(x) - 7 - random()*3;
    if (random() < .28) continue;
    const y = height(x,z);
    const h = 3.2 + random()*3;
    add("box", "#ffe3ad", x, y + h/2 - .7, z, 6, h+1.4, 5);
    for (const side of [-1, 1]) {
      add("box", "#bf5735", x, y+h+.52, z+side*1.4, 6.7, .35, 3.2, 0, side*.4);
      add("box", "#276079", x+side*1.52, y+h-1.4, z+2.53, 1.24, 1.6, .16);
    }
  }
  // A coastal road from the warehouse yard past the west edge of town.
  for (let z = -47; z < -20; z+=2) {
    const y = Math.max(1.68,height(-35,z)+.16);
    add("box", "#82796a", -35, y, z, 4.4, .22, 2.1);
  }
  const shapes = {
    box: new THREE.BoxGeometry(),
    crown: new THREE.IcosahedronGeometry(1,0),
    cypress: new THREE.ConeGeometry(1,1,7),
  };
  const paint = new THREE.MeshStandardMaterial({ roughness: .88, flatShading: true });
  const transform = new THREE.Object3D();
  for (const [key, items] of Object.entries(pieces)) {
    const mesh = new THREE.InstancedMesh(shapes[key], paint, items.length);
    items.forEach((p,i) => {
      transform.position.set(p.x,p.y,p.z);
      transform.scale.set(p.w,p.h,p.d);
      transform.rotation.set(p.pitch,p.heading,0,"YXZ");
      transform.updateMatrix();
      mesh.setMatrixAt(i,transform.matrix);
      mesh.setColorAt(i,tone.set(p.color));
    });
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    scene.add(mesh);
  }
}
