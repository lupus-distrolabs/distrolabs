const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const URL_FILE = path.join(DATA_DIR, 'public-url.txt');
const LOG_FILE = path.join(DATA_DIR, 'autostart.log');

fs.mkdirSync(DATA_DIR, { recursive: true });

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  fs.appendFileSync(LOG_FILE, line, 'utf8');
}

log('=== Starting Distrolabs Auto-Start (Local + Public) ===');

// 1. Start Local Server (http://localhost:3000)
const serverProc = spawn(process.execPath, [path.join(ROOT, 'src', 'server.js')], {
  cwd: ROOT,
  windowsHide: true,
  stdio: ['ignore', 'pipe', 'pipe'],
});

serverProc.stdout.on('data', (d) => log('[server] ' + d.toString().trim()));
serverProc.stderr.on('data', (d) => log('[server:err] ' + d.toString().trim()));

// 2. Start Public HTTPS Tunnel (Cloudflare Tunnel) after 2s
setTimeout(() => {
  const tunnelProc = spawn('npx.cmd', ['--yes', 'cloudflared', 'tunnel', '--url', 'http://localhost:3000'], {
    cwd: ROOT,
    shell: true,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const checkUrl = (chunk) => {
    const text = chunk.toString();
    const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
    if (match) {
      fs.writeFileSync(URL_FILE, match[0] + '\n', 'utf8');
      log('PUBLIC URL READY: ' + match[0]);
    }
  };

  tunnelProc.stdout.on('data', checkUrl);
  tunnelProc.stderr.on('data', checkUrl);
}, 2000);
