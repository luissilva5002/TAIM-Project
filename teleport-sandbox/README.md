# 3D UI Teleportation Sandbox (framework)

Menu page with two self-contained methods. Each method keeps its own code, so behaviour is identical to the originals.

## Run (needed for Method 1 phone link; also serves Method 2)

    npm install        # first time only (installs ws)
    npm start          # http://localhost:8080

Without Node, static only (no phone relay): `python3 -m http.server 8000` -> http://localhost:8000

## Structure

    index.html                menu (links to both methods)
    css/menu.css              menu styles
    server.js                 static server + WebSocket relay (/ws), port 8080 (unchanged)
    package.json              ws dependency
    shared/back-to-menu.js    MENU link + Esc key, loaded by both methods
    docs/method_1-phone-setup.md   real phone (Flutter) setup and troubleshooting
    methods/
      method_1/               keyboard + phone companion (own index.html, css, js, README)
      method_2/               keyboard only + Input Monitor (own index.html, css, js, README)

## Changes vs the original folders
- Only change inside the methods: one added line in each index.html (`<script src="../../shared/back-to-menu.js">`).
- server.js, remoteControls.js and the Flutter app protocol (ws://HOST:8080/ws?role=phone) are unchanged.
- Method 2 does not open a relay connection (as before).
- Add a future method by dropping a folder in methods/ and a card in index.html.
