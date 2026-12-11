import { CONFIG } from '@shared/config.js';
import { state } from '@shared/core/state.js';

import { onModeChange } from '@shared/ui/modeSwitch.js';

const $ = (id) => document.getElementById(id);
const deg = (r) => (r * 180) / Math.PI;

let keycaps = [];

// Monitor mode badges (GROUND / AIR)
const BADGE = 'px-2 py-0.5 rounded';
const BADGE_INACTIVE = `${BADGE} text-slate-500 bg-slate-800/60`;
const BADGE_ACTIVE = {
  GROUND: `${BADGE} bg-cyan-500 text-slate-950`,
  AIR: `${BADGE} bg-pink-600 text-white`,
};

export function initInputMonitor() {
  keycaps = [...document.querySelectorAll('.keycap')];
  onModeChange((mode) => {
    $('mon-mode-ground').className = mode === 'GROUND' ? BADGE_ACTIVE.GROUND : BADGE_INACTIVE;
    $('mon-mode-air').className = mode === 'AIR' ? BADGE_ACTIVE.AIR : BADGE_INACTIVE;
  });
}

// Per-frame: light pressed keys, rotate dial, fill gauges
export function updateInputMonitor(isHeld) {
  keycaps.forEach((el) => el.classList.toggle('active', isHeld(el.dataset.key) || (el.dataset.key === 'ShiftLeft' && isHeld('ShiftRight'))));

  const yaw = ((-deg(state.yaw) % 360) + 360) % 360; // compass heading, 0 = start direction
  const pitch = deg(state.pitch);
  $('mon-needle').setAttribute('transform', `rotate(${yaw})`);
  $('mon-yaw').textContent = `${yaw.toFixed(0)}°`;
  $('mon-pitch').textContent = `${pitch >= 0 ? '+' : ''}${pitch.toFixed(0)}°`;

  const half = deg(CONFIG.camera.pitchLimit);
  const pct = Math.min(Math.abs(pitch) / half, 1) * 50;
  const bar = $('mon-pitch-bar');
  bar.style.left = pitch >= 0 ? '50%' : `${50 - pct}%`;
  bar.style.width = `${pct}%`;

  const { min, max } = CONFIG.depth;
  $('mon-depth-bar').style.width = `${((state.depth - min) / (max - min)) * 100}%`;
  $('mon-depth-val').textContent = `${state.depth.toFixed(1)}m`;
}
