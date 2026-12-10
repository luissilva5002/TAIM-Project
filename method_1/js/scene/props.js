// Street furniture and moving things: lamps, cars (driving on the left), benches, fountain, balloons.
import { CONFIG } from '../config.js';
import { engine } from '../core/state.js';
import { rng, range, pick } from './random.js';
import { collide, animate, dayNight, shadow } from './registry.js';
import { radialGlowTexture, balloonTexture } from './textures.js';

const C = CONFIG.city;
const dummy = new THREE.Object3D();

// ---------- street lamps (instanced) ----------
const lamps = [];
export const addLamp = (x, y, z, dirX, dirZ) => lamps.push({ x, y, z, dirX, dirZ });

export function buildLamps() {
  const n = lamps.length;
  const poleMat = new THREE.MeshLambertMaterial({ color: 0x3a3d42 });
  const headMat = new THREE.MeshLambertMaterial({ color: 0xdddddd, emissive: 0xffd9a0 });
  dayNight(headMat, 'emissiveIntensity', 0, 2);
  const poolMat = new THREE.MeshBasicMaterial({
    map: radialGlowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  dayNight(poolMat, 'opacity', 0, 0.6);

  const poleGeo = new THREE.CylinderGeometry(0.07, 0.11, 6, 8); poleGeo.translate(0, 3, 0);
  const armGeo = new THREE.BoxGeometry(1.6, 0.08, 0.08); armGeo.translate(0.8, 0, 0);
  const headGeo = new THREE.BoxGeometry(0.6, 0.14, 0.32);
  const poolGeo = new THREE.PlaneGeometry(9, 9); poolGeo.rotateX(-Math.PI / 2);

  const poles = new THREE.InstancedMesh(poleGeo, poleMat, n);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, n);
  const heads = new THREE.InstancedMesh(headGeo, headMat, n);
  const pools = new THREE.InstancedMesh(poolGeo, poolMat, n);
  poles.castShadow = arms.castShadow = true;

  lamps.forEach((l, i) => {
    const rot = Math.atan2(-l.dirZ, l.dirX);
    const set = (mesh, x, y, z) => {
      dummy.position.set(x, y, z); dummy.rotation.set(0, rot, 0); dummy.scale.set(1, 1, 1);
      dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
    };
    set(poles, l.x, l.y, l.z);
    set(arms, l.x, l.y + 5.9, l.z);
    set(heads, l.x + l.dirX * 1.5, l.y + 5.8, l.z + l.dirZ * 1.5);
    set(pools, l.x + l.dirX * 1.8, 0.22, l.z + l.dirZ * 1.8);
  });
  [poles, arms, heads, pools].forEach((m) => { m.instanceMatrix.needsUpdate = true; engine.scene.add(m); });
}

// ---------- cars ----------
const CAR_COLORS = [0xb3201a, 0x1d3f7a, 0xe8e8e8, 0x1a1a1a, 0x8a8f96, 0x2f5d3a, 0xc9a227, 0x6b2b5a, 0x3f7fbf];
const carGeo = {};
const carMats = {};
let lightMats = null;

function carMat(color) {
  if (!carMats[color]) carMats[color] = new THREE.MeshPhongMaterial({ color, shininess: 80, specular: 0x666666 });
  return carMats[color];
}

export function buildCar(color = pick(CAR_COLORS)) {
  if (!carGeo.body) {
    carGeo.body = new THREE.BoxGeometry(4.2, 0.75, 1.8);
    carGeo.cabin = new THREE.BoxGeometry(2.2, 0.65, 1.6);
    carGeo.wheel = new THREE.CylinderGeometry(0.34, 0.34, 0.25, 12); carGeo.wheel.rotateX(Math.PI / 2);
    carGeo.light = new THREE.BoxGeometry(0.06, 0.16, 0.4);
    carGeo.glass = new THREE.MeshPhongMaterial({ color: 0x1c2630, shininess: 120, specular: 0xaaaaaa });
    carGeo.tyre = new THREE.MeshLambertMaterial({ color: 0x151515 });
    lightMats = {
      head: new THREE.MeshLambertMaterial({ color: 0xffffee, emissive: 0xfff4d0 }),
      tail: new THREE.MeshLambertMaterial({ color: 0x880000, emissive: 0xff2200 }),
    };
    dayNight(lightMats.head, 'emissiveIntensity', 0.2, 2.5);
    dayNight(lightMats.tail, 'emissiveIntensity', 0.2, 1.5);
  }
  const g = new THREE.Group();
  const body = new THREE.Mesh(carGeo.body, carMat(color));
  body.position.y = 0.62;
  g.add(shadow(body));
  const cabin = new THREE.Mesh(carGeo.cabin, carGeo.glass);
  cabin.position.set(-0.3, 1.3, 0);
  g.add(shadow(cabin));
  for (const [x, z] of [[1.35, 0.85], [1.35, -0.85], [-1.35, 0.85], [-1.35, -0.85]]) {
    const w = new THREE.Mesh(carGeo.wheel, carGeo.tyre);
    w.position.set(x, 0.34, z);
    g.add(w);
  }
  for (const z of [0.6, -0.6]) {
    const h = new THREE.Mesh(carGeo.light, lightMats.head); h.position.set(2.11, 0.7, z); g.add(h);
    const t = new THREE.Mesh(carGeo.light, lightMats.tail); t.position.set(-2.11, 0.75, z); g.add(t);
  }
  g.userData.body = body;
  return g;
}

export function parkedCar(x, y, z, rotY) {
  const car = buildCar();
  car.position.set(x, y, z);
  car.rotation.y = rotY;
  engine.scene.add(car);
  car.updateMatrixWorld(true);
  collide(car.userData.body, 'Car', true);
  collide(car.children[1], 'Car', true);
}

// Traffic: cars drive along every road, on the LEFT (UK), and loop round when far away
export function createTraffic() {
  const { carsPerRoad, speedMin, speedMax, laneOffset } = CONFIG.traffic;
  const L = 420;
  C.roads.forEach((c) => {
    [1, -1].forEach((dirSign) => {
      for (let k = 0; k < carsPerRoad; k++) {
        ['z', 'x'].forEach((axis) => {
          const car = buildCar();
          const speed = range(speedMin, speedMax);
          let t = range(-L, L);
          // facing +x -> left side is -z ; facing -z -> left side is -x
          let lane, rot;
          if (axis === 'x') { lane = c - dirSign * laneOffset; rot = dirSign > 0 ? 0 : Math.PI; }
          else { lane = c + dirSign * laneOffset; rot = dirSign > 0 ? -Math.PI / 2 : Math.PI / 2; }
          car.rotation.y = rot;
          engine.scene.add(car);
          collide(car.userData.body, 'Car', true);
          const place = () => {
            if (axis === 'x') car.position.set(t, 0.03, lane);
            else car.position.set(lane, 0.03, t);
          };
          place();
          animate((dt) => {
            t += dirSign * speed * dt;
            if (t > L) t = -L; else if (t < -L) t = L;
            place();
          });
        });
      }
    });
  });
}

// ---------- benches, fountain, balloons ----------
export function addBench(x, y, z, rotY) {
  const wood = new THREE.MeshLambertMaterial({ color: 0x7a5232 });
  const metal = new THREE.MeshLambertMaterial({ color: 0x2b2b2b });
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.5), wood); seat.position.y = 0.45; g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.45, 0.06), wood); back.position.set(0, 0.75, -0.23); g.add(back);
  for (const x2 of [-0.8, 0.8]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.45), metal); leg.position.set(x2, 0.22, 0); g.add(leg);
  }
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  engine.scene.add(g);
}

