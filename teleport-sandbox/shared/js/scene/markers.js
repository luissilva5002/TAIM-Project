// Goal markers: a glowing circle on the ground. Land inside it and the next one appears.
// Coordinates live in CONFIG.markers, so every method gets exactly the same course.
// Markers are NOT registered as collidable: the teleport ray passes through them.
import { CONFIG } from '../config.js';
import { engine } from '../core/state.js';
import { animate } from './registry.js';
import { showMissionDialog, markMethodComplete, goToMenu } from '../ui/missions.js';

const GROUND_Y = 0.09; // just above the road surface

let group = null;
let ring = null;
let disc = null;
let current = 0; // index of the active marker; list.length = all done
let chipEl = null;

function makeUI() {
  const font = 'font-family:Rajdhani,Inter,sans-serif;';
  chipEl = document.createElement('div');
  chipEl.style.cssText = `${font}position:fixed;left:50%;top:96px;transform:translateX(-50%);z-index:25;` +
    'padding:4px 14px;border-radius:10px;font-size:14px;font-weight:700;letter-spacing:.14em;color:#67e8f9;' +
    'background:rgba(13,20,36,.75);border:1px solid rgba(0,240,255,.25);pointer-events:none;white-space:nowrap;';
  document.body.appendChild(chipEl);
}

function updateChip() {
  const total = CONFIG.markers.list.length;
  if (current >= total) { chipEl.textContent = `MARKERS ${total}/${total} ✓`; return; }
  const m = CONFIG.markers.list[current];
  const d = Math.hypot(engine.camera.position.x - m.x, engine.camera.position.z - m.z);
  chipEl.textContent = `MARKER ${current + 1}/${total} · ${d.toFixed(0)}m`;
}

function placeActive() {
  const list = CONFIG.markers.list;
  if (current >= list.length) { group.visible = false; return; }
  group.position.set(list[current].x, GROUND_Y, list[current].z);
  group.visible = true;
}

// Active marker {x, z}, or null when all are done (used by the minimap)
export function getActiveMarker() {
  return CONFIG.markers.list[current] || null;
}

export function initMarkers() {
  const { radius } = CONFIG.markers;
  group = new THREE.Group();

  const glow = (opacity, geo) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    color: CONFIG.colors.green, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));

  disc = glow(0.22, new THREE.CircleGeometry(radius, 48));
  disc.rotation.x = -Math.PI / 2;
  ring = glow(0.95, new THREE.RingGeometry(radius - 0.45, radius, 64));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.01;
  const beam = glow(0.07, new THREE.CylinderGeometry(radius, radius, 60, 32, 1, true));
  beam.position.y = 30;
  group.add(disc, ring, beam);
  group.renderOrder = 5;
  engine.scene.add(group);

  makeUI();
  placeActive();
  updateChip();
  announceMission('MISSION 1/' + CONFIG.markers.list.length);

  animate((dt, time) => {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    ring.scale.setScalar(1 + 0.05 * pulse);
    disc.material.opacity = 0.16 + 0.12 * pulse;
    updateChip();
  });
}

// Called when a teleport finishes. Advances to the next marker if the player landed in the circle.
export function checkMarkerReached() {
  const list = CONFIG.markers.list;
  if (current >= list.length) return;
  const m = list[current];
  const p = engine.camera.position;
  const inside = Math.hypot(p.x - m.x, p.z - m.z) <= CONFIG.markers.radius;
  const grounded = p.y - GROUND_Y <= CONFIG.markers.maxLandingHeight;
  if (!inside || !grounded) return;

  const reached = current + 1;
  current++;
  placeActive();
  updateChip();

  if (current >= list.length) {
    markMethodComplete();
    showMissionDialog({
      title: `MARKER ${reached} ATTAINED`,
      text: 'All missions complete. You can stay on the map or go back to the menu.',
      buttons: [{ label: 'STAY ON MAP' }, { label: 'BACK TO MENU', onClick: goToMenu }],
    });
  } else {
    announceMission(`MARKER ${reached} ATTAINED`, `MISSION ${current + 1}/${list.length}`);
  }
}

// Dialog with the current mission text and an OK button
function announceMission(title, label) {
  const m = CONFIG.markers.list[current];
  showMissionDialog({
    title,
    subtitle: label,
    text: m.mission,
    buttons: [{ label: 'OK' }],
  });
}
