// Procedural textures drawn on <canvas>. No image files are needed,
// so the project still runs from a plain folder.
import { rng, range, chance } from './random.js';

function makeCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function toTexture(canvas, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}

// Copy a texture but give it its own repeat (shares the same image)
export function withRepeat(tex, rx, ry) {
  const t = tex.clone();
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return t;
}

function speckle(ctx, w, h, count, colors, maxSize = 2) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
    const s = 1 + rng() * maxSize;
    ctx.fillRect(rng() * w, rng() * h, s, s);
  }
}

// ---------- ground surfaces ----------

export function grassTexture() {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#4e7a35';
  ctx.fillRect(0, 0, 256, 256);
  speckle(ctx, 256, 256, 5000, ['#5b8b3f', '#44702e', '#679a48', '#3f6829', '#57843a'], 2);
  return toTexture(c);
}

export function asphaltTexture() {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#3b3d40';
  ctx.fillRect(0, 0, 256, 256);
  speckle(ctx, 256, 256, 6000, ['#444649', '#343638', '#4c4e51', '#2f3133'], 1.5);
  return toTexture(c);
}

// One 10 m x 10 m tile of a two-lane road, running along the canvas "v" axis.
export function roadTexture() {
  const [c, ctx] = makeCanvas(256);
  ctx.drawImage(asphaltTexture().image, 0, 0);
  const m = 25.6; // pixels per metre
  // tyre wear
  ctx.fillStyle = 'rgba(20,20,22,0.25)';
  [2.2 - 0.9, 2.2 + 0.5, 7.8 - 0.9, 7.8 + 0.5].forEach((x) => ctx.fillRect(x * m, 0, 0.45 * m, 256));
  // white edge lines
  ctx.fillStyle = '#e8e8e2';
  ctx.fillRect(0.4 * m, 0, 0.15 * m, 256);
  ctx.fillRect(9.45 * m, 0, 0.15 * m, 256);
  // dashed centre line (UK style white dashes)
  ctx.fillRect(4.92 * m, 0, 0.16 * m, 4 * m);
  return toTexture(c);
}

export function zebraTexture() {
  const [c, ctx] = makeCanvas(256, 64);
  ctx.clearRect(0, 0, 256, 64);
  ctx.fillStyle = 'rgba(240,240,235,0.95)';
  for (let x = 6; x < 256; x += 25.6) ctx.fillRect(x, 4, 13, 56);
  return toTexture(c);
}

export function pavingTexture(base = '#a9a59c', line = '#8f8b83') {
  const [c, ctx] = makeCanvas(128);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);
  speckle(ctx, 128, 128, 900, ['#b3afa6', '#9e9a92', '#a2a097'], 1.5);
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  for (let i = 0; i <= 128; i += 32) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
  }
  return toTexture(c);
}

export function gravelRoofTexture() {
  const [c, ctx] = makeCanvas(128);
  ctx.fillStyle = '#6f6d69';
  ctx.fillRect(0, 0, 128, 128);
  speckle(ctx, 128, 128, 2500, ['#7c7a75', '#62605c', '#85827c', '#5a5854'], 1.5);
  return toTexture(c);
}

export function shingleTexture(color = '#5a3a2e') {
  const [c, ctx] = makeCanvas(128);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    const off = (y / 16) % 2 ? 8 : 0;
    for (let x = -16; x < 128; x += 16) {
      ctx.fillStyle = `rgba(0,0,0,${0.08 + rng() * 0.18})`;
      ctx.fillRect(x + off, y, 15, 15);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, y + 14, 128, 2);
  }
  return toTexture(c);
}

export function parkingTexture() {
  // 2.5 m wide stalls, 5 m deep, two rows facing a centre aisle; tile = 10 m x 20 m
  const [c, ctx] = makeCanvas(128, 256);
  ctx.drawImage(asphaltTexture().image, 0, 0, 128, 256);
  ctx.fillStyle = '#e6e6e0';
  const m = 12.8;
  for (let x = 0; x <= 10; x += 2.5) {
    ctx.fillRect(x * m - 1, 0, 2, 5 * m);
    ctx.fillRect(x * m - 1, 15 * m, 2, 5 * m);
  }
  return toTexture(c);
}

