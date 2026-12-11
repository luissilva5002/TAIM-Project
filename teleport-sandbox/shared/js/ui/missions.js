// Mission dialogs + per-method completion record.
// While a dialog is open all keyboard input is hidden from the game and teleports are refused
// (see isMissionDialogOpen() in teleport/execute.js). Esc still goes to the menu.

const STORE_PREFIX = 'teleport-sandbox:missions:';

let overlay = null;

// 'method_1' / 'method_2', taken from the page URL (/methods/method_N/)
function methodId() {
  const m = window.location.pathname.match(/method_\d+/);
  return m ? m[0] : 'method_unknown';
}

export function markMethodComplete() {
  try { localStorage.setItem(STORE_PREFIX + methodId(), '1'); } catch (e) { /* storage unavailable */ }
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

// { title, subtitle?, text, buttons: [{ label, onClick? }] }
export function showMissionDialog({ title, subtitle, text, buttons }) {
  closeDialog();
  const font = 'font-family:Rajdhani,Inter,sans-serif;';

  overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;background:rgba(3,6,12,.55);';

  const box = document.createElement('div');
  box.style.cssText = `${font}min-width:300px;max-width:min(460px,90vw);padding:26px 30px;border-radius:16px;text-align:center;` +
    'background:rgba(13,20,36,.94);border:1px solid rgba(0,255,136,.5);box-shadow:0 0 36px rgba(0,255,136,.25);color:#e2e8f0;';

  const h = document.createElement('div');
  h.textContent = title;
  h.style.cssText = 'font-size:26px;font-weight:700;letter-spacing:.14em;color:#00ff88;text-shadow:0 0 12px rgba(0,255,136,.6);';
  box.appendChild(h);

  if (subtitle) {
    const s = document.createElement('div');
    s.textContent = subtitle;
    s.style.cssText = 'margin-top:14px;font-size:20px;font-weight:700;letter-spacing:.14em;color:#67e8f9;';
    box.appendChild(s);
  }

  const p = document.createElement('div');
  p.textContent = text;
  p.style.cssText = 'margin:12px 0 22px;font-family:Inter,sans-serif;font-size:15px;line-height:1.5;color:#cbd5e1;';
  box.appendChild(p);

  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:12px;justify-content:center;';
  buttons.forEach((b, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = b.label;
    btn.style.cssText = `${font}padding:8px 26px;border-radius:10px;font-size:16px;font-weight:700;letter-spacing:.14em;cursor:pointer;` +
      (i === 0
        ? 'background:#00ff88;color:#04120b;border:1px solid #00ff88;'
        : 'background:transparent;color:#67e8f9;border:1px solid rgba(0,240,255,.5);');
    btn.addEventListener('click', () => { closeDialog(); if (b.onClick) b.onClick(); });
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
