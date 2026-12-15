(function (root) {
  'use strict';

  function ch(partName, partType, actualMm, targetMm, toleranceMm, opts) {
    const o = opts || {};
    return {
      partName: partName,
      partType: partType || 'pin',
      actualMm: actualMm,
      targetMm: targetMm,
      toleranceMm: toleranceMm,
      timeLimitSec: o.timeLimitSec || 0,
      maxAttempts: o.maxAttempts || 0, // 0 = unlimited retries
      completed: false
    };
  }

  function tok(x, y, lightweight) {
    return {
      x: x,
      y: y,
      spawnX: x,
      spawnY: y,
      r: 11,
      vx: 0,
      vy: 0,
      lightweight: Boolean(lightweight),
      alwaysBlow: false,
      falling: false,
      respawnTimer: 0,
      collected: false
    };
  }

  function buildLevelsData() {
    return [
      // ============================================================
      // LEVEL 1: Volcanic Entrance (Easy) — 3 challenges, 6 tokens
      // ============================================================
      {
        id: 1,
        name: 'Volcanic Entrance',
        difficulty: 'Easy',
        description: 'Learn cave traversal, operate your first vernier caliper, and clear 3 starter components.',
        width: 1780,
        height: 720,
        theme: {
          skyTop: '#140c0e',
          skyBottom: '#2d1512',
          basaltMain: '#382d33',
          basaltTop: '#5b4851',
          accentGlow: '#ff7043',
          machinery: 'torches'
        },
        spawn: { x: 70, y: 510 },
        wind: { enabled: false },
        platforms: [
          { id: 'l1_p1', x: 0, y: 570, w: 380, h: 150, type: 'basalt' },
          { id: 'l1_p2', x: 460, y: 520, w: 230, h: 200, type: 'basalt' },
          { id: 'l1_p3', x: 760, y: 470, w: 300, h: 250, type: 'basalt' },
          { id: 'l1_p4', x: 1130, y: 520, w: 220, h: 200, type: 'basalt' },
          { id: 'l1_p5', x: 1420, y: 470, w: 360, h: 250, type: 'basalt' },
          // Upper token shelf
          { id: 'l1_p6', x: 540, y: 420, w: 150, h: 24, type: 'steel' }
        ],
        lavaZones: [
          { x: 380, y: 650, w: 80, h: 70 },
          { x: 690, y: 650, w: 70, h: 70 },
          { x: 1060, y: 650, w: 70, h: 70 },
          { x: 1350, y: 650, w: 70, h: 70 }
        ],
        vents: [],
        checkpoints: [],
        stations: [
          {
            id: 'l1_s1',
            name: 'Entrance Caliper Bench',
            x: 870,
            y: 406,
            w: 58,
            h: 64,
            assistContact: true,
            challenges: [
              ch('Bronze Gate Pin', 'pin', 10.00, 10.00, 0.20),
              ch('Basalt Hinge Bolt', 'bushing', 14.50, 14.00, 0.20)
            ]
          },
          {
            id: 'l1_s2',
            name: 'Exit Seal Bench',
            x: 1475,
            y: 406,
            w: 58,
            h: 64,
            assistContact: true,
            challenges: [
              ch('Seal Locking Collar', 'collar', 18.20, 18.25, 0.15)
            ]
          }
        ],
        tokens: [
          tok(250, 536, false),
          tok(510, 486, false),
          tok(605, 386, false),
          tok(980, 436, false),
          tok(1230, 486, false),
          tok(1570, 436, false)
        ],
        signposts: [
          { x: 160, y: 525, text: 'A/D Move  •  SPACE Jump' },
          { x: 830, y: 360, text: 'Press E at Caliper Bench' }
        ],
        exitGate: { x: 1675, y: 384, w: 56, h: 86 }
      },

      // ============================================================
      // LEVEL 2: Caliper Workshop (Easy) — 4 challenges, moving lifts
      // ============================================================
      {
        id: 2,
        name: 'Caliper Workshop',
        difficulty: 'Easy',
        description: 'Ride industrial gantry lifts and sort 4 machined parts across the workshop benches.',
        width: 2020,
        height: 720,
        theme: {
          skyTop: '#101218',
          skyBottom: '#281d1b',
          basaltMain: '#33353d',
          basaltTop: '#565a66',
          accentGlow: '#ff9800',
          machinery: 'gears'
        },
        spawn: { x: 65, y: 510 },
        wind: { enabled: false },
        platforms: [
          { id: 'l2_p1', x: 0, y: 570, w: 340, h: 150, type: 'basalt' },
          { id: 'l2_m1', x: 390, y: 530, startX: 390, startY: 530, endX: 540, endY: 530, w: 130, h: 24, speed: 1.1, phase: 0, type: 'moving' },
          { id: 'l2_p2', x: 720, y: 490, w: 320, h: 230, type: 'steel' },
          { id: 'l2_p3', x: 1120, y: 430, w: 220, h: 24, type: 'steel' },
          { id: 'l2_m2', x: 1400, y: 480, startX: 1400, startY: 520, endX: 1400, endY: 360, w: 120, h: 24, speed: 1.25, phase: 1.0, type: 'moving' },
          { id: 'l2_p4', x: 1580, y: 370, w: 440, h: 350, type: 'basalt' }
        ],
        lavaZones: [
          { x: 340, y: 650, w: 380, h: 70 },
          { x: 1040, y: 650, w: 540, h: 70 }
        ],
        vents: [],
        checkpoints: [],
        stations: [
          {
            id: 'l2_s1',
            name: 'Foundry Lathe Bench',
            x: 840,
            y: 426,
            w: 58,
            h: 64,
            assistContact: true,
            challenges: [
              ch('Brass Gear Blank', 'gear', 12.50, 12.50, 0.15),
              ch('Oversized Piston', 'pin', 16.85, 16.50, 0.15)
            ]
          },
          {
            id: 'l2_s2',
            name: 'Assembly Bench',
            x: 1690,
            y: 306,
            w: 58,
            h: 64,
            assistContact: true,
            challenges: [
              ch('Gantry Bushing', 'bushing', 21.10, 21.00, 0.15),
              ch('Undersized Sleeve', 'collar', 8.20, 8.50, 0.15)
            ]
          }
        ],
        tokens: [
          tok(210, 536, false),
          tok(460, 480, false),
          tok(610, 480, false),
          tok(780, 456, false),
          tok(1180, 396, false),
          tok(1280, 396, false),
          tok(1450, 320, false),
          tok(1810, 336, false)
        ],
        signposts: [
          { x: 390, y: 470, text: 'Step onto moving lifts' }
        ],
        exitGate: { x: 1920, y: 284, w: 56, h: 86 }
      },

    ];
  }
  const api = { buildLevelsData };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.MagmaCaliper = root.MagmaCaliper || {};
  root.MagmaCaliper.Levels = api;
})(typeof window !== 'undefined' ? window : globalThis);