export function pitchTexture() {
  // Football pitch 30 x 20 m drawn onto a 32 x 22 m lawn
  const [c, ctx] = makeCanvas(512, 352);
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 ? '#4f8a37' : '#5a9640';
    ctx.fillRect(i * 32, 0, 32, 352);
  }
  ctx.strokeStyle = '#f2f2ee';
  ctx.lineWidth = 4;
  const m = 16;
  ctx.strokeRect(1 * m, 1 * m, 30 * m, 20 * m);
  ctx.beginPath(); ctx.moveTo(16 * m, 1 * m); ctx.lineTo(16 * m, 21 * m); ctx.stroke();
  ctx.beginPath(); ctx.arc(16 * m, 11 * m, 3 * m, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeRect(1 * m, 6 * m, 4 * m, 10 * m);
  ctx.strokeRect(27 * m, 6 * m, 4 * m, 10 * m);
  return toTexture(c);
}

export function radialGlowTexture(inner = 'rgba(255,214,150,0.9)') {
  const [c, ctx] = makeCanvas(128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(0.5, inner.replace(/[\d.]+\)$/, '0.35)'));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function balloonTexture(colors) {
  const [c, ctx] = makeCanvas(256, 64);
  const w = 256 / 8;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(i * w, 0, w, 64);
  }
  return toTexture(c);
}

// ---------- building facades ----------
// Each facade is an 8 x 8 grid of window bays (one bay = 3 m wide, one floor high).
// `map` is the daytime look, `emissiveMap` holds the lit windows for night mode.

const FACADE_STYLES = {
  brick: {
    wall: '#8b4a3a', mortar: true, frame: '#ece7dc', glassTop: '#6d8aa3', glassBottom: '#2c3c4c',
    winW: 0.48, winH: 0.56, lit: 0.45,
  },
  concrete: {
    wall: '#cfc6b3', frame: '#5b5b5b', glassTop: '#7d97ad', glassBottom: '#33414f',
    winW: 0.58, winH: 0.5, lit: 0.4,
  },
  office: {
    wall: '#2e3d4d', frame: '#9fb2c2', glassTop: '#a9c8e0', glassBottom: '#3f5f7d',
    winW: 0.94, winH: 0.72, lit: 0.55, mullion: true,
  },
  modern: {
    wall: '#e9e7e2', frame: '#3a3f45', glassTop: '#56697a', glassBottom: '#1f2a33',
    winW: 0.86, winH: 0.44, lit: 0.45,
  },
};

export const FACADE_NAMES = Object.keys(FACADE_STYLES);

function drawFacade(s) {
  const cell = 64, n = 8;
  const [c, ctx] = makeCanvas(cell * n);
  const [e, ectx] = makeCanvas(cell * n);
  ctx.fillStyle = s.wall;
  ctx.fillRect(0, 0, c.width, c.height);
  speckle(ctx, c.width, c.height, 4000, ['rgba(0,0,0,0.06)', 'rgba(255,255,255,0.05)'], 2);
  if (s.mortar) {
    ctx.fillStyle = 'rgba(230,220,205,0.25)';
    for (let y = 0; y < c.height; y += 4) ctx.fillRect(0, y, c.width, 1);
  }
  ectx.fillStyle = '#000';
  ectx.fillRect(0, 0, e.width, e.height);

  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const w = s.winW * cell, h = s.winH * cell;
      const x = col * cell + (cell - w) / 2;
      const y = row * cell + (cell - h) * 0.45;
      const g = ctx.createLinearGradient(x, y, x + w * 0.3, y + h);
      g.addColorStop(0, s.glassTop);
      g.addColorStop(1, s.glassBottom);
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      // some curtains / blinds for variety
      if (chance(0.25)) {
        ctx.fillStyle = `rgba(${200 + rng() * 50},${190 + rng() * 50},${170 + rng() * 40},0.55)`;
        ctx.fillRect(x, y, w, h * range(0.2, 0.6));
      }
      ctx.strokeStyle = s.frame;
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, w, h);
      if (s.mullion) {
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.stroke();
      } else {
        ctx.fillStyle = s.frame; // sill
        ctx.fillRect(x - 2, y + h, w + 4, 3);
      }
      if (chance(s.lit)) {
        const warm = chance(0.8);
        const b = range(0.55, 1);
        ectx.fillStyle = warm
          ? `rgba(255,${Math.floor(200 * b + 20)},${Math.floor(120 * b)},${b})`
          : `rgba(${Math.floor(170 * b)},${Math.floor(210 * b)},255,${b})`;
        ectx.fillRect(x + 2, y + 2, w - 4, h - 4);
      }
    }
  }
  return { map: toTexture(c), emissiveMap: toTexture(e) };
}

