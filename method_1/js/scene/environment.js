// Builds the whole town: roads, blocks (downtown, park, houses, car park, football pitch),
// forest, sky dressing and traffic.
import { CONFIG } from '../config.js';
import { engine } from '../core/state.js';
import { range, irange, pick, chance, rng } from './random.js';
import { createRoads, createBlockSlabs, innerSurface } from './roads.js';
import { createBuilding } from './buildings.js';
import { createHouse } from './buildings.js';
import { addOak, addPine, addBush, buildVegetation, createClouds, createMountains, createStars } from './nature.js';
import { addLamp, buildLamps, parkedCar, createTraffic, addBench, createFountain, createBalloons } from './props.js';
import { grassTexture, pavingTexture, parkingTexture, pitchTexture, withRepeat } from './textures.js';
import { collide } from './registry.js';

const C = CONFIG.city;
const B = CONFIG.blocks;
const INNER = C.blockSize - C.sidewalk * 2; // 34 m
const same = (a, b) => a[0] === b[0] && a[1] === b[1];

let lawnMat = null;
function lawn() {
  if (!lawnMat) lawnMat = new THREE.MeshLambertMaterial({ map: withRepeat(grassTexture(), 8, 8) });
  return lawnMat;
}

// ---------- block types ----------

function downtownBlock(bx, bz) {
  const isLandmark = same([bx, bz], B.landmark);
  if (isLandmark) {
    createBuilding({ x: bx, z: bz - 3, w: 24, d: 22, floors: 16, style: 'office' });
    // antenna on the tower
    const top = C.curbHeight + C.podiumHeight + 16 * C.floorHeight;
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.3, 12, 8), new THREE.MeshLambertMaterial({ color: 0xcccccc }));
    ant.position.set(bx, top + 6, bz - 3);
    engine.scene.add(ant);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2020 }));
    tip.position.set(bx, top + 12.2, bz - 3);
    engine.scene.add(tip);
    // forecourt with trees
    for (const x of [-12, -4, 4, 12]) addOak(bx + x, C.curbHeight, bz + 13.5, 0.8);
    return;
  }
  const lot = 15, off = 9.5;
  const layout = pick(['quad', 'quad', 'pairX', 'pairZ', 'single']);
  const lots = {
    quad: [[-off, -off, lot, lot], [off, -off, lot, lot], [-off, off, lot, lot], [off, off, lot, lot]],
    pairX: [[-off, 0, lot, 34 - 2], [off, 0, lot, 34 - 2]],
    pairZ: [[0, -off, 34 - 2, lot], [0, off, 34 - 2, lot]],
    single: [[0, 0, 30, 30]],
  }[layout];
  lots.forEach(([lx, lz, w, d]) => {
    if (layout === 'quad' && chance(0.12)) { // small pocket plaza instead of a building
      addOak(bx + lx, C.curbHeight, bz + lz, 0.9);
      addBench(bx + lx + 3, C.curbHeight, bz + lz, Math.PI / 2);
      return;
    }
    const style = pick(['brick', 'concrete', 'office', 'modern']);
    const floors = { brick: irange(3, 6), concrete: irange(4, 8), office: irange(7, 13), modern: irange(5, 10) }[style];
    createBuilding({ x: bx + lx, z: bz + lz, w: w - range(0, 1.5), d: d - range(0, 1.5), floors, style });
  });
}