export function createFountain(x, y, z) {
  const stone = new THREE.MeshLambertMaterial({ color: 0xbdb6a8 });
  const water = new THREE.MeshPhongMaterial({ color: 0x3f7fa8, shininess: 100, transparent: true, opacity: 0.85 });
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.2, 0.7, 32), stone);
  basin.position.set(x, y + 0.35, z);
  engine.scene.add(shadow(basin));
  collide(basin, 'Fountain');
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.7, 0.05, 32), water);
  pool.position.set(x, y + 0.62, z);
  engine.scene.add(pool);
  collide(pool, 'Water', true);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 2.2, 12), stone);
  col.position.set(x, y + 1.4, z);
  engine.scene.add(shadow(col));
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 0.4, 0.4, 20), stone);
  bowl.position.set(x, y + 2.5, z);
  engine.scene.add(shadow(bowl));
  // falling water jets
  const jetMat = new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.55 });
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.6, 1.9, 20, 1, true), jetMat);
  jet.position.set(x, y + 1.6, z);
  engine.scene.add(jet);
  animate((dt, t) => { jetMat.opacity = 0.45 + Math.sin(t * 6) * 0.08; });
}

export function createBalloons() {
  const sets = [
    { colors: ['#d7263d', '#f4a259'], pos: [-60, 55, -90] },
    { colors: ['#1b998b', '#f1e9da'], pos: [90, 75, -30] },
    { colors: ['#2e86ab', '#f6c445'], pos: [30, 45, 110] },
  ];
  sets.forEach(({ colors, pos }, i) => {
    const g = new THREE.Group();
    const env = new THREE.Mesh(new THREE.SphereGeometry(6, 24, 16),
      new THREE.MeshLambertMaterial({ map: balloonTexture(colors) }));
    env.scale.set(1, 1.2, 1);
    g.add(env);
    const basket = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 1.6), new THREE.MeshLambertMaterial({ color: 0x7a5a32 }));
    basket.position.y = -10;
    g.add(basket);
    const ropeMat = new THREE.LineBasicMaterial({ color: 0x333333 });
    for (const [rx, rz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) {
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(rx, -9.4, rz), new THREE.Vector3(rx * 4, -5, rz * 4)]);
      g.add(new THREE.Line(geo, ropeMat));
    }
    g.position.set(...pos);
    g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    engine.scene.add(g);
    animate((dt, t) => {
      g.position.y = pos[1] + Math.sin(t * 0.3 + i * 2) * 3;
      g.position.x += dt * 0.8;
      if (g.position.x > 300) g.position.x = -300;
    });
  });
}
