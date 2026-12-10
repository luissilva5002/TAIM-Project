// Downtown buildings (shop podium + floors with windows + rooftop details) and suburban houses.
import { CONFIG } from '../config.js';
import { engine } from '../core/state.js';
import { rng, range, irange, pick, chance } from './random.js';
import {
  facadeTextures, shopfrontTextures, houseWallTextures, gravelRoofTexture,
  shingleTexture, withRepeat,
} from './textures.js';
import { collide, dayNight, shadow } from './registry.js';

const C = CONFIG.city;
const FLOOR = C.floorHeight;
const BAY = 3; // metres per window bay

const WINDOW_GLOW = new THREE.Color(0xffd9a0);
let roofMat = null;
const decoMats = {};

function deco(color) {
  if (!decoMats[color]) decoMats[color] = new THREE.MeshLambertMaterial({ color });
  return decoMats[color];
}

function add(mesh) {
  engine.scene.add(mesh);
  return mesh;
}

// A facade material for one wall of one building, with lit windows at night
function facadeMaterial(tex, wallWidth, rowsTall, bayWidth = BAY, tilesX = 8, tilesY = 8) {
  const rx = wallWidth / bayWidth / tilesX;
  const ry = rowsTall / tilesY;
  const mat = new THREE.MeshLambertMaterial({
    map: withRepeat(tex.map, rx, ry),
    emissiveMap: withRepeat(tex.emissiveMap, rx, ry),
    emissive: WINDOW_GLOW,
  });
  dayNight(mat, 'emissiveIntensity', 0, 1);
  return mat;
}

function boxWithFacade(w, h, d, sideTex, rows, top, bottom, bayWidth, tilesX, tilesY) {
  const mx = facadeMaterial(sideTex, d, rows, bayWidth, tilesX, tilesY); // faces on +x / -x are `d` wide
  const mz = facadeMaterial(sideTex, w, rows, bayWidth, tilesX, tilesY); // faces on +z / -z are `w` wide
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [mx, mx, top, bottom, mz, mz]);
}

function rooftopDetails(x, y, z, w, d, wallColor, style) {
  // parapet wall around the roof edge
  const ph = 0.7, pt = 0.3;
  const pm = deco(wallColor);
  [[w, pt, 0, d / 2 - pt / 2], [w, pt, 0, -d / 2 + pt / 2], [pt, d, w / 2 - pt / 2, 0], [pt, d, -w / 2 + pt / 2, 0]]
    .forEach(([sx, sz, ox, oz]) => {
      const p = add(new THREE.Mesh(new THREE.BoxGeometry(sx, ph, sz), pm));
      p.position.set(x + ox, y + ph / 2, z + oz);
      shadow(p);
    });
  // air-conditioning units
  for (let i = 0, n = irange(1, 3); i < n; i++) {
    const ac = add(new THREE.Mesh(new THREE.BoxGeometry(range(1.5, 3), range(1, 1.8), range(1.5, 2.5)), deco(0xb9bcc0)));
    ac.position.set(x + range(-w / 3, w / 3), y + 0.6, z + range(-d / 3, d / 3));
    shadow(ac);
  }
  // water tank on older buildings
  if ((style === 'brick' || style === 'concrete') && chance(0.5)) {
    const tank = add(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 2.4, 14), deco(0x7a5a3a)));
    tank.position.set(x + range(-w / 4, w / 4), y + 2.6, z + range(-d / 4, d / 4));
    const cap = add(new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.8, 14), deco(0x4a3a2a)));
    cap.position.set(tank.position.x, y + 4.2, tank.position.z);
    for (const [lx, lz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) {
      const leg = add(new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.4, 0.15), deco(0x333333)));
      leg.position.set(tank.position.x + lx, y + 0.7, tank.position.z + lz);
    }
    shadow(tank); shadow(cap);
  }
}

const AWNING_COLORS = [0xa8322b, 0x1f5f7a, 0x2e6b35, 0xb5821e, 0x5a3a7a, 0x2b2b2b];

function awnings(x, base, z, w, d) {
  const color = pick(AWNING_COLORS);
  [[0, d / 2, w, 0], [0, -d / 2, w, Math.PI]].forEach(([ox, oz, len, rot]) => {
    if (chance(0.3)) return;
    const a = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.85, 0.08, 1.6), deco(color)));
    a.position.set(x + ox, base + 3.3, z + oz + Math.sign(oz) * 0.8);
    a.rotation.set(Math.sign(oz) * 0.25, 0, 0);
    shadow(a, true, false);
  });
}

const WALL_TONES = { brick: 0x6f3b2f, concrete: 0xa8a090, office: 0x2b3846, modern: 0xcfccc5 };

/**
 * A downtown building: shop podium on the ground floor, then `floors` storeys.
 * (x, z) = centre of footprint, (w, d) = footprint size in metres.
 */