function parkBlock(bx, bz) {
  const y = C.lawnTop;
  innerSurface(bx, bz, INNER, INNER, lawn(), 'Grass');
  const pathMat = new THREE.MeshLambertMaterial({ map: withRepeat(pavingTexture('#c9bfa8', '#b1a790'), 1.5, 17) });
  const pathMat2 = new THREE.MeshLambertMaterial({ map: withRepeat(pavingTexture('#c9bfa8', '#b1a790'), 17, 1.5) });
  innerSurface(bx, bz, 3, INNER, pathMat, 'Path', y + 0.02);
  innerSurface(bx, bz, INNER, 3, pathMat2, 'Path', y + 0.02);
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 0.06, 40),
    new THREE.MeshLambertMaterial({ map: withRepeat(pavingTexture('#cfc6b0', '#b5ab95'), 4, 4) }));
  plaza.position.set(bx, y + 0.03, bz);
  plaza.receiveShadow = true;
  engine.scene.add(plaza);
  collide(plaza, 'Plaza');
  createFountain(bx, y + 0.06, bz);

  // pond in the north-west quarter
  const water = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 0.05, 36),
    new THREE.MeshPhongMaterial({ color: 0x2f6f8f, shininess: 120, specular: 0x88aacc }));
  water.scale.set(1, 1, 0.75);
  water.position.set(bx - 9.5, y + 0.02, bz - 9.5);
  engine.scene.add(water);
  collide(water, 'Water', true);
  const rockMat = new THREE.MeshPhongMaterial({ color: 0x8a867d, flatShading: true, shininess: 0 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(range(0.35, 0.7)), rockMat);
    r.position.set(bx - 9.5 + Math.cos(a) * 5.7, y + 0.1, bz - 9.5 + Math.sin(a) * 4.3);
    engine.scene.add(r);
  }
  // trees, bushes, benches, lamps
  const quarters = [[9.5, -9.5], [-9.5, 9.5], [9.5, 9.5]];
  quarters.forEach(([qx, qz]) => {
    for (let i = 0; i < 4; i++) addOak(bx + qx + range(-5, 5), y, bz + qz + range(-5, 5));
    for (let i = 0; i < 4; i++) addBush(bx + qx + range(-6, 6), y, bz + qz + range(-6, 6));
  });
  for (let i = 0; i < 6; i++) addBush(bx - 9.5 + range(-7, 7), y, bz - 16 + range(0, 1.5));
  [[2.4, 9, -Math.PI / 2], [-2.4, 9, Math.PI / 2], [2.4, -9, -Math.PI / 2], [-2.4, -9, Math.PI / 2],
   [9, 2.4, Math.PI], [-9, 2.4, Math.PI], [9, -2.4, 0], [-9, -2.4, 0]]
    .forEach(([x, z, r]) => addBench(bx + x, y, bz + z, r));
  [[2, 13], [-2, -13], [13, -2], [-13, 2]].forEach(([x, z]) => addLamp(bx + x, y, bz + z, 0, 0.001));
}

function houseBlock(bx, bz) {
  innerSurface(bx, bz, INNER, INNER, lawn(), 'Garden lawn');
  const drive = new THREE.MeshLambertMaterial({ color: 0x9d988e });
  [[-8.5, -8.5], [8.5, -8.5], [-8.5, 8.5], [8.5, 8.5]].forEach(([lx, lz]) => {
    const facing = Math.sign(lz);
    const hx = bx + lx - 2, hz = bz + lz + facing * 1.5;
    const { d } = createHouse({ x: hx, z: hz, facing });
    // driveway beside the house to the pavement, with a car
    const dx = bx + lx + 4.6;
    const front = bz + facing * (INNER / 2), back = hz;
    const len = Math.abs(front - back);
    innerSurface(dx, (front + back) / 2, 3, len, drive, 'Driveway', C.lawnTop + 0.02);
    if (chance(0.7)) parkedCar(dx, C.lawnTop + 0.02, (front + back) / 2 + facing * 1.5, Math.PI / 2);
    // back-garden trees and hedges
    addOak(hx + range(-3, 3), C.lawnTop, bz + lz - facing * 6.5);
    if (chance(0.5)) addOak(bx + lx + range(-6, 6), C.lawnTop, bz + lz - facing * 4.5, range(0.6, 0.9));
    for (let i = -3; i <= 3; i++) addBush(bx + lx + i * 2.2, C.lawnTop, bz + lz * 0.02 + 0.6 * -facing, 0.8);
  });
  // street trees on the pavement edge
  for (const t of [-6, 6]) {
    addOak(bx + t, C.curbHeight, bz + 18.6, 0.85);
    addOak(bx + t, C.curbHeight, bz - 18.6, 0.85);
  }
}

