// Entry point: wires the modules together.
// THREE and lucide are globals loaded from CDN <script> tags in index.html.
import { initRemoteControls } from './input/remoteControls.js';
import { initScene, resizeScene } from '@shared/scene/setup.js';
import { initTeleportVisualizers } from '@shared/teleport/visualizers.js';
import { initPcControls } from './input/pcControls.js';
import { initCompanionControls } from './input/companionControls.js';
import { initPanels } from './ui/panels.js';
import { initPhoneModeButtons } from './ui/phoneSync.js';
import { initSpeedOverlay, resizeSpeedOverlay } from '@shared/ui/speedOverlay.js';
import { animate } from '@shared/core/loop.js';

lucide.createIcons();

initScene(document.getElementById('canvas-container'));
initTeleportVisualizers();
initSpeedOverlay();
initPcControls();
initCompanionControls();
initPanels();
initPhoneModeButtons();
initRemoteControls();

window.addEventListener('resize', () => {
  resizeScene();
  resizeSpeedOverlay();
});

animate();
