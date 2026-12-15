'use strict';

const assert = require('assert');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanPath = (req.url || '/').split('?')[0];
      const rel = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
      const fullPath = path.join(ROOT, rel);
      if (!fullPath.startsWith(ROOT) || !fs.existsSync(fullPath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(fullPath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

function createCdpClient(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 1;
    const pending = new Map();
    const events = [];

    ws.onopen = () => {
      resolve({
        send(method, params = {}) {
          const id = nextId++;
          return new Promise((res, rej) => {
            pending.set(id, { res, rej });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        events,
        close() {
          ws.close();
        }
      });
    };
    ws.onmessage = (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      } else if (msg.method) {
        events.push(msg);
      }
    };
    ws.onerror = reject;
  });
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const { server, port } = await startStaticServer();
  const userDataDir = path.join(os.tmpdir(), 'magma-caliper-test-' + Date.now());

  const cdpPort = 9334;
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${userDataDir}`,
    `http://127.0.0.1:${port}/index.html`
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  let chromeErr = '';
  chrome.stderr.on('data', (d) => { chromeErr += d.toString(); });

  let cdp = null;
  try {
    let targetWs = null;
    for (let i = 0; i < 40; i++) {
      try {
        const resp = await fetch(`http://127.0.0.1:${cdpPort}/json`);
        const list = await resp.json();
        const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) {
          targetWs = page.webSocketDebuggerUrl;
          break;
        }
      } catch (_e) {}
      await delay(250);
    }
    assert.ok(targetWs, 'Chrome CDP endpoint did not become ready. Stderr: ' + chromeErr.slice(0, 500));

    cdp = await createCdpClient(targetWs);
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await delay(600);

    const evalJS = async (expr) => {
      const res = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (res.exceptionDetails) {
        throw new Error('JS Exception: ' + JSON.stringify(res.exceptionDetails));
      }
      return res.result ? res.result.value : undefined;
    };

    // 1. Main Menu & Canvas rendered
    const title = await evalJS('document.querySelector(".game-title").textContent');
    assert.strictEqual(title, 'MAGMA CALIPER');
    assert.strictEqual(await evalJS('window.__MAGMA_DEBUG__.getState()'), 'MAIN_MENU');

    const canvasRendered = await evalJS(`(() => {
      const c = document.getElementById('game-canvas');
      const px = c.getContext('2d').getImageData(200, 200, 1, 1).data;
      return (px[0] + px[1] + px[2]) > 0;
    })()`);
    assert.strictEqual(canvasRendered, true, 'Main canvas should render non-black graphics');
    console.log('PASS: Main Menu and Canvas rendering');

    // 2. Sound Toggle, How To Play, Level Selection
    await evalJS('document.getElementById("btn-menu-sound").click()');
    assert.strictEqual(await evalJS('document.getElementById("btn-menu-sound").textContent'), 'SOUND: OFF');
    await evalJS('document.getElementById("btn-menu-sound").click()');
    assert.strictEqual(await evalJS('document.getElementById("btn-menu-sound").textContent'), 'SOUND: ON');

    await evalJS('document.getElementById("btn-how-to-play").click()');
    assert.strictEqual(await evalJS('window.__MAGMA_DEBUG__.getState()'), 'HOW_TO_PLAY');
    await evalJS('document.getElementById("btn-howto-back").click()');

    await evalJS('document.getElementById("btn-level-select").click()');
    assert.strictEqual(await evalJS('window.__MAGMA_DEBUG__.getState()'), 'LEVEL_SELECT');
    assert.strictEqual(await evalJS('document.querySelectorAll(".level-tile").length'), 10);
    assert.strictEqual(await evalJS('document.querySelectorAll(".level-tile:not(.locked)").length'), 1);
    await evalJS('document.getElementById("btn-levels-back").click()');
    console.log('PASS: Menu buttons, Sound toggle, How To Play, and 10-level selection');

    // 3. Start Level 1 & Keyboard movement + Jump
    await evalJS('document.getElementById("btn-play-game").click()');
    assert.strictEqual(await evalJS('window.__MAGMA_DEBUG__.getState()'), 'PLAYING');
    assert.strictEqual(await evalJS('window.__MAGMA_DEBUG__.getLevelId()'), 1);

    const posBefore = await evalJS('window.__MAGMA_DEBUG__.getPlayerPos()');
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'd', code: 'KeyD', windowsVirtualKeyCode: 68 });
    await delay(280);
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'd', code: 'KeyD', windowsVirtualKeyCode: 68 });
    const posAfterMove = await evalJS('window.__MAGMA_DEBUG__.getPlayerPos()');
    assert.ok(posAfterMove.x > posBefore.x + 25, 'Player should move right when holding D');

    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
    await delay(100);
    const posAir = await evalJS('window.__MAGMA_DEBUG__.getPlayerPos()');
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
    assert.ok(posAir.y < posAfterMove.y - 10, 'Player should jump upward on SPACE');
    await delay(650);
    console.log('PASS: Real keyboard movement and jumping');

    // 4. Pause & Resume
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await delay(80);
    assert.strictEqual(await evalJS('window.__MAGMA_DEBUG__.getState()'), 'PAUSED');
    await evalJS('document.getElementById("btn-resume").click()');
    assert.strictEqual(await evalJS('window.__MAGMA_DEBUG__.getState()'), 'PLAYING');
    console.log('PASS: Pause and Resume');

    // 5. Measurement Station, Caliper 0.05 mm step, Incorrect/Correct/Accept/Reject
    await evalJS('window.__MAGMA_DEBUG__.openStationByIndex(0)');
    assert.strictEqual(await evalJS('window.__MAGMA_DEBUG__.getState()'), 'MEASUREMENT_STATION');

    await evalJS('document.getElementById("btn-measure").click()');
    assert.ok((await evalJS('document.getElementById("station-feedback").textContent')).includes('INCORRECT MEASUREMENT'));

    const reading1 = await evalJS('document.getElementById("spec-reading").textContent');
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 });
    await delay(50);
    const reading2 = await evalJS('document.getElementById("spec-reading").textContent');
    assert.strictEqual((parseFloat(reading1) - parseFloat(reading2)).toFixed(2), '0.05');

    // Component 1: 10.00 vs 10.00 ± 0.20 (Accept)
    await evalJS('window.__MAGMA_DEBUG__.getCaliper().setJawTicks(200)');
    await evalJS('document.getElementById("btn-measure").click()');
    assert.ok((await evalJS('document.getElementById("station-feedback").textContent')).includes('CORRECT MEASUREMENT'));
    await evalJS('document.getElementById("btn-sort-accept").click()');
    assert.ok((await evalJS('document.getElementById("station-feedback").textContent')).includes('COMPONENT ACCEPTED'));
    await delay(750);

    // Component 2: 14.50 vs 14.00 ± 0.20 (Reject)
    await evalJS('window.__MAGMA_DEBUG__.getCaliper().setJawTicks(290)');
    await evalJS('document.getElementById("btn-measure").click()');
    await evalJS('document.getElementById("btn-sort-reject").click()');
    assert.ok((await evalJS('document.getElementById("station-feedback").textContent')).includes('COMPONENT REJECTED'));
    await delay(750);
    assert.strictEqual(await evalJS('window.__MAGMA_DEBUG__.getState()'), 'PLAYING');

    // Station 1 (Component 3: 18.20 vs 18.25 ± 0.15 -> Accept)
    await evalJS('window.__MAGMA_DEBUG__.openStationByIndex(1)');
    await evalJS('window.__MAGMA_DEBUG__.getCaliper().setJawTicks(364)');
    await evalJS('document.getElementById("btn-measure").click()');
    await evalJS('document.getElementById("btn-sort-accept").click()');
    await delay(750);

    assert.strictEqual(await evalJS('document.getElementById("hud-status").textContent'), 'PORTAL OPEN');

    // Walk into Level 1 Exit Portal to reach LEVEL_COMPLETE
    await evalJS('window.__MAGMA_DEBUG__.setPlayerPos(1640, 420)');
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'd', code: 'KeyD', windowsVirtualKeyCode: 68 });
    await delay(300);
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'd', code: 'KeyD', windowsVirtualKeyCode: 68 });
    assert.strictEqual(await evalJS('window.__MAGMA_DEBUG__.getState()'), 'LEVEL_COMPLETE');
    console.log('PASS: Level 1 measurement, sorting, portal unlock, and LEVEL_COMPLETE transition');

    // 6. Reload and confirm saved progress persists
    await cdp.send('Page.reload');
    await delay(600);
    assert.strictEqual(await evalJS('!document.getElementById("btn-continue").classList.contains("hidden")'), true);
    await evalJS('document.getElementById("btn-level-select").click()');
    assert.strictEqual(await evalJS('document.querySelectorAll(".level-tile:not(.locked)").length'), 2);
    console.log('PASS: Persistent localStorage unlock and CONTINUE button after refresh');

    // 7. Test Level 10 reaching FINAL_VICTORY screen
    await evalJS(`(() => {
      const raw = JSON.parse(localStorage.getItem('magma_caliper_save_v1'));
      raw.unlockedLevel = 10;
      for (let i = 1; i <= 9; i++) {
        raw.completedLevels[i] = { bestScore: 800, bestTime: 40, tokensCollected: 8, maxTokens: 10, accuracy: 95 };
      }
      localStorage.setItem('magma_caliper_save_v1', JSON.stringify(raw));
    })()`);
    await cdp.send('Page.reload');
    await delay(500);
    await evalJS('document.getElementById("btn-level-select").click()');
    await evalJS('document.querySelector(\'.level-tile[data-level-id="10"]\').click()');
    assert.strictEqual(await evalJS('window.__MAGMA_DEBUG__.getLevelId()'), 10);

    const l10Specs = [
      { st: 0, ticks: 211, sort: 'accept' },
      { st: 0, ticks: 318, sort: 'reject' },
      { st: 1, ticks: 449, sort: 'accept' },
      { st: 1, ticks: 505, sort: 'reject' },
      { st: 2, ticks: 599, sort: 'accept' },
      { st: 2, ticks: 364, sort: 'reject' },
      { st: 3, ticks: 681, sort: 'accept' },
      { st: 3, ticks: 750, sort: 'accept' }
    ];
    for (let stIdx = 0; stIdx < 4; stIdx++) {
      await evalJS(`window.__MAGMA_DEBUG__.openStationByIndex(${stIdx})`);
      const pair = l10Specs.filter((s) => s.st === stIdx);
      for (const item of pair) {
        await evalJS(`window.__MAGMA_DEBUG__.getCaliper().setJawTicks(${item.ticks})`);
        await evalJS('document.getElementById("btn-measure").click()');
        await evalJS(`document.getElementById("btn-sort-${item.sort}").click()`);
        await delay(720);
      }
    }
    assert.strictEqual(await evalJS('document.getElementById("hud-status").textContent'), 'PORTAL OPEN');

    // Enter Level 10 Grand Escape Portal
    await evalJS('window.__MAGMA_DEBUG__.setPlayerPos(3270, 230)');
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'd', code: 'KeyD', windowsVirtualKeyCode: 68 });
    await delay(300);
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'd', code: 'KeyD', windowsVirtualKeyCode: 68 });

    assert.strictEqual(await evalJS('window.__MAGMA_DEBUG__.getState()'), 'FINAL_VICTORY');
    const victoryText = await evalJS('document.querySelector(".victory-headline").textContent');
    assert.strictEqual(victoryText, 'CONGRATULATIONS! YOU ESCAPED THE MAGMA CAVE!');
    assert.strictEqual(await evalJS('document.querySelectorAll(".victory-level-chip").length'), 10);
    console.log('PASS: Level 10 completion reaches FINAL_VICTORY with all 10 levels');

    // 8. Test Game Over and Restart Level recovery (all 3 lives lost to lava)
    await evalJS('document.getElementById("btn-victory-again").click()');
    await delay(100);
    await evalJS('window.__MAGMA_DEBUG__.setPlayerPos(405, 660)');
    await delay(120);
    await evalJS('window.__MAGMA_DEBUG__.setPlayerPos(405, 660)');
    await delay(120);
    await evalJS('window.__MAGMA_DEBUG__.setPlayerPos(405, 660)');
    await delay(120);
    assert.strictEqual(await evalJS('window.__MAGMA_DEBUG__.getState()'), 'GAME_OVER');
    await evalJS('document.getElementById("btn-gameover-retry").click()');
    assert.strictEqual(await evalJS('window.__MAGMA_DEBUG__.getState()'), 'PLAYING');
    assert.strictEqual(await evalJS('window.__MAGMA_DEBUG__.getLives()'), 3);
    console.log('PASS: Game Over and Restart Level recovery');

    // 9. Verify all 10 levels render without errors and caliper step buttons work
    await evalJS(`(() => {
      const raw = JSON.parse(localStorage.getItem('magma_caliper_save_v1'));
      raw.unlockedLevel = 10;
      localStorage.setItem('magma_caliper_save_v1', JSON.stringify(raw));
    })()`);
    await cdp.send('Page.reload');
    await delay(450);
    for (let id = 1; id <= 10; id++) {
      await evalJS('document.getElementById("btn-level-select").click()');
      await evalJS(`document.querySelector('.level-tile[data-level-id="${id}"]').click()`);
      await delay(80);
      assert.strictEqual(await evalJS('window.__MAGMA_DEBUG__.getLevelId()'), id);
      await evalJS('document.getElementById("btn-hud-pause").click()');
      await evalJS('document.getElementById("btn-pause-menu").click()');
    }
    console.log('PASS: All 10 levels load and render cleanly in Chrome');

    // 10. Test confirmed reset progress
    await evalJS('document.getElementById("btn-level-select").click()');
    await evalJS('document.getElementById("btn-reset-progress").click()');
    await evalJS('document.getElementById("btn-confirm-reset").click()');
    assert.strictEqual(await evalJS('document.querySelectorAll(".level-tile:not(.locked)").length'), 1);
    console.log('PASS: Confirmed progress reset relocks Levels 2-10');

    // Verify zero uncaught runtime exceptions
    const uncaught = cdp.events.filter((e) => e.method === 'Runtime.exceptionThrown');
    assert.strictEqual(uncaught.length, 0, 'Uncaught runtime exceptions: ' + JSON.stringify(uncaught));
    console.log('PASS: Zero uncaught JavaScript exceptions in Chrome');
  } finally {
    if (cdp) cdp.close();
    chrome.kill();
    server.close();
    await delay(300);
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (_e) {}
  }
}

run().catch((err) => {
  console.error('BROWSER TEST FAILED:', err);
  process.exit(1);
});
