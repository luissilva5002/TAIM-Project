// Mission dialogs + per-method completion record.
// While a dialog is open all keyboard input is hidden from the game and teleports are refused
// (see isMissionDialogOpen() in teleport/execute.js). Esc still goes to the menu.

const STORE_PREFIX = 'teleport-sandbox:missions:';
const RESULTS_PREFIX = 'teleport-sandbox:results:';

let overlay = null;

// 'method_1' / 'method_2', taken from the page URL (/methods/method_N/)
export function methodId() {
  const m = window.location.pathname.match(/method_\d+/);
  return m ? m[0] : 'method_unknown';
}

export function markMethodComplete() {
  try { localStorage.setItem(STORE_PREFIX + methodId(), '1'); } catch (e) { /* storage unavailable */ }
}

// Keep every finished run (latest 50) so results can be read later from localStorage
export function saveResults(results) {
  try {
    const key = RESULTS_PREFIX + methodId();
    const runs = JSON.parse(localStorage.getItem(key) || '[]');
    runs.push({ finishedAt: new Date().toISOString(), missions: results });
    localStorage.setItem(key, JSON.stringify(runs.slice(-50)));
  } catch (e) { /* storage unavailable */ }
}

export function downloadCsv(results) {
  const when = new Date().toISOString();
  const lines = ['method,finished_at,marker,outcome,time_s,jumps,distance_m'];
  results.forEach((r) => lines.push([methodId(), when, r.marker, r.outcome, r.timeS.toFixed(1), r.jumps, r.distanceM.toFixed(1)].join(',')));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\n') + '\n'], { type: 'text/csv' }));
  a.download = `${methodId()}-results.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function goToMenu() {
  window.location.href = '../../index.html';
}

export function isMissionDialogOpen() {
  return overlay !== null;
}

// Block game keyboard handlers while the dialog is open (registered first, capture phase)
window.addEventListener('keydown', (e) => {
  if (!overlay || e.code === 'Escape') return;
  e.stopImmediatePropagation();
  if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
    const btns = [...overlay.querySelectorAll('button')];
    const i = btns.indexOf(document.activeElement);
    if (btns.length > 1) btns[(i + (e.code === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length].focus();
    e.preventDefault();
  }
}, true);

// { title, subtitle?, text?, sections?: [{ heading?, rows: [[label, value]] }], accent?, buttons: [{ label, onClick?, keepOpen? }] }
export function showMissionDialog({ title, subtitle, text, sections = [], accent = '#00ff88', buttons }) {
  closeDialog();
  const font = 'font-family:Rajdhani,Inter,sans-serif;';

  overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;background:rgba(3,6,12,.55);';

  const box = document.createElement('div');
  box.style.cssText = `${font}min-width:300px;max-width:min(460px,90vw);padding:26px 30px;border-radius:16px;text-align:center;` +
    `background:rgba(13,20,36,.94);border:1px solid ${accent}80;box-shadow:0 0 36px ${accent}40;color:#e2e8f0;`;

  const h = document.createElement('div');
  h.textContent = title;
  h.style.cssText = `font-size:26px;font-weight:700;letter-spacing:.14em;color:${accent};text-shadow:0 0 12px ${accent}99;`;
  box.appendChild(h);

  if (subtitle) {
    const s = document.createElement('div');
    s.textContent = subtitle;
    s.style.cssText = 'margin-top:14px;font-size:20px;font-weight:700;letter-spacing:.14em;color:#67e8f9;';
    box.appendChild(s);
  }

  sections.forEach((sec) => {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'margin-top:14px;padding:8px 12px;border-radius:10px;background:rgba(255,255,255,.04);text-align:left;font-family:Inter,sans-serif;font-size:14px;';
    if (sec.heading) {
      const hd = document.createElement('div');
      hd.textContent = sec.heading;
      hd.style.cssText = `${font}font-size:13px;font-weight:700;letter-spacing:.14em;color:#94a3b8;margin-bottom:4px;`;
      wrap.appendChild(hd);
    }
    sec.rows.forEach(([k, v]) => {
      const line = document.createElement('div');
      line.style.cssText = 'display:flex;justify-content:space-between;gap:24px;padding:2px 0;color:#cbd5e1;';
      const a = document.createElement('span'); a.textContent = k;
      const b = document.createElement('span'); b.textContent = v; b.style.cssText = 'color:#fff;font-weight:600;';
      line.append(a, b);
      wrap.appendChild(line);
    });
    box.appendChild(wrap);
  });

  const p = document.createElement('div');
  p.textContent = text || '';
  p.style.cssText = `margin:${text ? '14px' : '6px'} 0 22px;font-family:Inter,sans-serif;font-size:15px;line-height:1.5;color:#cbd5e1;`;
  box.appendChild(p);

  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:12px;justify-content:center;';
  buttons.forEach((b, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = b.label;
    btn.style.cssText = `${font}padding:8px 26px;border-radius:10px;font-size:16px;font-weight:700;letter-spacing:.14em;cursor:pointer;` +
      (i === 0
        ? `background:${accent};color:#04120b;border:1px solid ${accent};`
        : 'background:transparent;color:#67e8f9;border:1px solid rgba(0,240,255,.5);');
    btn.addEventListener('click', () => { if (!b.keepOpen) closeDialog(); if (b.onClick) b.onClick(); });
    row.appendChild(btn);
  });
  box.appendChild(row);

  overlay.appendChild(box);
  document.body.appendChild(overlay);
  row.firstChild.focus();
}

function closeDialog() {
  if (!overlay) return;
  overlay.remove();
  overlay = null;
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}
