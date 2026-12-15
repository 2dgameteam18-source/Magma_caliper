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

      // ============================================================
      // LEVEL 3: Lava Bridge (Easy-Medium) — 4 challenges, 3 moving platforms
      // ============================================================
      {
        id: 3,
        name: 'Lava Bridge',
        difficulty: 'Easy-Medium',
        description: 'Cross the shattered magma bridge piers and verify 4 structural measurements.',
        width: 2260,
        height: 720,
        theme: {
          skyTop: '#1a0a09',
          skyBottom: '#3c140d',
          basaltMain: '#3e2929',
          basaltTop: '#664343',
          accentGlow: '#ff5722',
          machinery: 'pipes'
        },
        spawn: { x: 60, y: 480 },
        wind: { enabled: false },
        platforms: [
          { id: 'l3_p1', x: 0, y: 540, w: 280, h: 180, type: 'basalt' },
          { id: 'l3_p2', x: 380, y: 480, w: 160, h: 240, type: 'bridge' },
          { id: 'l3_m1', x: 600, y: 460, startX: 600, startY: 460, endX: 770, endY: 410, w: 115, h: 24, speed: 1.35, phase: 0, type: 'moving' },
          { id: 'l3_p3', x: 940, y: 410, w: 250, h: 310, type: 'bridge' },
          { id: 'l3_m2', x: 1250, y: 430, startX: 1250, startY: 460, endX: 1410, endY: 460, w: 110, h: 24, speed: 1.5, phase: 1.2, type: 'moving' },
          { id: 'l3_p4', x: 1580, y: 450, w: 220, h: 270, type: 'bridge' },
          { id: 'l3_m3', x: 1850, y: 430, startX: 1850, startY: 460, endX: 1850, endY: 320, w: 100, h: 24, speed: 1.4, phase: 0.4, type: 'moving' },
          { id: 'l3_p5', x: 2010, y: 340, w: 250, h: 380, type: 'basalt' },
          // High challenge alcove
          { id: 'l3_p6', x: 430, y: 350, w: 110, h: 22, type: 'steel' }
        ],
        lavaZones: [
          { x: 280, y: 645, w: 100, h: 75 },
          { x: 540, y: 645, w: 400, h: 75 },
          { x: 1190, y: 645, w: 390, h: 75 },
          { x: 1800, y: 645, w: 210, h: 75 }
        ],
        vents: [],
        checkpoints: [
          { id: 'l3_cp1', x: 980, y: 354, w: 32, h: 56, activated: false }
        ],
        stations: [
          {
            id: 'l3_s1',
            name: 'West Pier Inspection',
            x: 1060,
            y: 346,
            w: 58,
            h: 64,
            assistContact: true,
            challenges: [
              ch('Bridge Tie Rod', 'pin', 19.35, 19.30, 0.10),
              ch('Cracked Rivet Flange', 'flange', 15.80, 15.50, 0.15)
            ]
          },
          {
            id: 'l3_s2',
            name: 'Mid-Span Station',
            x: 1660,
            y: 386,
            w: 58,
            h: 64,
            assistContact: false,
            challenges: [
              ch('Anchor Bolt', 'pin', 23.00, 23.05, 0.10)
            ]
          },
          {
            id: 'l3_s3',
            name: 'East Gate Station',
            x: 2045,
            y: 276,
            w: 58,
            h: 64,
            assistContact: false,
            challenges: [
              ch('Gate Actuator Gear', 'gear', 26.40, 26.00, 0.15)
            ]
          }
        ],
        tokens: [
          tok(180, 506, false),
          tok(470, 316, false),
          tok(720, 390, false),
          tok(1010, 376, false),
          tok(1340, 410, false),
          tok(1615, 416, false),
          tok(1890, 275, false),
          tok(2120, 306, false)
        ],
        exitGate: { x: 2165, y: 254, w: 56, h: 86 }
      },

      // ============================================================
      // LEVEL 4: Basalt Factory (Medium) — 5 challenges, timed sorting
      // ============================================================
      {
        id: 4,
        name: 'Basalt Factory',
        difficulty: 'Medium',
        description: 'Operate automated foundry lines with 5 timed precision checks (±0.10 mm).',
        width: 2420,
        height: 760,
        theme: {
          skyTop: '#0d1014',
          skyBottom: '#231a1f',
          basaltMain: '#2d313a',
          basaltTop: '#4e5563',
          accentGlow: '#ffb300',
          machinery: 'pistons'
        },
        spawn: { x: 65, y: 540 },
        wind: { enabled: false },
        platforms: [
          { id: 'l4_p1', x: 0, y: 600, w: 320, h: 160, type: 'steel' },
          { id: 'l4_p2', x: 390, y: 540, w: 260, h: 220, type: 'basalt' },
          { id: 'l4_m1', x: 710, y: 520, startX: 710, startY: 540, endX: 710, endY: 380, w: 110, h: 24, speed: 1.5, phase: 0, type: 'moving' },
          { id: 'l4_p3', x: 880, y: 390, w: 310, h: 370, type: 'steel' },
          { id: 'l4_p4', x: 1270, y: 470, w: 230, h: 290, type: 'basalt' },
          { id: 'l4_m2', x: 1560, y: 450, startX: 1560, startY: 450, endX: 1730, endY: 450, w: 110, h: 24, speed: 1.65, phase: 0.8, type: 'moving' },
          { id: 'l4_p5', x: 1900, y: 420, w: 520, h: 340, type: 'steel' },
          // Upper catwalk
          { id: 'l4_p6', x: 1250, y: 320, w: 280, h: 22, type: 'steel' }
        ],
        lavaZones: [
          { x: 320, y: 690, w: 70, h: 70 },
          { x: 650, y: 690, w: 230, h: 70 },
          { x: 1190, y: 690, w: 80, h: 70 },
          { x: 1500, y: 690, w: 400, h: 70 }
        ],
        vents: [],
        checkpoints: [
          { id: 'l4_cp1', x: 920, y: 334, w: 32, h: 56, activated: false }
        ],
        stations: [
          {
            id: 'l4_s1',
            name: 'Press Line Alpha (Timed)',
            x: 500,
            y: 476,
            w: 58,
            h: 64,
            challenges: [
              ch('Foundry Shaft', 'pin', 11.40, 11.50, 0.10, { timeLimitSec: 45 }),
              ch('Warped Cam Gear', 'gear', 14.85, 14.50, 0.10, { timeLimitSec: 45 })
            ]
          },
          {
            id: 'l4_s2',
            name: 'Press Line Beta (Timed)',
            x: 1030,
            y: 326,
            w: 58,
            h: 64,
            challenges: [
              ch('Turbine Bushing', 'bushing', 20.05, 20.00, 0.10, { timeLimitSec: 45 }),
              ch('Reject Spacer', 'collar', 17.25, 17.50, 0.10, { timeLimitSec: 45 })
            ]
          },
          {
            id: 'l4_s3',
            name: 'Final Assembly Bay',
            x: 2060,
            y: 356,
            w: 58,
            h: 64,
            challenges: [
              ch('Drive Coupling', 'flange', 24.60, 24.55, 0.10, { timeLimitSec: 45 })
            ]
          }
        ],
        tokens: [
          tok(190, 566, false),
          tok(430, 506, false),
          tok(750, 340, false),
          tok(970, 356, false),
          tok(1310, 286, false),
          tok(1440, 286, false),
          tok(1380, 436, false),
          tok(1660, 395, false),
          tok(1970, 386, false),
          tok(2190, 386, false)
        ],
        exitGate: { x: 2310, y: 334, w: 56, h: 86 }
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