import * as THREE from 'three';

const bodyGeometryCache = new Map();
const eyeGeometry = new THREE.SphereGeometry(.072, 10, 8);
const finGeometry = new THREE.BufferGeometry();
finGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
  0, 0, 0, -.54, .38, .08, -.5, -.38, .08
], 3));
finGeometry.computeVertexNormals();

function bodyGeometry(predator) {
  const key = predator ? 'predator' : 'reef';
  if (bodyGeometryCache.has(key)) return bodyGeometryCache.get(key);
  const rings = 20, sides = 14, vertices = [], indices = [];
  const length = predator ? 1.65 : 1.1;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const z = (t * 2 - 1) * length;
    // Pointed snout at -Z, broad shoulder, tapered caudal peduncle at +Z.
    const profile = Math.max(.075, Math.pow(Math.sin(Math.PI * (.06 + .9 * t)), .8));
    const shoulder = 1 - .25 * t;
    for (let j = 0; j <= sides; j++) {
      const a = j / sides * Math.PI * 2;
      vertices.push(Math.cos(a) * profile * .43 * shoulder,
        Math.sin(a) * profile * (predator ? .34 : .47), z);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
    const a = i * (sides + 1) + j, b = a + sides + 1;
    indices.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  bodyGeometryCache.set(key, geometry);
  return geometry;
}

function fin(material, scale, position, rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(finGeometry, material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.rotation.set(...rotation);
  return mesh;
}

export function createFish(color = 0x70cdd7, size = 1, predator = false) {
  const root = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({
    color, roughness: .48, metalness: .06, side: THREE.DoubleSide
  });
  const finSkin = new THREE.MeshStandardMaterial({
    color, roughness: .62, metalness: .02, side: THREE.DoubleSide
  });
  const eyeMaterial = new THREE.MeshStandardMaterial({ color: 0x07121a, roughness: .12 });
  const body = new THREE.Mesh(bodyGeometry(predator), skin);
  root.add(body);

  const caudal = new THREE.Group();
  caudal.position.z = predator ? 1.52 : 1.01;
  // Two lobes are anchored at the caudal peduncle.
  caudal.add(fin(finSkin, [.85, .95, 1], [0, 0, 0], [0, Math.PI / 2, 0]));
  // One triangular fin spans both upper and lower lobes.
  root.add(caudal);

  const dorsal = fin(finSkin, [.75, .85, 1], [0, .3, -.12], [0, -Math.PI / 2, Math.PI / 2]);
  root.add(dorsal);
  const pectorals = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * .31, -.06, -.28);
    pivot.add(fin(finSkin, [.5, .52, 1], [0, 0, 0], [side * .35, 0, side * .25]));
    root.add(pivot);
    pectorals.push(pivot);
    const eye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    eye.position.set(side * .29, .13, predator ? -1.14 : -.72);
    root.add(eye);
  }
  root.scale.setScalar(size);
  root.userData.tail = caudal;
  root.userData.pectorals = pectorals;
  root.userData.swimPhase = 0;
  return root;
}

export function animateFish(mesh, elapsed, speed = 1, phase = 0) {
  const frequency = 5 + Math.min(speed, 9) * 1.2;
  const wave = elapsed * frequency + phase;
  mesh.userData.tail.rotation.y = Math.sin(wave) * (.2 + Math.min(speed, 8) * .025);
  mesh.userData.pectorals[0].rotation.y = Math.sin(wave * .55) * .22;
  mesh.userData.pectorals[1].rotation.y = -Math.sin(wave * .55) * .22;
  mesh.rotation.z = Math.sin(wave * .5) * .025;
}
