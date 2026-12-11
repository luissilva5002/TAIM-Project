# 3D UI Teleportation Sandbox (framework)

Menu page + two methods that share one town, one teleport core and one HUD.
Only the controls (and the side panel) differ between methods.

## Run

    npm install        # first time only (ws is already included)
    npm start          # http://localhost:8080  (static server + phone relay)

Method 2 alone also works with any static server: `python3 -m http.server 8000`.

## Structure

    index.html                    menu
    css/menu.css
    server.js, package.json       static server + WebSocket relay (/ws, port 8080), unchanged
    docs/method_1-phone-setup.md  real phone (Flutter) setup / troubleshooting

    shared/                       EVERYTHING common to both methods
      css/styles.css
      js/
        config.js                 constants, town layout, traffic
        core/state.js, loop.js    state/engine + render loop (loop.frameHooks: per-frame callbacks)
        scene/                    setup, environment, roads, buildings, nature, props, textures, ...
        teleport/                 visualizers, trajectory, execute
        ui/                       hud, modeSwitch (onModeChange), speedOverlay
        back-to-menu.js           MENU link + Esc

    methods/
      method_1/                   keyboard + phone companion
        index.html                HUD + simulated phone + Flutter guide
        js/main.js
        js/input/                 pcControls, companionControls, remoteControls (Flutter relay)
        js/ui/                    panels, phoneSync (slider + mode buttons)
      method_2/                   keyboard only
        index.html                HUD + Input Monitor
        css/monitor.css           keycap styles
        js/main.js
        js/input/keyboardControls.js
        js/ui/                    inputMonitor, panels

Shared modules are imported as `@shared/...` (import map in each index.html).
Shared code never imports from a method; methods plug in through
`onModeChange()` (modeSwitch) and `frameHooks` (loop).

## Method 2 keys
Arrows aim, Shift fine, W/S depth, Space/Enter teleport, G ground, F air, R reset, P monitor,
N day/night (added so Method 2 can use the whole town), Esc menu.
