import { CONFIG } from '../config.js';
import { state, engine } from '../core/state.js';
import { createTown } from './environment.js';
import { grassTexture, radialGlowTexture, withRepeat } from './textures.js';
import { collide } from './registry.js';
import { initMarkers } from './markers.js';
import { initMinimap } from '../ui/minimap.js';

// Day / night colour presets
const LOOK = {
  DAY: {
    top: 0x2f6fc4, horizon: 0xc4dcef, bottom: 0xdbe6ee, fog: 0xc4dcef,
    hemi: 0.55, hemiSky: 0xcfe3ff, sun: 1.0, sunColor: 0xfff0d8, sunPos: [90, 140, 60], ambient: 0.12,
  },
  NIGHT: {
    top: 0x02050f, horizon: 0x162544, bottom: 0x0a1020, fog: 0x101a30,
    hemi: 0.22, hemiSky: 0x5a6f9a, sun: 0.35, sunColor: 0x9fb4ff, sunPos: [-70, 120, -50], ambient: 0.08,
  },
};

function createSky(scene) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, bottom: { value: new THREE.Color() },
    },
    vertexShader: 'varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; varying vec3 vPos;
      void main(){ float h = normalize(vPos).y;
        vec3 c = h > 0.0 ? mix(horizon, top, pow(h, 0.55)) : mix(horizon, bottom, pow(-h, 0.4));
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1150, 32, 16), mat);
  sky.renderOrder = -1;
  scene.add(sky);
  engine.sky = sky;

  // Sun / moon disc
  const disc = new THREE.Sprite(new THREE.SpriteMaterial({
    map: radialGlowTexture('rgba(255,250,230,1)'), fog: false, depthWrite: false, transparent: true,
  }));
  disc.scale.set(160, 160, 1);
  scene.add(disc);
  engine.sunDisc = disc;
}

function addLights(scene) {
  engine.ambient = new THREE.AmbientLight(0xffffff, 0.25);
  scene.add(engine.ambient);
  engine.hemi = new THREE.HemisphereLight(0xcfe3ff, 0x4a5a3a, 0.75);
  scene.add(engine.hemi);

  const sun = new THREE.DirectionalLight(0xfff0d8, 1.25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const s = 140;
  Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 10, far: 500 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  scene.add(sun.target);
  engine.sun = sun;
}

function addGround(scene) {
  const size = CONFIG.city.groundSize;
  const mat = new THREE.MeshLambertMaterial({ map: withRepeat(grassTexture(), size / 6, size / 6) });
  const geo = new THREE.PlaneGeometry(size, size);
  geo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(geo, mat);
  ground.receiveShadow = true;
  scene.add(ground);
  collide(ground, 'Grass');
}

// Switch every registered material / light between day and night
export function applyTimeOfDay(mode = state.timeOfDay) {
  state.timeOfDay = mode;
  const L = LOOK[mode];
  const u = engine.sky.material.uniforms;
  u.top.value.setHex(L.top);
  u.horizon.value.setHex(L.horizon);
  u.bottom.value.setHex(L.bottom);
  engine.scene.fog.color.setHex(L.fog);
  engine.hemi.intensity = L.hemi;
  engine.hemi.color.setHex(L.hemiSky);
  engine.ambient.intensity = L.ambient;
  engine.sun.intensity = L.sun;
  engine.sun.color.setHex(L.sunColor);
  engine.sun.position.set(...L.sunPos);
  const dir = new THREE.Vector3(...L.sunPos).normalize();
  engine.sunDisc.position.copy(dir.multiplyScalar(1000));
  engine.sunDisc.scale.setScalar(mode === 'DAY' ? 170 : 90);
  engine.sunDisc.material.color.setHex(mode === 'DAY' ? 0xffffff : 0xdfe8ff);
  engine.dayNightTargets.forEach(({ target, prop, day, night }) => { target[prop] = mode === 'DAY' ? day : night; });
}

export function toggleTimeOfDay() {
  applyTimeOfDay(state.timeOfDay === 'DAY' ? 'NIGHT' : 'DAY');
}

export function initScene(container) {
  engine.container = container;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(LOOK.DAY.fog, CONFIG.scene.fogNear, CONFIG.scene.fogFar);
  engine.scene = scene;

  const { fov, near, far, start } = CONFIG.camera;
  const camera = new THREE.PerspectiveCamera(fov, window.innerWidth / window.innerHeight, near, far);
  camera.position.set(start.x, start.y, start.z);
  engine.camera = camera;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  engine.renderer = renderer;

  engine.raycaster = new THREE.Raycaster();

  createSky(scene);
  addLights(scene);
  addGround(scene);
  createTown();
  initMarkers();
  initMinimap();
  scene.updateMatrixWorld(true);
  applyTimeOfDay('DAY');
}

export function resetCamera() {
  const { start } = CONFIG.camera;
  engine.camera.position.set(start.x, start.y, start.z);
  state.pitch = 0;
  state.yaw = 0;
}

export function resizeScene() {
  const { camera, renderer } = engine;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
