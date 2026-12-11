// Goal markers: a glowing circle on the ground. Land inside it and the next one appears.
// Coordinates live in CONFIG.markers, so every method gets exactly the same course.
// Markers are NOT registered as collidable: the teleport ray passes through them.
import { CONFIG } from '../config.js';
import { state, engine } from '../core/state.js';
import { animate } from './registry.js';
import { showMissionDialog, isMissionDialogOpen, markMethodComplete, saveResults, downloadCsv, goToMenu } from '../ui/missions.js';

const GROUND_Y = 0.09; // just above the road surface

let group = null;
let ring = null;
let disc = null;
let current = 0; // index of the active marker; list.length = all done
let chipEl = null;
let elapsed = 0;     // seconds on the current mission (paused while a dialog is open)
let startJumps = 0;  // state.stats.totalJumps when the current mission began
const results = []; // one entry per finished mission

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
  const left = Math.max(0, CONFIG.markers.timeLimit - elapsed);
  chipEl.textContent = `MARKER ${current + 1}/${total} · ${d.toFixed(0)}m · ${Math.floor(left / 60)}:${String(Math.ceil(left) % 60).padStart(2, '0')}`;
  chipEl.style.color = left <= 10 ? '#fbbf24' : '#67e8f9';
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
  beginMission();
  announceMission('MISSION 1/' + CONFIG.markers.list.length);

  animate((dt, time) => {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    ring.scale.setScalar(1 + 0.05 * pulse);
    disc.material.opacity = 0.16 + 0.12 * pulse;

    // Timer runs only while no dialog is open. If a jump is in flight when it expires,
    // wait for the landing: it may still count as attained.
    if (current < CONFIG.markers.list.length && !isMissionDialogOpen()) {
      elapsed += dt;
      if (elapsed >= CONFIG.markers.timeLimit && !state.isTeleporting) finishMission(false);
    }
    updateChip();
  });
}

function beginMission() {
  elapsed = 0;
  startJumps = state.stats.totalJumps;
}

// Called when a teleport finishes. Ends the mission if the player landed in the circle.
export function checkMarkerReached() {
  const list = CONFIG.markers.list;
  if (current >= list.length) return;
  const m = list[current];
  const p = engine.camera.position;
  const inside = Math.hypot(p.x - m.x, p.z - m.z) <= CONFIG.markers.radius;
  const grounded = p.y - GROUND_Y <= CONFIG.markers.maxLandingHeight;
  if (inside && grounded) finishMission(true);
}

const fmtTime = (s) => `${s.toFixed(1)} s`;

// Ends the current mission (landed or timed out), records time / jumps / distance to the centre
function finishMission(attained) {
  const list = CONFIG.markers.list;
  const m = list[current];
  const p = engine.camera.position;
  const reached = current + 1;
  const r = {
    marker: reached,
    outcome: attained ? 'attained' : 'timeout',
    timeS: Math.min(elapsed, CONFIG.markers.timeLimit),
    jumps: state.stats.totalJumps - startJumps,
    distanceM: Math.hypot(p.x - m.x, p.z - m.z), // horizontal distance to the marker centre
  };
  results.push(r);

  current++;
  placeActive();
  updateChip();

  const title = attained ? `MARKER ${reached} ATTAINED` : `TIME UP \u00b7 MARKER ${reached} MISSED`;
  const accent = attained ? '#00ff88' : '#fbbf24';
  const stats = { rows: [['Time', fmtTime(r.timeS)], ['Jumps', String(r.jumps)], ['Distance from center', `${r.distanceM.toFixed(1)} m`]] };

  if (current >= list.length) {
    markMethodComplete();
    saveResults(results);
    showMissionDialog({
      title,
      accent,
      text: 'All missions finished. You can stay on the map or go back to the menu.',
      sections: [
        stats,
        { heading: 'SUMMARY', rows: results.map((x) => [
          `Marker ${x.marker} \u00b7 ${x.outcome === 'attained' ? 'attained' : 'missed'}`,
          `${fmtTime(x.timeS)} \u00b7 ${x.jumps} jump${x.jumps === 1 ? '' : 's'} \u00b7 ${x.distanceM.toFixed(1)} m`]) },
      ],
      buttons: [
        { label: 'STAY ON MAP' },
        { label: 'DOWNLOAD CSV', keepOpen: true, onClick: () => downloadCsv(results) },
        { label: 'BACK TO MENU', onClick: goToMenu },
      ],
    });
  } else {
    beginMission();
    announceMission(title, `MISSION ${current + 1}/${list.length}`, accent, [stats]);
  }
}

// Dialog with the current mission text and an OK button
function announceMission(title, label, accent, sections) {
  const m = CONFIG.markers.list[current];
  showMissionDialog({
    title,
    subtitle: label,
    accent,
    sections,
    text: `${m.mission} You have ${CONFIG.markers.timeLimit} seconds.`,
    buttons: [{ label: 'OK' }],
  });
}
