// Simple heading-up minimap: you are the arrow in the centre, forward is up,
// the green circle is the active marker (clamped to the rim when out of range).
import { CONFIG } from '../config.js';
import { state, engine } from '../core/state.js';
import { animate } from '../scene/registry.js';
import { getActiveMarker } from '../scene/markers.js';

const SIZE = 160;
const RANGE = 80; // metres from centre to rim

export function initMinimap() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE * 2; // crisp on hi-dpi
  canvas.style.cssText = `position:fixed;left:12px;bottom:52px;width:${SIZE}px;height:${SIZE}px;z-index:25;` +
    'border-radius:50%;border:2px solid rgba(0,240,255,.4);box-shadow:0 0 16px rgba(0,0,0,.6);pointer-events:none;';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);

  const c = SIZE / 2;
  const k = c / RANGE; // pixels per metre
  const { roads, roadWidth, blockCenters, blockSize } = CONFIG.city;
  const half = 600;

  animate(() => {
    const p = engine.camera.position;
    const yaw = state.yaw;

    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, c, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#0d1424';
    ctx.fillRect(0, 0, SIZE, SIZE);

    // world -> map: centre on player, rotate so forward is up
    ctx.translate(c, c);
    ctx.rotate(yaw);
    ctx.scale(k, k);
    ctx.translate(-p.x, -p.z);

    ctx.fillStyle = '#1e3a2a'; // blocks
    for (const bx of blockCenters) {
      for (const bz of blockCenters) ctx.fillRect(bx - blockSize / 2, bz - blockSize / 2, blockSize, blockSize);
    }
    ctx.fillStyle = '#475569'; // roads
    for (const r of roads) {
      ctx.fillRect(r - roadWidth / 2, -half, roadWidth, half * 2);
      ctx.fillRect(-half, r - roadWidth / 2, half * 2, roadWidth);
    }
    ctx.restore();

    // active marker
    const m = getActiveMarker();
    if (m) {
      const dx = m.x - p.x;
      const dz = m.z - p.z;
      let sx = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) * k;
      let sy = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) * k;
      const len = Math.hypot(sx, sy);
      const lim = c - 9;
      if (len > lim) { sx *= lim / len; sy *= lim / len; }
      ctx.beginPath();
      ctx.arc(c + sx, c + sy, 6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,255,136,.35)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#00ff88';
      ctx.stroke();
    }

    // player (view direction = up)
    ctx.beginPath();
    ctx.moveTo(c, c - 8);
    ctx.lineTo(c - 5, c + 6);
    ctx.lineTo(c + 5, c + 6);
    ctx.closePath();
    ctx.fillStyle = '#00f0ff';
    ctx.fill();
  });
}
