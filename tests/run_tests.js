'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const Storage = require(path.join(ROOT, 'js', 'storage.js'));
const Physics = require(path.join(ROOT, 'js', 'physics.js'));
const PlayerMod = require(path.join(ROOT, 'js', 'player.js'));
const Caliper = require(path.join(ROOT, 'js', 'caliper.js'));
const Levels = require(path.join(ROOT, 'js', 'levels.js'));

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('PASS:', name);
  } catch (err) {
    failed++;
    console.error('FAIL:', name, '-', err.message);
  }
}

// 1. Project file completeness
test('All required project files exist', () => {
  const required = [
    'index.html',
    'style.css',
    'js/main.js',
    'js/player.js',
    'js/physics.js',
    'js/caliper.js',
    'js/levels.js',
    'js/ui.js',
    'js/audio.js',
    'js/storage.js'
  ];
  required.forEach((rel) => {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), 'Missing ' + rel);
  });
});

// 2. Vernier Caliper math & tolerance tests
test('Caliper 0.05 mm increment precision and tick conversion', () => {
  assert.strictEqual(Caliper.ticksToMm(Caliper.mmToTicks(12.50)), 12.5);
  assert.strictEqual(Caliper.formatMm(12.50), '12.50');
  assert.strictEqual(Caliper.formatMm(0.05), '0.05');
  assert.strictEqual(Caliper.ticksToMm(251), 12.55);
  assert.strictEqual(Caliper.ticksToMm(250 + 1), 12.55);
  // Boundary clamping
  assert.strictEqual(Caliper.ticksToMm(-10), 0);
  assert.strictEqual(Caliper.ticksToMm(9999), Caliper.MAX_MM);
});

test('Tolerance calculation matches specification (12.50 ± 0.10 mm)', () => {
  const okCenter = Caliper.evaluateTolerance(12.50, 12.50, 0.10);
  assert.strictEqual(okCenter.inTolerance, true);
  assert.strictEqual(okCenter.minMm, 12.4);
  assert.strictEqual(okCenter.maxMm, 12.6);

  assert.strictEqual(Caliper.evaluateTolerance(12.40, 12.50, 0.10).inTolerance, true);
  assert.strictEqual(Caliper.evaluateTolerance(12.60, 12.50, 0.10).inTolerance, true);
  assert.strictEqual(Caliper.evaluateTolerance(12.35, 12.50, 0.10).inTolerance, false);
  assert.strictEqual(Caliper.evaluateTolerance(12.65, 12.50, 0.10).inTolerance, false);
  assert.strictEqual(Caliper.evaluateTolerance(12.75, 12.50, 0.10).inTolerance, false);
});

test('Measurement and sorting feedback states', () => {
  const goodM = Caliper.evaluateMeasurement(Caliper.mmToTicks(12.50), 12.50, 0);
  assert.strictEqual(goodM.correct, true);
  assert.strictEqual(goodM.status, 'CORRECT MEASUREMENT');

  const badM = Caliper.evaluateMeasurement(Caliper.mmToTicks(13.00), 12.50, 0);
  assert.strictEqual(badM.correct, false);
  assert.strictEqual(badM.status, 'INCORRECT MEASUREMENT');

  const chAccept = { actualMm: 12.50, targetMm: 12.50, toleranceMm: 0.10 };
  assert.strictEqual(Caliper.evaluateSort('accept', chAccept).status, 'COMPONENT ACCEPTED');
  assert.strictEqual(Caliper.evaluateSort('reject', chAccept).correct, false);

  const chReject = { actualMm: 12.75, targetMm: 12.50, toleranceMm: 0.10 };
  assert.strictEqual(Caliper.evaluateSort('reject', chReject).status, 'COMPONENT REJECTED');
  assert.strictEqual(Caliper.evaluateSort('accept', chReject).correct, false);
});

// 3. Physics, player, moving platforms, hazards
test('Player gravity, solid platform collision, and no pass-through', () => {
  const level = {
    width: 1000,
    height: 720,
    platforms: [{ id: 'p1', x: 0, y: 500, w: 400, h: 100, type: 'basalt' }]
  };
  const p = PlayerMod.createPlayer(50, 440);
  const input = { left: false, right: false, jumpHeld: false, jumpPressed: false };
  for (let i = 0; i < 60; i++) {
    PlayerMod.updatePlayer(p, input, level, { active: false, forceX: 0 }, 1 / 60);
  }
  assert.strictEqual(p.onGround, true);
  assert.strictEqual(p.y + p.h, 500);
});