export function createBuilding({ x, z, w, d, floors, style }) {
  if (!roofMat) roofMat = new THREE.MeshLambertMaterial({ map: withRepeat(gravelRoofTexture(), 4, 4) });
  const base = C.curbHeight;
  const facades = facadeTextures();
  const tex = facades[style];

  // Ground floor shops / lobby (4 m bays, 6-bay texture)
  const ph = C.podiumHeight;
  const podium = boxWithFacade(w, ph, d, shopfrontTextures(), 1, roofMat, roofMat, 4, 6, 1);
  podium.position.set(x, base + ph / 2, z);
  add(shadow(podium));
  collide(podium, 'Rooftop');

  // Upper floors, slightly set back
  const h = floors * FLOOR;
  const tower = boxWithFacade(w - 0.4, h, d - 0.4, tex, floors, roofMat, roofMat);
  tower.position.set(x, base + ph + h / 2, z);
  add(shadow(tower));
  collide(tower, 'Rooftop');

  // Floor band between podium and tower
  const band = add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.4, d + 0.3), deco(WALL_TONES[style])));
  band.position.set(x, base + ph, z);

  const roofY = base + ph + h;
  rooftopDetails(x, roofY, z, w - 0.4, d - 0.4, WALL_TONES[style], style);
  if (style !== 'office') awnings(x, base, z, w, d);
  return { roofY };
}

// ---------- suburban houses ----------

const HOUSE_WALLS = ['#e9e2d0', '#cdd8dc', '#d9c7a8', '#f1eee8', '#c9b49a', '#b8c7b0', '#e3cfc4'];
const ROOF_COLORS = ['#5a3a2e', '#3d3f44', '#6b4b3a', '#4a2f2a', '#5b5f63'];
const wallTexCache = {};
const roofTexCache = {};

function gableRoof(w, d, rise, mat) {
  // Triangle profile extruded along the house depth
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, rise);
  s.lineTo(-w / 2, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  return new THREE.Mesh(geo, mat);
}

/**
 * A detached house. `facing` = +1 means the front door looks towards +z.
 */
export function createHouse({ x, z, facing = 1, y = C.lawnTop }) {
  const w = range(8, 10), d = range(7, 8.5);
  const floors = chance(0.6) ? 2 : 1;
  const h = floors * 3;
  const wallColor = pick(HOUSE_WALLS);
  if (!wallTexCache[wallColor]) wallTexCache[wallColor] = houseWallTextures(wallColor);
  const wt = wallTexCache[wallColor];

  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = facing > 0 ? 0 : Math.PI;

  const wallMat = (width) => {
    const m = new THREE.MeshLambertMaterial({
      map: withRepeat(wt.map, Math.max(1, Math.round(width / 3.5)) / 3, floors),
      emissiveMap: withRepeat(wt.emissiveMap, Math.max(1, Math.round(width / 3.5)) / 3, floors),
      emissive: WINDOW_GLOW,
    });
    dayNight(m, 'emissiveIntensity', 0, 1);
    return m;
  };
  const mx = wallMat(d), mz = wallMat(w);
  const plain = deco(0x8a8278);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [mx, mx, plain, plain, mz, mz]);
  body.position.y = h / 2;
  group.add(shadow(body));

  // Roof: steep enough that the teleport refuses to land on it
  const roofColor = pick(ROOF_COLORS);
  if (!roofTexCache[roofColor]) roofTexCache[roofColor] = shingleTexture(roofColor);
  const rmat = new THREE.MeshLambertMaterial({ map: withRepeat(roofTexCache[roofColor], 0.25, 0.25) });
  const ow = w + 0.8, rise = ow * 0.42;
  const roof = gableRoof(ow, d + 0.8, rise, rmat);
  roof.position.y = h; // ridge runs front-to-back, gable end faces the street
  group.add(shadow(roof));

  // Chimney
  const ch = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.4, 0.8), deco(0x7d4a3a));
  ch.position.set(w * 0.25, h + rise * 0.6, d * 0.15);
  group.add(shadow(ch));

  // Front door + step + porch light
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.12), deco(pick([0x6b2b23, 0x1f3a5a, 0x2d4a2d, 0x3a2a20])));
  door.position.set(-w * 0.18, 1.05, d / 2 + 0.06);
  group.add(door);
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.2, 1), deco(0xa09a90));
  step.position.set(-w * 0.18, 0.1, d / 2 + 0.5);
  group.add(step);
  const lampMat = new THREE.MeshLambertMaterial({ color: 0xfff1cc, emissive: 0xffc870 });
  dayNight(lampMat, 'emissiveIntensity', 0, 1.4);
  const porch = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.15), lampMat);
  porch.position.set(-w * 0.18 + 0.9, 2.3, d / 2 + 0.1);
  group.add(porch);

  engine.scene.add(group);
  group.updateMatrixWorld(true);
  collide(body, 'Rooftop'); // flat body top is hidden by roof; walls are rejected by slope
  collide(roof, 'Pitched roof');
  return { w, d, group };
}
