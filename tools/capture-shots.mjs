// Capture the 4 deterministic ?shot= screenshots with headless Chrome.
// Usage: node tools/capture-shots.mjs [--out screenshots] [--rounds 2]
// Re-runnable: same seed => same frame, byte-identical across runs.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const puppeteer = require('/home/hatch/workspace/js-live-recording/node_modules/puppeteer-core');

const ROOT = new URL('..', import.meta.url).pathname;
const GAME = join(ROOT, 'game', 'index.html');
const SHOTS = JSON.parse(readFileSync(join(ROOT, 'shots.json'), 'utf8'));

const args = process.argv.slice(2);
const outDir = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(ROOT, 'screenshots');
const rounds = Number(args.includes('--rounds') ? args[args.indexOf('--rounds') + 1] : 2);
mkdirSync(outDir, { recursive: true });
const tmpDir = '/tmp/lumenbark-shots-run2';
mkdirSync(tmpDir, { recursive: true });

const POLICY = '/home/hatch/workspace/js-live-recording/webgl-policy-roblox.txt';
const POLICY_SHA = 'e638bfbaee865a22f06bf0712dad5c0b36e7d4e2cd8f49ef22f0fa05b3d4011c';

const browser = await puppeteer.launch({
  executablePath: '/opt/meta-chromium/chrome',
  headless: true,
  args: [
    '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu',
    '--allow-file-access-from-files',
    `--hatch-webgl-allowed-domains-file=${POLICY}`,
    `--hatch-webgl-allowed-domains-sha256=${POLICY_SHA}`,
    '--force-device-scale-factor=1',
  ],
  defaultViewport: { width: 1024, height: 576, deviceScaleFactor: 1 },
});

const sha = (buf) => createHash('sha256').update(buf).digest('hex');

for (const shot of SHOTS) {
  const hashes = [];
  for (let r = 0; r < rounds; r += 1) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1024, height: 576, deviceScaleFactor: 1 });
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (req) => errors.push(`requestfailed: ${req.url()} ${req.failure()?.errorText}`));
    const url = `file://${GAME}${shot.query}`;
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    await page.waitForFunction('window.__shotReady === true', { timeout: 15000 });
    const buf = await page.screenshot({ type: 'jpeg', quality: 90 });
    const dest = r === 0 ? join(outDir, shot.name) : join(tmpDir, shot.name);
    writeFileSync(dest, buf);
    hashes.push(sha(buf));
    console.log(`${shot.name} round ${r + 1}: ${buf.length} bytes sha256=${hashes[r]} errors=${JSON.stringify(errors)}`);
    await page.close();
  }
  console.log(`${shot.name} deterministic: ${hashes.every((h) => h === hashes[0]) ? 'YES' : 'NO'} (${hashes.join(' vs ')})`);
}
await browser.close();
console.log('CAPTURE DONE');