test('Player jump physics and moving platform carrying', () => {
  const plat = { id: 'm1', x: 100, y: 500, startX: 100, startY: 500, endX: 300, endY: 500, w: 120, h: 24, speed: 2, phase: 0, type: 'moving' };
  const level = { width: 1000, height: 720, platforms: [plat] };
  const p = PlayerMod.createPlayer(130, 458);
  const input = { left: false, right: false, jumpHeld: false, jumpPressed: false };
  p.onGround = true;
  p.standingPlatform = plat;

  const startX = p.x;
  let elapsed = 0;
  for (let i = 0; i < 30; i++) {
    elapsed += 1 / 60;
    Physics.updatePlatforms(level.platforms, 1 / 60, elapsed);
    PlayerMod.updatePlayer(p, input, level, { active: false, forceX: 0 }, 1 / 60);
  }
  assert.ok(p.x > startX + 20, 'Player should be carried horizontally by moving platform');

  // Test jump launches upwards
  input.jumpPressed = true;
  input.jumpHeld = true;
  const res = PlayerMod.updatePlayer(p, input, level, { active: false, forceX: 0 }, 1 / 60);
  assert.strictEqual(res.jumped, true);
  assert.ok(p.vy < -500);
});

test('Crusted platform cracks, disappears, and respawns', () => {
  const crust = { id: 'c1', x: 0, y: 500, w: 100, h: 20, type: 'crusted', crackDelay: 0.5, respawnDelay: 0.5 };
  const level = { width: 500, height: 720, platforms: [crust] };
  const p = PlayerMod.createPlayer(20, 450);
  const input = { left: false, right: false, jumpHeld: false, jumpPressed: false };

  for (let i = 0; i < 20; i++) {
    Physics.updatePlatforms(level.platforms, 1 / 60, i / 60);
    PlayerMod.updatePlayer(p, input, level, { active: false, forceX: 0 }, 1 / 60);
  }
  assert.strictEqual(crust.crustState, 'cracking');

  for (let i = 0; i < 35; i++) {
    Physics.updatePlatforms(level.platforms, 1 / 60, 1 + i / 60);
  }
  assert.strictEqual(crust.crustState, 'gone');
  assert.strictEqual(Physics.isPlatformSolid(crust), false);

  for (let i = 0; i < 35; i++) {
    Physics.updatePlatforms(level.platforms, 1 / 60, 2 + i / 60);
  }
  assert.strictEqual(crust.crustState, 'solid');
  assert.strictEqual(Physics.isPlatformSolid(crust), true);
});

test('Lava detection, vent cycles, and wind force on lightweight tokens', () => {
  const lava = [{ x: 200, y: 600, w: 100, h: 50 }];
  assert.strictEqual(Physics.checkLavaCollision({ x: 220, y: 570, w: 28, h: 42 }, lava, 720), true);
  assert.strictEqual(Physics.checkLavaCollision({ x: 50, y: 500, w: 28, h: 42 }, lava, 720), false);

  const vent = { x: 100, y: 400, w: 36, h: 20, dir: 'up', cycleDuration: 4, warnDuration: 1, activeDuration: 1, phaseOffset: 0, flameLength: 100 };
  assert.strictEqual(Physics.getVentState(vent, 0.5).state, 'idle');
  assert.strictEqual(Physics.getVentState(vent, 2.5).state, 'warning');
  assert.strictEqual(Physics.getVentState(vent, 3.5).state, 'active');
  const plume = Physics.getVentPlumeRect(vent);
  assert.strictEqual(plume.y, 300);

  const token = { x: 100, y: 470, spawnX: 100, spawnY: 470, r: 11, vx: 0, vy: 0, lightweight: true, alwaysBlow: true, collected: false, respawnTimer: 0 };
  const plats = [{ id: 'p', x: 50, y: 496, w: 150, h: 40, type: 'basalt' }];
  const wind = { active: true, forceX: 200, dir: 1, intensity: 1 };
  Physics.updateTokens([token], plats, [], wind, { x: 100, y: 450, w: 28, h: 42 }, 0.25, 800, 720);
  assert.ok(token.x > 100, 'Wind should physically push lightweight token');
});

