// Small helpers that every scene module uses to register objects with the engine.
import { engine } from '../core/state.js';

// Make a mesh something the teleport ray can hit.
// `surface` is the name shown in the Input Monitor; `noLanding` = you can't teleport onto it.
export function collide(mesh, surface, noLanding = false) {
  mesh.userData.surface = surface;
  if (noLanding) mesh.userData.noLanding = true;
  engine.collidableObjects.push(mesh);
  return mesh;
}

// Something whose value changes between day and night (lit windows, lamps, ...)
export function dayNight(target, prop, day, night) {
  engine.dayNightTargets.push({ target, prop, day, night });
  target[prop] = day;
}

// Called every frame with (dt, time) in seconds
export function animate(fn) {
  engine.animated.push(fn);
}

export function shadow(mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}