function parkingBlock(bx, bz) {
  const mat = new THREE.MeshLambertMaterial({ map: withRepeat(parkingTexture(), INNER / 10, INNER / 20) });
  innerSurface(bx, bz, INNER, INNER, mat, 'Car park', C.curbHeight + 0.03);
  const y = C.curbHeight + 0.03;
  // rows of parked cars in the stalls (texture: stalls at the ends of each 20 m tile)
  for (let x = -INNER / 2 + 1.25; x < INNER / 2; x += 2.5) {
    for (const z of [-14.5, -4.5, 5.5, 14.5]) {
      if (Math.abs(z) > 16.5 || !chance(0.65)) continue;
      parkedCar(bx + x, y, bz + z, Math.PI / 2 + (chance(0.5) ? Math.PI : 0));
    }
  }
}

function pitchBlock(bx, bz) {
  innerSurface(bx, bz, INNER, INNER, lawn(), 'Grass');
  const field = new THREE.MeshLambertMaterial({ map: pitchTexture() });
  innerSurface(bx, bz, 32, 22, field, 'Football pitch', C.lawnTop + 0.01);
  const white = new THREE.MeshLambertMaterial({ color: 0xffffff });
  for (const s of [-1, 1]) {
    const gx = bx + s * 15;
    for (const z of [-1.8, 1.8]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), white);
      post.position.set(gx, C.lawnTop + 1.1, bz + z);
      engine.scene.add(post);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 3.7), white);
    bar.position.set(gx, C.lawnTop + 2.2, bz);
    engine.scene.add(bar);
  }
  // small stand of seats
  const stand = new THREE.Mesh(new THREE.BoxGeometry(20, 2, 4), new THREE.MeshLambertMaterial({ color: 0x3a5f8a }));
  stand.position.set(bx, C.lawnTop + 1, bz + 14.5);
  engine.scene.add(stand);
  stand.castShadow = true;
  collide(stand, 'Stand');
  for (const x of [-15, 15]) for (const z of [-15, 15]) addOak(bx + x, C.lawnTop, bz + z, 0.9);
}

// ---------- street lamps along the pavements ----------
function lampsAlongRoads() {
  const half = C.roadWidth / 2;
  C.roads.forEach((c) => {
    [-1, 1].forEach((side) => {
      const pos = c + side * (half + 1);
      if (Math.abs(pos) > C.townEdge) return;
      C.blockCenters.forEach((bc) => [-12, 12].forEach((o) => {
        const t = bc + o;
        addLamp(pos, C.curbHeight, t, -side, 0);  // along the north-south road
        addLamp(t, C.curbHeight, pos, 0, -side);  // along the east-west road
      }));
    });
  });
}

// ---------- forest around the town ----------
function forest() {
  const nearRoad = (v) => C.roads.some((r) => Math.abs(v - r) < 9);
  let placed = 0;
  for (let i = 0; i < 6000 && placed < 900; i++) {
    const x = range(-330, 330), z = range(-330, 330);
    if (Math.abs(x) < 135 && Math.abs(z) < 135) continue;
    if (nearRoad(x) || nearRoad(z)) continue;
    if (chance(0.75)) addPine(x, 0, z, range(0.9, 1.6)); else addOak(x, 0, z, range(0.9, 1.4));
    placed++;
  }
}

export function createTown() {
  createRoads();
  createBlockSlabs();
  C.blockCenters.forEach((bx) => C.blockCenters.forEach((bz) => {
    const here = [bx, bz];
    if (same(here, B.park)) parkBlock(bx, bz);
    else if (same(here, B.parking)) parkingBlock(bx, bz);
    else if (same(here, B.pitch)) pitchBlock(bx, bz);
    else if (Math.max(Math.abs(bx), Math.abs(bz)) <= 50) downtownBlock(bx, bz);
    else houseBlock(bx, bz);
  }));
  lampsAlongRoads();
  forest();
  buildVegetation();
  buildLamps();
  createTraffic();
  createClouds();
  createMountains();
  createBalloons();
  createStars();
}
