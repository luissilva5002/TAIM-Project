// Trees (instanced for speed), bushes, clouds, distant mountains, stars.
import { CONFIG } from '../config.js';
import { engine } from '../core/state.js';
import { rng, range } from './random.js';
import { collide, animate, dayNight } from './registry.js';

const oaks = [];
const pines = [];
const bushes = [];

export const addOak = (x, y, z, s = range(0.8, 1.25)) => oaks.push({ x, y, z, s });
export const addPine = (x, y, z, s = range(0.8, 1.4)) => pines.push({ x, y, z, s });
export const addBush = (x, y, z, s = range(0.6, 1.1)) => bushes.push({ x, y, z, s });

const dummy = new THREE.Object3D();
const color = new THREE.Color();

function instanced(geo, mat, count) {
  const m = new THREE.InstancedMesh(geo, mat, count);
  m.castShadow = true;
  m.receiveShadow = true;
  engine.scene.add(m);
  return m;
}

function setInstance(mesh, i, x, y, z, sx, sy, sz, rotY = 0) {
  dummy.position.set(x, y, z);
  dummy.rotation.set(0, rotY, 0);
  dummy.scale.set(sx, sy, sz);
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
}

// Call once, after every block has added its trees
export function buildVegetation() {
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.26, 1, 6);
  trunkGeo.translate(0, 0.5, 0);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5a4030 });

  // Broad-leaf trees: trunk + two leafy blobs
  const blobGeo = new THREE.IcosahedronGeometry(1, 1);
  const leafMat = new THREE.MeshPhongMaterial({ color: 0xffffff, flatShading: true, shininess: 0 });
  const oakTrunks = instanced(trunkGeo, trunkMat, oaks.length);
  const oakLeaves = instanced(blobGeo, leafMat, oaks.length * 2);
  oaks.forEach((t, i) => {
    const r = rng() * Math.PI;
    setInstance(oakTrunks, i, t.x, t.y, t.z, t.s, 3.2 * t.s, t.s);
    setInstance(oakLeaves, i * 2, t.x, t.y + 4.2 * t.s, t.z, 2.4 * t.s, 2.1 * t.s, 2.4 * t.s, r);
    setInstance(oakLeaves, i * 2 + 1, t.x + 0.7 * t.s, t.y + 5.4 * t.s, t.z - 0.4 * t.s, 1.7 * t.s, 1.5 * t.s, 1.7 * t.s, r);
    const g = range(0.75, 1.05);
    color.setRGB(0.28 * g + range(0, 0.06), 0.5 * g, 0.2 * g);
    oakLeaves.setColorAt(i * 2, color);
    oakLeaves.setColorAt(i * 2 + 1, color);
  });

  // Conifers: trunk + two cones
  const coneGeo = new THREE.ConeGeometry(1, 1, 7);
  coneGeo.translate(0, 0.5, 0);
  const pineMat = new THREE.MeshPhongMaterial({ color: 0xffffff, flatShading: true, shininess: 0 });
  const pineTrunks = instanced(trunkGeo, trunkMat, pines.length);
  const pineLow = instanced(coneGeo, pineMat, pines.length);
  const pineHigh = instanced(coneGeo, pineMat, pines.length);
  pines.forEach((t, i) => {
    const r = rng() * Math.PI;
    setInstance(pineTrunks, i, t.x, t.y, t.z, t.s, 2 * t.s, t.s);
    setInstance(pineLow, i, t.x, t.y + 1.4 * t.s, t.z, 2.3 * t.s, 4.6 * t.s, 2.3 * t.s, r);
    setInstance(pineHigh, i, t.x, t.y + 4.0 * t.s, t.z, 1.6 * t.s, 4.0 * t.s, 1.6 * t.s, r);
    const g = range(0.75, 1.1);
    color.setRGB(0.13 * g, 0.33 * g, 0.2 * g);
    pineLow.setColorAt(i, color);
    pineHigh.setColorAt(i, color);
  });

  // Bushes / hedges
  const bushMesh = instanced(blobGeo, leafMat, bushes.length);
  bushes.forEach((b, i) => {
    setInstance(bushMesh, i, b.x, b.y + 0.45 * b.s, b.z, 1.1 * b.s, 0.8 * b.s, 1.1 * b.s, rng() * 3);
    color.setRGB(0.24 + range(0, 0.05), range(0.42, 0.52), 0.18);
    bushMesh.setColorAt(i, color);
  });

  [oakTrunks, oakLeaves, pineTrunks, pineLow, pineHigh, bushMesh].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });

  // Trees block the teleport arc and can't be landed on
  [oakTrunks, oakLeaves, pineLow, pineHigh].forEach((m) => collide(m, 'Tree', true));
}

// ---------- sky dressing ----------

export function createClouds() {
  const mat = new THREE.MeshPhongMaterial({ color: 0xffffff, emissive: 0x8899aa, flatShading: true, shininess: 0 });
  dayNight(mat, 'opacity', 1, 0.35);
  mat.transparent = true;
  const geo = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 22; i++) {
    const cloud = new THREE.Group();
    const puffs = 5 + Math.floor(rng() * 5);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(geo, mat);
      const s = range(5, 11);
      m.position.set(range(-14, 14), range(-2, 3), range(-6, 6));
      m.scale.set(s * 1.4, s * 0.7, s);
      cloud.add(m);
    }
    cloud.position.set(range(-450, 450), range(95, 150), range(-450, 450));
    const speed = range(1.5, 3.5);
    engine.scene.add(cloud);
    animate((dt) => {
      cloud.position.x += speed * dt;
      if (cloud.position.x > 500) cloud.position.x = -500;
    });
  }
}

export function createMountains() {
  const mat = new THREE.MeshPhongMaterial({ color: 0x6d7f74, flatShading: true, shininess: 0 });
  const snow = new THREE.MeshPhongMaterial({ color: 0xe8eef2, flatShading: true, shininess: 0 });
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + range(-0.05, 0.05);
    const dist = range(470, 560);
    const h = range(70, 170), r = range(70, 130);
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6 + Math.floor(rng() * 3)), mat);
    m.position.set(Math.cos(a) * dist, h / 2 - 2, Math.sin(a) * dist);
    m.rotation.y = rng() * Math.PI;
    engine.scene.add(m);
    if (h > 130) {
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.235, h * 0.22, m.geometry.parameters.radialSegments), snow);
      cap.position.set(m.position.x, h - h * 0.11 - 2 + 0.3, m.position.z);
      cap.rotation.y = m.rotation.y;
      engine.scene.add(cap);
    }
  }
}

export function createStars() {
  const count = CONFIG.starCount;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    // random points on the upper half of a big sphere
    const u = rng() * Math.PI * 2, v = Math.acos(range(0.05, 1));
    const r = 1000;
    positions[i * 3] = r * Math.sin(v) * Math.cos(u);
    positions[i * 3 + 1] = r * Math.cos(v);
    positions[i * 3 + 2] = r * Math.sin(v) * Math.sin(u);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, fog: false });
  dayNight(mat, 'opacity', 0, 0.9);
  engine.starParticles = new THREE.Points(geo, mat);
  engine.scene.add(engine.starParticles);
}
