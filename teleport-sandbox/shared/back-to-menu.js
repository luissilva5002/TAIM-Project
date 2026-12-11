// Shared helper loaded by both methods: small "Menu" link + Esc key to return to the menu.
// Does not touch any method code or state. Esc is not used by either method.
(function () {
  const MENU_URL = '../../index.html';

  const a = document.createElement('a');
  a.href = MENU_URL;
  a.textContent = '← MENU (Esc)';
  a.style.cssText = [
    'position:fixed', 'left:12px', 'bottom:12px', 'z-index:60',
    'font:600 12px Rajdhani,Inter,sans-serif', 'letter-spacing:.12em',
    'color:#67e8f9', 'text-decoration:none', 'padding:6px 10px',
    'border-radius:8px', 'background:rgba(13,20,36,.75)',
    'border:1px solid rgba(0,240,255,.25)', 'pointer-events:auto',
  ].join(';');
  document.body.appendChild(a);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') window.location.href = MENU_URL;
  });
})();
