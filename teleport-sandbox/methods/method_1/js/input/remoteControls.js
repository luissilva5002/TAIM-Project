import { state } from '@shared/core/state.js';
import { executeTeleport } from '@shared/teleport/execute.js';
import { setMode } from '@shared/ui/modeSwitch.js';
import { CONFIG } from '@shared/config.js';

const $ = (id) => document.getElementById(id);

// Browser side of the real Flutter companion app.
// Connects to the relay (server.js) as role=display and applies the phone's
// messages to the same state/actions the simulated phone uses.
//
// Phone -> browser: AIM {x,y} | AIM_DELTA {dyaw,dpitch} | DEPTH {value} | MODE {mode} | TELEPORT
// Browser -> phone: STATE {mode, depth, valid, teleporting, total, ground, air} | PEERS (from relay)

// ---- Tuning ----
const PAD_GAIN = 1.0;          // joystick turn speed multiplier
const GYRO_YAW_SIGN = 1;       // flip to -1 if gyro turns the wrong way (left/right)
const GYRO_PITCH_SIGN = 1;     // flip to -1 if gyro looks the wrong way (up/down)
const DEPTH_MIN = 3;
const DEPTH_MAX = 50;
const RECONNECT_MS = 2000;
const STATE_POLL_MS = 100;
const DEPTH_ECHO_GUARD_MS = 500; // don't echo depth back while the phone slider is moving

export function initRemoteControls() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const url = `${proto}://${location.host}/ws?role=display`;

  let ws = null;
  let padX = 0;
  let padY = 0;
  let lastFrame = performance.now();
  let lastSig = '';
  let lastDepthSent = null;
  let lastRemoteDepthAt = 0;

  const pitchLimit = CONFIG.camera.pitchLimit;
  const padRate = CONFIG.camera.padSensitivity * 60 * PAD_GAIN; // rad/s at full deflection

  const clampPitch = (p) => Math.max(-pitchLimit, Math.min(pitchLimit, p));

  function setChip(text) {
    const chip = $('ws-status-chip');
    if (chip) chip.textContent = text;
  }

  function showPuck() {
    const pad = $('aim-pad');
    const puck = $('aim-puck');
    if (!pad || !puck) return;
    const radius = pad.getBoundingClientRect().width / 2 - 15;
    puck.style.transform = `translate(${padX * radius}px, ${padY * radius}px)`;
  }

  function applyDepth(v) {
    state.depth = Math.max(DEPTH_MIN, Math.min(DEPTH_MAX, v));
    const slider = $('phone-depth-slider');
    const label = $('phone-depth-val');
    if (slider) slider.value = state.depth;
    if (label) label.textContent = `${state.depth.toFixed(1)}m`;
  }

  // Continuous joystick turning, independent of message rate
  function frame(now) {
    const dt = Math.min((now - lastFrame) / 1000, 0.1);
    lastFrame = now;
    if (padX !== 0 || padY !== 0) {
      state.yaw -= padX * padRate * dt;
      state.pitch = clampPitch(state.pitch - padY * padRate * dt);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function onMessage(ev) {
    let m;
    try {
      m = JSON.parse(ev.data);
    } catch {
      return;
    }
    switch (m.type) {
      case 'AIM':
        padX = Math.max(-1, Math.min(1, Number(m.x) || 0));
        padY = Math.max(-1, Math.min(1, Number(m.y) || 0));
        showPuck();
        break;
      case 'AIM_DELTA':
        state.yaw += GYRO_YAW_SIGN * (Number(m.dyaw) || 0);
        state.pitch = clampPitch(state.pitch + GYRO_PITCH_SIGN * (Number(m.dpitch) || 0));
        break;
      case 'DEPTH':
        lastRemoteDepthAt = performance.now();
        applyDepth(Number(m.value));
        break;
      case 'MODE':
        if (m.mode === 'GROUND' || m.mode === 'AIR') setMode(m.mode);
        break;
      case 'TELEPORT':
        executeTeleport();
        break;
      case 'PEERS':
        setChip(m.phones > 0 ? 'REAL PHONE LINKED' : 'SIMULATED LINK');
        break;
    }
  }

  function snapshot() {
    return {
      type: 'STATE',
      mode: state.mode,
      depth: Math.round(state.depth * 10) / 10,
      valid: !!state.isValidTarget,
      teleporting: !!state.isTeleporting,
      total: state.stats.totalJumps,
      ground: state.stats.groundJumps,
      air: state.stats.airJumps,
    };
  }

  function sendState(force = false) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    const s = snapshot();
    const { depth, ...rest } = s;
    const sig = JSON.stringify(rest);
    const depthChanged = depth !== lastDepthSent;
    const depthOk = performance.now() - lastRemoteDepthAt > DEPTH_ECHO_GUARD_MS;

    if (force || sig !== lastSig || (depthChanged && depthOk)) {
      ws.send(JSON.stringify(s));
      lastSig = sig;
      lastDepthSent = depth;
    }
  }

  setInterval(() => sendState(false), STATE_POLL_MS);

  function connect() {
    try {
      ws = new WebSocket(url);
    } catch (e) {
      console.warn('[remote] cannot open WebSocket', e);
      setTimeout(connect, RECONNECT_MS);
      return;
    }

    ws.onopen = () => {
      console.log('[remote] connected to relay', url);
      sendState(true);
    };
    ws.onmessage = onMessage;
    ws.onclose = () => {
      padX = 0;
      padY = 0;
      setChip('SIMULATED LINK');
      setTimeout(connect, RECONNECT_MS);
    };
    ws.onerror = () => ws.close();
  }

  connect();
}
