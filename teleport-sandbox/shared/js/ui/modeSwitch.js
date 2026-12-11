import { state } from '../core/state.js';

const $ = (id) => document.getElementById(id);

// Methods subscribe to update their own mode buttons/badges
const listeners = [];
export const onModeChange = (fn) => listeners.push(fn);

const MODES = {
  GROUND: {
    hudText: 'GROUND ARC MODE',
    hudTextClass: 'font-tech text-lg font-bold text-cyan-300',
    icon: 'arrow-down-to-dot',
    iconClass: 'text-cyan-400 w-6 h-6',
    title: 'Ground Parabola Arc',
    desc: 'Projects a dynamic parabolic trajectory curve to ground surfaces. Land safely on terrain or elevated platforms.',
  },
  AIR: {
    hudText: 'AIR FLIGHT MODE',
    hudTextClass: 'font-tech text-lg font-bold text-pink-400',
    icon: 'plane-takeoff',
    iconClass: 'text-pink-400 w-6 h-6',
    title: 'Air Flight Vector Mode',
    desc: 'Projects a linear forward laser ending in a volumetric ghost avatar. Teleport freely into 3D airspace at variable altitude.',
  },
};

export function setMode(newMode) {
  state.mode = newMode;
  const m = MODES[newMode];

  listeners.forEach((fn) => fn(newMode));

  const hudText = $('hud-mode-text');
  hudText.textContent = m.hudText;
  hudText.className = m.hudTextClass;

  const icon = $('mode-icon-hud');
  icon.setAttribute('data-lucide', m.icon);
  icon.className = m.iconClass;

  $('mode-info-title').textContent = m.title;
  $('mode-info-desc').textContent = m.desc;

  lucide.createIcons();
}
