import { state, engine } from './state.js';
import { updateTeleportTrajectory } from '../teleport/trajectory.js';
import { updateAltitude } from '../ui/hud.js';

// Methods register per-frame callbacks here (called with dt, before the camera is updated)
export const frameHooks = [];

let last = performance.now();
let time = 0;

export function animate(now = performance.now()) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  time += dt;
  frameHooks.forEach((fn) => fn(dt));

  const { camera, renderer, scene, groundReticle, airGhostSphere } = engine;

  camera.quaternion.setFromEuler(new THREE.Euler(state.pitch, state.yaw, 0, 'YXZ'));
  updateAltitude();

  if (groundReticle) groundReticle.rotation.y += 0.02;
  if (airGhostSphere) {
    airGhostSphere.rotation.y += 0.03;
    airGhostSphere.rotation.x += 0.01;
  }

  // moving world: traffic, clouds, balloons, fountain
  engine.animated.forEach((fn) => fn(dt, time));

  // keep the sky and stars centred on the player so they never get closer
  engine.sky.position.copy(camera.position);
  engine.starParticles.position.copy(camera.position);

  updateTeleportTrajectory();
  renderer.render(scene, camera);
}
