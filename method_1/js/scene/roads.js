// Road grid, intersections, zebra crossings and raised pavement blocks.
import { CONFIG } from '../config.js';
import { engine } from '../core/state.js';
import { roadTexture, asphaltTexture, zebraTexture, pavingTexture, withRepeat } from './textures.js';
import { collide } from './registry.js';

const C = CONFIG.city;
const ROAD_Y = 0.03;

function flatPlane(w, d, mat, x, y, z, rotateY = false) {
  const geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  if (rotateY) geo.rotateY(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  engine.scene.add(mesh);
  return mesh;
}

// Split [-L, L] into pieces between intersections
function segmentsAlong() {
  const L = C.roadLength, half = C.roadWidth / 2;
  const cuts = [-L];
  C.roads.forEach((r) => cuts.push(r - half, r + half));
  cuts.push(L);
  const segs = [];
  for (let i = 0; i < cuts.length; i += 2) segs.push([cuts[i], cuts[i + 1]]);
  return segs;
}

export function createRoads() {
  const W = C.roadWidth;
  const roadTex = roadTexture();
  const asphalt = asphaltTexture();
  const zebra = zebraTexture();
  const polygon = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 };

  const segs = segmentsAlong();
  C.roads.forEach((c) => {
    segs.forEach(([a, b]) => {
      const len = b - a, mid = (a + b) / 2;
      const mat = new THREE.MeshLambertMaterial({ map: withRepeat(roadTex, 1, len / 10), ...polygon });
      // road running north-south (along z) at x = c
      collide(flatPlane(W, len, mat, c, ROAD_Y, mid), 'Road');
      // road running east-west (along x) at z = c
      collide(flatPlane(W, len, mat, mid, ROAD_Y, c, true), 'Road');
    });
  });

  // Intersections: plain asphalt squares + zebra crossings on each approach (inside town only)
  const interMat = new THREE.MeshLambertMaterial({ map: withRepeat(asphalt, 2, 2), ...polygon });
  const zebraMat = new THREE.MeshLambertMaterial({
    map: withRepeat(zebra, 1, 1), transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  C.roads.forEach((x) => C.roads.forEach((z) => {
    collide(flatPlane(W, W, interMat, x, ROAD_Y, z), 'Road');
    const off = W / 2 + 1.6;
    [[x, z + off, false], [x, z - off, false], [x + off, z, true], [x - off, z, true]].forEach(([px, pz, rot]) => {
      if (Math.abs(px) > C.townEdge || Math.abs(pz) > C.townEdge) return;
      flatPlane(W, 2.6, zebraMat, px, ROAD_Y + 0.005, pz, rot);
    });
  }));
}

// Raised concrete block (pavement) for every city block
export function createBlockSlabs() {
  const S = C.blockSize, h = C.curbHeight;
  const top = new THREE.MeshLambertMaterial({ map: withRepeat(pavingTexture(), S / 2, S / 2) });
  const side = new THREE.MeshLambertMaterial({ color: 0x9a978f });
  const mats = [side, side, top, side, side, side];
  const geo = new THREE.BoxGeometry(S, h, S);

  C.blockCenters.forEach((x) => C.blockCenters.forEach((z) => {
    const slab = new THREE.Mesh(geo, mats);
    slab.position.set(x, h / 2, z);
    slab.receiveShadow = true;
    engine.scene.add(slab);
    collide(slab, 'Pavement');
  }));
}

// Helper used by the block builders for the inner area (lawn, plaza, car park ...)
export function innerSurface(x, z, w, d, material, surface, top = C.lawnTop, noLanding = false) {
  const t = top - C.curbHeight;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, t, d), material);
  mesh.position.set(x, C.curbHeight + t / 2, z);
  mesh.receiveShadow = true;
  engine.scene.add(mesh);
  collide(mesh, surface, noLanding);
  return mesh;
}
