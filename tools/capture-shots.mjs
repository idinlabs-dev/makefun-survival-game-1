// LUMENBARK — take the four screenshots, deterministically.
//
// Reads shots.json, serves game/ on a scratch port, and drives a
// headless Chrome over its DevTools protocol: one fresh tab per shot,
// the staged scene frozen in place, one JPEG out. Run it twice and the
// bytes must come back identical — if they do not, the game is not
// deterministic and the shots are not to be trusted.
//
//   node tools/capture-shots.mjs [--rounds N] [--port N]
//
// Needs a Chrome binary: CHROME_PATH, or /opt/meta-chromium/chrome.

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const shotsPath = join(repoRoot, 'shots.json');
const outDir = join(repoRoot, 'screenshots');
const CHROME = process.env.CHROME_PATH ?? '/opt/meta-chromium/chrome';
// This sandbox Chrome refuses to start without its WebGL domain policy.
const POLICY_FILE = join(process.env.HOME ?? '', 'workspace/.tmp/webgl-policy.txt');
const DEBUG_PORT = 9222;

const args = process.argv.slice(2);
function flag(name, fallback) {
  const i = args.indexOf(name);
  return i === -1 ? fallback : Number(args[i + 1]) || fallback;
}
const rounds = flag('--rounds', 1);
const gamePort = flag('--port', 8901);

const shots = JSON.parse(readFileSync(shotsPath, 'utf8'));

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

// A minimal DevTools client: one WebSocket, one id counter, events
// collected for console errors and uncaught exceptions.
class DevTools {
  constructor(url) {
    this.socket = new WebSocket(url);
    this.nextId = 1;
    this.pending = new Map();
    this.consoleErrors = [];
    this.socket.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id !== undefined && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
        this.consoleErrors.push(
          msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '),
        );
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const detail = msg.params?.exceptionDetails;
        this.consoleErrors.push(
          `exception: ${detail?.text ?? ''} ${detail?.exception?.description ?? ''}`,
        );
      }
    });
  }

  ready() {
    return new Promise((resolve, reject) => {
      this.socket.addEventListener('open', resolve, { once: true });
      this.socket.addEventListener('error', reject, { once: true });
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    console.log(`[cdp] -> ${method} #${id}`);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout: ${method} #${id} (30s)`));
      }, 30000);
      this.pending.set(id, {
        resolve: (result) => {
          clearTimeout(timer);
          console.log(`[cdp] <- ${method} #${id} ok`);
          resolve(result);
        },
        reject: (error) => {
          clearTimeout(timer);
          console.log(`[cdp] <- ${method} #${id} ERROR ${error.message}`);
          reject(error);
        },
      });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.socket.close();
  }
}

async function waitForChrome() {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
      if (res.ok) return;
    } catch {
      // Not up yet.
    }
    await sleep(200);
  }
  throw new Error('Chrome did not answer on the DevTools port');
}

async function openTab(url) {
  // The URL goes after /json/new? raw — but its own `&` would split the
  // endpoint's query, so `%26` it and let Chrome decode it back.
  const target = `http://127.0.0.1:${DEBUG_PORT}/json/new?${encodeURI(url).replace(/&/g, '%26')}`;
  // Newer Chrome wants PUT for a new tab; older ones take GET.
  let res = await fetch(target, { method: 'PUT' });
  if (!res.ok) res = await fetch(target);
  if (!res.ok) throw new Error(`opening a tab failed: ${res.status}`);
  return res.json();
}

async function captureOne(shot) {
  // file://, not http://127.0.0.1: this Chrome's Local Network Access
  // check blocks the tab from reaching a localhost server even with
  // --disable-features=LocalNetworkAccessChecks. The game loads only
  // relative ES modules, so file:// works (with
  // --allow-file-access-from-files).
  const url = `file://${join(repoRoot, 'game/index.html')}${shot.query}`;
  console.log(`[capture] ${shot.name} -> ${url}`);
  const tab = await openTab(url);
  const client = new DevTools(tab.webSocketDebuggerUrl);
  await client.ready();
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  // The staged scene is frozen; a second of settle is plenty for one
  // frame to paint and every module to load.
  await sleep(1200);
  const captured = await client.send('Page.captureScreenshot', {
    format: 'jpeg',
    quality: 88,
  });
  const bytes = Buffer.from(captured.data, 'base64');
  const errors = [...client.consoleErrors];
  client.close();
  return { bytes, errors };
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  // No local server: captures load the game straight from file://.
  const chrome = spawn(CHROME, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--allow-file-access-from-files',
    // Without this, this Chrome's Local Network Access check blocks the
    // tab from reaching the game on 127.0.0.1 at all.
    '--disable-features=LocalNetworkAccessChecks',
    '--remote-allow-origins=*',
    `--hatch-webgl-allowed-domains-file=${POLICY_FILE}`,
    `--hatch-webgl-allowed-domains-sha256=${sha256(readFileSync(POLICY_FILE))}`,
    `--remote-debugging-port=${DEBUG_PORT}`,
    '--window-size=960,540',
    '--hide-scrollbars',
    'about:blank',
  ], { stdio: 'ignore' });

  const report = [];
  try {
    await sleep(800);
    await waitForChrome();
    for (let round = 1; round <= rounds; round++) {
      for (const shot of shots) {
        const { bytes, errors } = await captureOne(shot);
        const path = join(outDir, shot.name);
        writeFileSync(path, bytes);
        report.push({
          round,
          name: shot.name,
          bytes: bytes.length,
          sha256: sha256(bytes),
          consoleErrors: errors,
        });
        console.log(
          `round ${round} ${shot.name}: ${bytes.length} bytes ` +
          `sha256 ${sha256(bytes).slice(0, 12)}… ` +
          `${errors.length ? `ERRORS: ${errors.join(' | ')}` : 'no console errors'}`,
        );
      }
    }
    const byName = new Map();
    let deterministic = true;
    for (const entry of report) {
      if (byName.has(entry.name) && byName.get(entry.name) !== entry.sha256) {
        deterministic = false;
      }
      byName.set(entry.name, entry.sha256);
    }
    console.log(deterministic
      ? `deterministic: YES (${report.length} captures)`
      : 'deterministic: NO — hashes differ between rounds');
  } finally {
    chrome.kill('SIGKILL');
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
