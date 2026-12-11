import { state } from '@shared/core/state.js';
import { onModeChange } from '@shared/ui/modeSwitch.js';

const $ = (id) => document.getElementById(id);

// Keep the phone slider + readout in sync with state.depth
export function syncDepthUI() {
  $('phone-depth-slider').value = state.depth;
  $('phone-depth-val').textContent = `${state.depth.toFixed(1)}m`;
}

// Phone mode buttons (GROUND / AIR segmented control)
const BTN_BASE = 'flex-1 py-1.5 rounded-lg text-xs font-tech font-bold transition';
const BTN_INACTIVE = `${BTN_BASE} text-slate-400 hover:text-white`;
const ACTIVE = {
  GROUND: `${BTN_BASE} bg-cyan-500 text-slate-950 shadow-[0_0_10px_rgba(0,240,255,0.4)]`,
  AIR: `${BTN_BASE} bg-magenta-500 text-white bg-pink-600 shadow-[0_0_10px_rgba(255,0,127,0.4)]`,
};

export function initPhoneModeButtons() {
  onModeChange((mode) => {
    $('phone-btn-ground').className = mode === 'GROUND' ? ACTIVE.GROUND : BTN_INACTIVE;
    $('phone-btn-air').className = mode === 'AIR' ? ACTIVE.AIR : BTN_INACTIVE;
  });
}