// 4. Storage & Level Unlocking
test('Storage unlocking, scoring, sound preference, and confirmed reset', () => {
  const mem = {};
  const mockLS = {
    getItem: (k) => (k in mem ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); }
  };
  const sm = Storage.createStorageManager(mockLS);
  assert.strictEqual(sm.isLevelUnlocked(1), true);
  assert.strictEqual(sm.isLevelUnlocked(2), false);
  assert.strictEqual(sm.hasSavedProgress(), false);

  sm.recordLevelCompletion(1, { score: 450, timeSec: 42.3, tokensCollected: 5, maxTokens: 6, accuracy: 90 });
  assert.strictEqual(sm.isLevelUnlocked(2), true);
  assert.strictEqual(sm.isLevelCompleted(1), true);
  assert.strictEqual(sm.hasSavedProgress(), true);

  // Reload from backend
  const sm2 = Storage.createStorageManager(mockLS);
  assert.strictEqual(sm2.isLevelUnlocked(2), true);
  assert.strictEqual(sm2.getTotals().totalScore, 450);
  assert.strictEqual(sm2.getTotals().totalTokens, 5);

  sm2.setSoundEnabled(false);
  assert.strictEqual(sm2.getState().soundEnabled, false);

  sm2.resetProgress();
  assert.strictEqual(sm2.isLevelUnlocked(1), true);
  assert.strictEqual(sm2.isLevelUnlocked(2), false);
  assert.strictEqual(sm2.getTotals().totalScore, 0);
  assert.strictEqual(sm2.getState().soundEnabled, false);
});

// 5. All 10 Levels validation & geometry/reachability audit
test('All 10 levels validate cleanly with exact challenge counts and reachable geometry', () => {
  const validation = Levels.validateAllLevels();
  assert.strictEqual(validation.valid, true, 'Validation errors: ' + validation.errors.join('; '));
  assert.strictEqual(validation.levelCount, 10);

  const levels = Levels.buildLevelsData();
  levels.forEach((lvl) => {
    // Check spawn rests cleanly above a solid platform
    const spawnSupport = lvl.platforms.some((p) =>
      lvl.spawn.x + 14 >= p.x && lvl.spawn.x + 14 <= p.x + p.w && p.y >= lvl.spawn.y + 42 && p.y <= lvl.spawn.y + 80
    );
    assert.ok(spawnSupport, `Level ${lvl.id} spawn (${lvl.spawn.x},${lvl.spawn.y}) has no nearby floor below`);

    // Check every station sits on a platform
    lvl.stations.forEach((st) => {
      const onPlat = lvl.platforms.some((p) =>
        st.x >= p.x - 5 && st.x + st.w <= p.x + p.w + 5 && Math.abs((st.y + st.h) - p.y) <= 2
      );
      assert.ok(onPlat, `Level ${lvl.id} station ${st.id} is floating off platform`);
    });

    // Check exit gate sits on a platform
    const gateOnPlat = lvl.platforms.some((p) =>
      lvl.exitGate.x >= p.x - 5 && lvl.exitGate.x + lvl.exitGate.w <= p.x + p.w + 5 &&
      Math.abs((lvl.exitGate.y + lvl.exitGate.h) - p.y) <= 2
    );
    assert.ok(gateOnPlat, `Level ${lvl.id} exitGate is floating off platform`);

    // Check tokens are not embedded inside static platforms
    lvl.tokens.forEach((t, idx) => {
      const box = { x: t.x + 2, y: t.y + 2, w: t.r * 2 - 4, h: t.r * 2 - 4 };
      const inside = lvl.platforms.some((p) => p.type !== 'moving' && Physics.rectsOverlap(box, p));
      assert.ok(!inside, `Level ${lvl.id} token #${idx} overlaps solid platform`);
    });

    // Check jump step-ups: every platform should be reachable within max jump height (~115 px)
    // from at least one lower/adjacent platform or moving platform
    const maxStepUp = 110;
    const maxGap = 190;
    lvl.platforms.forEach((p) => {
      if (p.id === lvl.platforms[0].id) return;
      const pTop = p.type === 'moving' ? Math.min(p.startY, p.endY) : p.y;
      const pLeft = p.type === 'moving' ? Math.min(p.startX, p.endX) : p.x;
      const pRight = (p.type === 'moving' ? Math.max(p.startX, p.endX) : p.x) + p.w;

      const reachableFromNeighbor = lvl.platforms.some((other) => {
        if (other.id === p.id) return false;
        const oTop = other.type === 'moving' ? Math.min(other.startY, other.endY) : other.y;
        const oLeft = other.type === 'moving' ? Math.min(other.startX, other.endX) : other.x;
        const oRight = (other.type === 'moving' ? Math.max(other.startX, other.endX) : other.x) + other.w;
        const horizGap = Math.max(0, pLeft - oRight, oLeft - pRight);
        const stepUp = oTop - pTop; // positive if p is higher than other
        return horizGap <= maxGap && stepUp <= maxStepUp;
      });
      assert.ok(reachableFromNeighbor, `Level ${lvl.id} platform ${p.id} may be unreachable`);
    });
  });
});

console.log(`\nTest Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
