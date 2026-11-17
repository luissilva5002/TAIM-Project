const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT) || 8080;
const ROOT = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.txt': 'text/plain; charset=utf-8',
};

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';

  const filePath = path.normalize(path.join(ROOT, urlPath));
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not found');
    }
    const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ noServer: true });
const phones = new Set();
const displays = new Set();
let lastState = null;

server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname !== '/ws') {
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => {
    ws.role = url.searchParams.get('role') === 'phone' ? 'phone' : 'display';
    wss.emit('connection', ws, req);
  });
});

function sendTo(set, data) {
  for (const c of set) {
    if (c.readyState === 1) c.send(data);
  }
}

function broadcastPeers() {
  const msg = JSON.stringify({ type: 'PEERS', phones: phones.size, displays: displays.size });
  sendTo(phones, msg);
  sendTo(displays, msg);
}

wss.on('connection', (ws, req) => {
  const set = ws.role === 'phone' ? phones : displays;
  set.add(ws);
  console.log(`[relay] ${ws.role} connected from ${req.socket.remoteAddress} (phones=${phones.size}, displays=${displays.size})`);

  broadcastPeers();
  if (ws.role === 'phone' && lastState) ws.send(lastState);

  ws.on('message', (raw) => {
    const data = raw.toString();
    if (ws.role === 'phone') {
      sendTo(displays, data);
    } else {
      try {
        if (JSON.parse(data).type === 'STATE') lastState = data;
      } catch (_) { /* ignore */ }
      sendTo(phones, data);
    }
  });

  ws.on('close', () => {
    set.delete(ws);
    console.log(`[relay] ${ws.role} left (phones=${phones.size}, displays=${displays.size})`);
    broadcastPeers();
  });

  ws.on('error', (e) => console.log(`[relay] ${ws.role} error: ${e.message}`));
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('\nTeleport sandbox relay running.\n');
  console.log(`  PC browser:        http://localhost:${PORT}`);
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const n of nets[name]) {
      if (n.family === 'IPv4' && !n.internal) {
        console.log(`  Phone app (${name}): ${n.address}:${PORT}`);
      }
    }
  }
  console.log(`  Android emulator:  10.0.2.2:${PORT}\n`);
});