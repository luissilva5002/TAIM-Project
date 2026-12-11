// Method 2 entry: shared town + teleport core, keyboard-only controls and Input Monitor.
// THREE and lucide are globals loaded from CDN <script> tags in index.html.

import { initScene, resizeScene } from '@shared/scene/setup.js';
import { initTeleportVisualizers } from '@shared/teleport/visualizers.js';
import { initSpeedOverlay, resizeSpeedOverlay } from '@shared/ui/speedOverlay.js';
import { animate, frameHooks } from '@shared/core/loop.js';
import { initKeyboardControls, updateKeyboard, isHeld } from './input/keyboardControls.js';
import { initInputMonitor, updateInputMonitor } from './ui/inputMonitor.js';
import { initPanels } from './ui/panels.js';

lucide.createIcons();

initScene(document.getElementById('canvas-container'));
initTeleportVisualizers();
initSpeedOverlay();
initKeyboardControls();
initPanels();
initInputMonitor();

frameHooks.push((dt) => { updateKeyboard(dt); updateInputMonitor(isHeld); });

window.addEventListener('resize', () => {
  resizeScene();
  resizeSpeedOverlay();
});

animate();
