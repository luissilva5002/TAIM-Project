import { CONFIG } from '../config.js';
import { state } from '../core/state.js';
import { executeTeleport } from '../teleport/execute.js';
import { setMode } from '../ui/modeSwitch.js';
import { syncDepthUI } from '../ui/hud.js';
import { resetCamera, toggleTimeOfDay } from '../scene/setup.js';

const { min, max, keyStep } = CONFIG.depth;
const clampDepth = (d) => Math.max(min, Math.min(max, d));

// Version 1: keyboard only here (mouse drag / wheel navigation removed). Keys for depth, Space/keys for actions
export function initPcControls() {
  window.addEventListener('keydown', (e) => {
    switch (e.code) {
      case 'Space': e.preventDefault(); executeTeleport(); break;
      case 'KeyG': setMode('GROUND'); break;
      case 'KeyF': setMode('AIR'); break;
      case 'KeyR': resetCamera(); break;
      case 'KeyN': toggleTimeOfDay(); break;
      case 'KeyP': document.getElementById('btn-toggle-phone').click(); break; // show/hide the phone emulator
      case 'ArrowUp':
      case 'KeyW': state.depth = clampDepth(state.depth + keyStep); syncDepthUI(); break;
      case 'ArrowDown':
      case 'KeyS': state.depth = clampDepth(state.depth - keyStep); syncDepthUI(); break;
    }
  });
}