let facadeCache = null;
export function facadeTextures() {
  if (!facadeCache) {
    facadeCache = {};
    for (const [name, s] of Object.entries(FACADE_STYLES)) facadeCache[name] = drawFacade(s);
  }
  return facadeCache;
}

// Ground-floor shop fronts: one 4 m bay per tile, big glass, door and a sign band
let shopCache = null;
export function shopfrontTextures() {
  if (shopCache) return shopCache;
  const signColors = ['#b8322a', '#1f6f8b', '#2f7d3a', '#c28a1c', '#6a3d8f', '#22313f'];
  const n = 6, cw = 64, ch = 64;
  const [c, ctx] = makeCanvas(cw * n, ch);
  const [e, ectx] = makeCanvas(cw * n, ch);
  ectx.fillStyle = '#000';
  ectx.fillRect(0, 0, e.width, e.height);
  for (let i = 0; i < n; i++) {
    const x0 = i * cw;
    ctx.fillStyle = '#d8d2c6';
    ctx.fillRect(x0, 0, cw, ch);
    ctx.fillStyle = signColors[i % signColors.length];
    ctx.fillRect(x0 + 2, 4, cw - 4, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let k = 0; k < 4; k++) ctx.fillRect(x0 + 10 + k * 11, 8, 7, 4); // "lettering"
    const g = ctx.createLinearGradient(x0, 20, x0 + 30, 62);
    g.addColorStop(0, '#9fb7c9');
    g.addColorStop(1, '#2b3944');
    ctx.fillStyle = g;
    ctx.fillRect(x0 + 4, 20, cw - 8, 42);
    ctx.fillStyle = '#3a2a20'; // door
    ctx.fillRect(x0 + cw - 20, 28, 12, 34);
    ctx.strokeStyle = '#2a2a2a';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0 + 4, 20, cw - 8, 42);
    ectx.fillStyle = 'rgba(255,225,170,0.9)';
    ectx.fillRect(x0 + 5, 21, cw - 30, 40);
    ectx.fillStyle = signColors[i % signColors.length];
    ectx.fillRect(x0 + 2, 4, cw - 4, 12);
  }
  shopCache = { map: toTexture(c), emissiveMap: toTexture(e) };
  return shopCache;
}

// House wall: horizontal siding with 3 windows per floor (tile = one floor, whole wall width)
export function houseWallTextures(wall) {
  const [c, ctx] = makeCanvas(256, 64);
  const [e, ectx] = makeCanvas(256, 64);
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let y = 0; y < 64; y += 5) ctx.fillRect(0, y, 256, 1);
  ectx.fillStyle = '#000';
  ectx.fillRect(0, 0, 256, 64);
  [40, 128, 216].forEach((cx) => {
    const g = ctx.createLinearGradient(cx - 14, 16, cx + 14, 48);
    g.addColorStop(0, '#9db6c9');
    g.addColorStop(1, '#30404d');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 14, 16, 28, 30);
    ctx.strokeStyle = '#f4f1ea';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - 14, 16, 28, 30);
    ctx.beginPath(); ctx.moveTo(cx, 16); ctx.lineTo(cx, 46); ctx.stroke();
    if (chance(0.55)) {
      ectx.fillStyle = 'rgba(255,205,130,0.95)';
      ectx.fillRect(cx - 12, 18, 24, 26);
    }
  });
  return { map: toTexture(c), emissiveMap: toTexture(e) };
}
