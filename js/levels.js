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

      // ============================================================
      // LEVEL 5: Wind Tunnels (Medium) — 5 challenges, periodic wind pushing tokens
      // ============================================================
      {
        id: 5,
        name: 'Wind Tunnels',
        difficulty: 'Medium',
        description: 'Catch lightweight tokens before periodic thermal gusts blow them off ledges!',
        width: 2520,
        height: 740,
        theme: {
          skyTop: '#0e1318',
          skyBottom: '#1c242b',
          basaltMain: '#353d47',
          basaltTop: '#5b6978',
          accentGlow: '#4dd0e1',
          machinery: 'pipes'
        },
        spawn: { x: 65, y: 500 },
        wind: { enabled: true, period: 6.2, duration: 2.8, strength: 180, alternate: true, dir: 1 },
        platforms: [
          { id: 'l5_p1', x: 0, y: 560, w: 320, h: 180, type: 'basalt' },
          { id: 'l5_p2', x: 390, y: 500, w: 280, h: 240, type: 'basalt' },
          { id: 'l5_m1', x: 740, y: 470, startX: 740, startY: 470, endX: 900, endY: 470, w: 110, h: 24, speed: 1.5, phase: 0, type: 'moving' },
          { id: 'l5_p3', x: 1080, y: 440, w: 300, h: 300, type: 'steel' },
          { id: 'l5_p4', x: 1450, y: 380, w: 240, h: 360, type: 'basalt' },
          { id: 'l5_m2', x: 1760, y: 400, startX: 1760, startY: 440, endX: 1920, endY: 340, w: 110, h: 24, speed: 1.55, phase: 1.1, type: 'moving' },
          { id: 'l5_p5', x: 2090, y: 360, w: 430, h: 380, type: 'basalt' }
        ],
        lavaZones: [
          { x: 320, y: 670, w: 70, h: 70 },
          { x: 670, y: 670, w: 410, h: 70 },
          { x: 1380, y: 670, w: 70, h: 70 },
          { x: 1690, y: 670, w: 400, h: 70 }
        ],
        vents: [],
        checkpoints: [
          { id: 'l5_cp1', x: 1120, y: 384, w: 32, h: 56, activated: false }
        ],
        stations: [
          {
            id: 'l5_s1',
            name: 'Draft Gauge Bench',
            x: 500,
            y: 436,
            w: 58,
            h: 64,
            challenges: [
              ch('Vane Pivot Pin', 'pin', 9.75, 9.80, 0.10),
              ch('Damaged Rotor', 'gear', 15.30, 15.00, 0.10)
            ]
          },
          {
            id: 'l5_s2',
            name: 'Turbine Bench',
            x: 1220,
            y: 376,
            w: 58,
            h: 64,
            challenges: [
              ch('Intake Sleeve', 'bushing', 22.10, 22.00, 0.10),
              ch('Excess Flange', 'flange', 27.45, 27.15, 0.10)
            ]
          },
          {
            id: 'l5_s3',
            name: 'Exhaust Lock Bench',
            x: 2170,
            y: 296,
            w: 58,
            h: 64,
            challenges: [
              ch('Seal Ring', 'collar', 18.60, 18.65, 0.10)
            ]
          }
        ],
        tokens: [
          tok(200, 526, true),
          tok(460, 466, true),
          tok(590, 466, true),
          tok(840, 420, false),
          tok(1160, 406, true),
          tok(1310, 406, true),
          tok(1520, 346, true),
          tok(1610, 346, true),
          tok(1870, 330, false),
          tok(2270, 326, true)
        ],
        exitGate: { x: 2410, y: 274, w: 56, h: 86 }
      },

      // ============================================================
      // LEVEL 6: Crusted Vents (Medium) — 5 challenges, periodic vents
      // ============================================================
      {
        id: 6,
        name: 'Crusted Vents',
        difficulty: 'Medium',
        description: 'Read thermal eruption warnings across basalt vents while finishing 5 calibrations.',
        width: 2560,
        height: 760,
        theme: {
          skyTop: '#160b0d',
          skyBottom: '#331510',
          basaltMain: '#382a2c',
          basaltTop: '#5e4347',
          accentGlow: '#ff6d00',
          machinery: 'torches'
        },
        spawn: { x: 65, y: 540 },
        wind: { enabled: false },
        platforms: [
          { id: 'l6_p1', x: 0, y: 600, w: 340, h: 160, type: 'basalt' },
          { id: 'l6_p2', x: 420, y: 530, w: 290, h: 230, type: 'basalt' },
          { id: 'l6_p3', x: 780, y: 460, w: 280, h: 300, type: 'basalt' },
          { id: 'l6_p4', x: 1130, y: 530, w: 300, h: 230, type: 'basalt' },
          { id: 'l6_m1', x: 1490, y: 490, startX: 1490, startY: 510, endX: 1640, endY: 420, w: 110, h: 24, speed: 1.5, phase: 0.3, type: 'moving' },
          { id: 'l6_p5', x: 1810, y: 430, w: 310, h: 330, type: 'basalt' },
          { id: 'l6_p6', x: 2190, y: 370, w: 370, h: 390, type: 'basalt' },
          // High vantage shelf
          { id: 'l6_p7', x: 1180, y: 370, w: 180, h: 22, type: 'steel' }
        ],
        lavaZones: [
          { x: 340, y: 690, w: 80, h: 70 },
          { x: 710, y: 690, w: 70, h: 70 },
          { x: 1060, y: 690, w: 70, h: 70 },
          { x: 1430, y: 690, w: 380, h: 70 },
          { x: 2120, y: 690, w: 70, h: 70 }
        ],
        vents: [
          { id: 'v6_1', x: 525, y: 510, w: 36, h: 20, dir: 'up', cycleDuration: 4.4, warnDuration: 1.2, activeDuration: 1.4, phaseOffset: 0.0, flameLength: 120 },
          { id: 'v6_2', x: 900, y: 440, w: 36, h: 20, dir: 'up', cycleDuration: 4.2, warnDuration: 1.1, activeDuration: 1.3, phaseOffset: 1.5, flameLength: 125 },
          { id: 'v6_3', x: 1265, y: 510, w: 36, h: 20, dir: 'up', cycleDuration: 4.6, warnDuration: 1.2, activeDuration: 1.5, phaseOffset: 0.8, flameLength: 120 },
          { id: 'v6_4', x: 1945, y: 410, w: 36, h: 20, dir: 'up', cycleDuration: 4.0, warnDuration: 1.0, activeDuration: 1.3, phaseOffset: 2.1, flameLength: 130 }
        ],
        checkpoints: [
          { id: 'l6_cp1', x: 1155, y: 474, w: 32, h: 56, activated: false }
        ],
        stations: [
          {
            id: 'l6_s1',
            name: 'Crust Sensor Bench',
            x: 615,
            y: 466,
            w: 58,
            h: 64,
            challenges: [
              ch('Vent Valve Stem', 'pin', 13.25, 13.30, 0.10),
              ch('Cracked Gasket', 'collar', 16.95, 16.60, 0.10)
            ]
          },
          {
            id: 'l6_s2',
            name: 'Thermal Manifold',
            x: 1350,
            y: 466,
            w: 58,
            h: 64,
            challenges: [
              ch('Pressure Bushing', 'bushing', 25.00, 25.05, 0.10),
              ch('Nozzle Flange', 'flange', 28.40, 28.00, 0.10)
            ]
          },
          {
            id: 'l6_s3',
            name: 'Core Valve Bench',
            x: 2235,
            y: 306,
            w: 58,
            h: 64,
            challenges: [
              ch('Relief Pin', 'pin', 19.85, 19.80, 0.10)
            ]
          }
        ],
        tokens: [
          tok(220, 566, false),
          tok(460, 496, false),
          tok(540, 395, false),
          tok(825, 426, false),
          tok(990, 426, false),
          tok(1230, 336, false),
          tok(1310, 336, false),
          tok(1585, 390, false),
          tok(1870, 396, false),
          tok(2340, 336, false)
        ],
        exitGate: { x: 2450, y: 284, w: 56, h: 86 }
      },

      // ============================================================
      // LEVEL 7: Precision Chamber (Medium-Hard) — 6 challenges, ±0.05 mm strict
      // ============================================================
      {
        id: 7,
        name: 'Precision Chamber',
        difficulty: 'Medium-Hard',
        description: 'Strict ±0.05 mm tolerances! Navigate moving spans and erupting vents.',
        width: 2720,
        height: 760,
        theme: {
          skyTop: '#0b0e16',
          skyBottom: '#1c182a',
          basaltMain: '#2b293b',
          basaltTop: '#4c4969',
          accentGlow: '#00e5ff',
          machinery: 'gears'
        },
        spawn: { x: 65, y: 520 },
        wind: { enabled: false },
        platforms: [
          { id: 'l7_p1', x: 0, y: 580, w: 290, h: 180, type: 'steel' },
          { id: 'l7_m1', x: 350, y: 530, startX: 350, startY: 540, endX: 500, endY: 460, w: 105, h: 24, speed: 1.7, phase: 0, type: 'moving' },
          { id: 'l7_p2', x: 660, y: 460, w: 280, h: 300, type: 'basalt' },
          { id: 'l7_m2', x: 1000, y: 450, startX: 1000, startY: 480, endX: 1140, endY: 480, w: 100, h: 24, speed: 1.85, phase: 1.0, type: 'moving' },
          { id: 'l7_p3', x: 1300, y: 470, w: 300, h: 290, type: 'steel' },
          { id: 'l7_p4', x: 1680, y: 400, w: 260, h: 360, type: 'basalt' },
          { id: 'l7_m3', x: 2000, y: 410, startX: 2000, startY: 430, endX: 2150, endY: 340, w: 100, h: 24, speed: 1.75, phase: 0.4, type: 'moving' },
          { id: 'l7_p5', x: 2310, y: 350, w: 410, h: 410, type: 'steel' }
        ],
        lavaZones: [
          { x: 290, y: 690, w: 370, h: 70 },
          { x: 940, y: 690, w: 360, h: 70 },
          { x: 1600, y: 690, w: 80, h: 70 },
          { x: 1940, y: 690, w: 370, h: 70 }
        ],
        vents: [
          { id: 'v7_1', x: 720, y: 440, w: 36, h: 20, dir: 'up', cycleDuration: 3.8, warnDuration: 1.0, activeDuration: 1.3, phaseOffset: 0.4, flameLength: 130 },
          { id: 'v7_2', x: 1380, y: 450, w: 36, h: 20, dir: 'up', cycleDuration: 3.8, warnDuration: 1.0, activeDuration: 1.4, phaseOffset: 1.9, flameLength: 130 },
          { id: 'v7_3', x: 1750, y: 380, w: 36, h: 20, dir: 'up', cycleDuration: 3.6, warnDuration: 0.9, activeDuration: 1.3, phaseOffset: 0.0, flameLength: 125 }
        ],
        checkpoints: [
          { id: 'l7_cp1', x: 1330, y: 414, w: 32, h: 56, activated: false }
        ],
        stations: [
          {
            id: 'l7_s1',
            name: 'Micron Bench I',
            x: 825,
            y: 396,
            w: 58,
            h: 64,
            challenges: [
              ch('Precision Jewel Pin', 'pin', 12.55, 12.50, 0.05),
              ch('Out-of-Spec Spur', 'gear', 16.40, 16.50, 0.05)
            ]
          },
          {
            id: 'l7_s2',
            name: 'Micron Bench II',
            x: 1500,
            y: 406,
            w: 58,
            h: 64,
            challenges: [
              ch('Calibrated Sleeve', 'bushing', 21.95, 22.00, 0.05),
              ch('Rejected Collar', 'collar', 24.15, 24.00, 0.05)
            ]
          },
          {
            id: 'l7_s3',
            name: 'Micron Vault Bench',
            x: 2400,
            y: 286,
            w: 58,
            h: 64,
            challenges: [
              ch('Vault Spindle', 'pin', 30.05, 30.00, 0.05),
              ch('Vault Lock Ring', 'flange', 33.20, 33.00, 0.05)
            ]
          }
        ],
        tokens: [
          tok(175, 546, false),
          tok(430, 420, false),
          tok(685, 426, false),
          tok(895, 426, false),
          tok(1080, 430, false),
          tok(1335, 436, false),
          tok(1450, 436, false),
          tok(1705, 366, false),
          tok(1875, 366, false),
          tok(2090, 300, false),
          tok(2340, 316, false),
          tok(2520, 316, false)
        ],
        exitGate: { x: 2610, y: 264, w: 56, h: 86 }
      },

      // ============================================================
      // LEVEL 8: Magma Labyrinth (Hard) — 6 challenges, upper/lower routes, crusted platforms, wind, vents
      // ============================================================
      {
        id: 8,
        name: 'Magma Labyrinth',
        difficulty: 'Hard',
        description: 'Choose upper or lower cavern tunnels! Watch disappearing basalt-crust ledges.',
        width: 2960,
        height: 820,
        theme: {
          skyTop: '#16080d',
          skyBottom: '#2b121c',
          basaltMain: '#38242e',
          basaltTop: '#613c4e',
          accentGlow: '#ff4081',
          machinery: 'pipes'
        },
        spawn: { x: 65, y: 560 },
        wind: { enabled: true, period: 7.0, duration: 2.6, strength: 165, alternate: true, dir: 1 },
        platforms: [
          { id: 'l8_start', x: 0, y: 620, w: 300, h: 200, type: 'basalt' },
          // Branch hub
          { id: 'l8_hub', x: 370, y: 540, w: 220, h: 280, type: 'basalt' },
          // UPPER ROUTE (Crusted ledges + wind)
          { id: 'l8_u1', x: 640, y: 450, w: 120, h: 22, type: 'crusted', crackDelay: 1.15, respawnDelay: 2.6 },
          { id: 'l8_u2', x: 830, y: 380, w: 240, h: 26, type: 'steel' },
          { id: 'l8_u3', x: 1140, y: 350, w: 120, h: 22, type: 'crusted', crackDelay: 1.05, respawnDelay: 2.6 },
          { id: 'l8_u4', x: 1330, y: 340, w: 280, h: 26, type: 'steel' },
          { id: 'l8_u5', x: 1680, y: 390, w: 130, h: 22, type: 'crusted', crackDelay: 1.05, respawnDelay: 2.6 },
          // LOWER ROUTE (Vents + moving platforms)
          { id: 'l8_lo1', x: 650, y: 610, w: 240, h: 210, type: 'basalt' },
          { id: 'l8_lo2', x: 960, y: 600, startX: 960, startY: 600, endX: 1120, endY: 600, w: 110, h: 24, speed: 1.6, phase: 0, type: 'moving' },
          { id: 'l8_lo3', x: 1290, y: 590, w: 300, h: 230, type: 'basalt' },
          { id: 'l8_lo4', x: 1660, y: 560, w: 130, h: 22, type: 'crusted', crackDelay: 1.1, respawnDelay: 2.6 },
          // Rejoin central bastion
          { id: 'l8_mid', x: 1870, y: 480, w: 320, h: 340, type: 'basalt' },
          { id: 'l8_c1', x: 2260, y: 440, w: 125, h: 22, type: 'crusted', crackDelay: 1.0, respawnDelay: 2.5 },
          { id: 'l8_m2', x: 2440, y: 420, startX: 2440, startY: 440, endX: 2440, endY: 320, w: 110, h: 24, speed: 1.7, phase: 0.7, type: 'moving' },
          { id: 'l8_end', x: 2610, y: 350, w: 350, h: 470, type: 'basalt' }
        ],
        lavaZones: [
          { x: 300, y: 745, w: 70, h: 75 },
          { x: 590, y: 745, w: 60, h: 75 },
          { x: 890, y: 745, w: 400, h: 75 },
          { x: 1590, y: 745, w: 280, h: 75 },
          { x: 2190, y: 745, w: 420, h: 75 }
        ],
        vents: [
          { id: 'v8_1', x: 755, y: 590, w: 36, h: 20, dir: 'up', cycleDuration: 4.0, warnDuration: 1.0, activeDuration: 1.3, phaseOffset: 0.2, flameLength: 110 },
          { id: 'v8_2', x: 1410, y: 570, w: 36, h: 20, dir: 'up', cycleDuration: 3.9, warnDuration: 1.0, activeDuration: 1.3, phaseOffset: 1.8, flameLength: 115 },
          { id: 'v8_3', x: 2020, y: 460, w: 36, h: 20, dir: 'up', cycleDuration: 3.8, warnDuration: 1.0, activeDuration: 1.3, phaseOffset: 0.9, flameLength: 130 }
        ],
        checkpoints: [
          { id: 'l8_cp1', x: 410, y: 484, w: 32, h: 56, activated: false },
          { id: 'l8_cp2', x: 1900, y: 424, w: 32, h: 56, activated: false }
        ],
        stations: [
          {
            id: 'l8_s1',
            name: 'Upper Skywalk Bench',
            x: 940,
            y: 316,
            w: 58,
            h: 64,
            challenges: [
              ch('Labyrinth Key Pin', 'pin', 15.15, 15.20, 0.05),
              ch('Broken Truss Gear', 'gear', 19.60, 19.40, 0.05)
            ]
          },
          {
            id: 'l8_s2',
            name: 'Upper Vault Bench',
            x: 1440,
            y: 276,
            w: 58,
            h: 64,
            challenges: [
              ch('Vault Bushing', 'bushing', 26.85, 26.85, 0.05)
            ]
          },
          {
            id: 'l8_s3',
            name: 'Lower Magma Bench',
            x: 1490,
            y: 526,
            w: 58,
            h: 64,
            challenges: [
              ch('Sump Valve Collar', 'collar', 11.90, 12.00, 0.05)
            ]
          },
          {
            id: 'l8_s4',
            name: 'Bastion Lock Bench',
            x: 2095,
            y: 416,
            w: 58,
            h: 64,
            challenges: [
              ch('Bastion Bolt', 'pin', 29.40, 29.50, 0.05),
              ch('Bastion Flange', 'flange', 31.05, 31.00, 0.05)
            ]
          }
        ],
        tokens: [
          tok(180, 586, true),
          tok(500, 506, true),
          tok(695, 416, false),
          tok(880, 346, true),
          tok(1195, 316, false),
          tok(1380, 306, true),
          tok(710, 576, true),
          tok(1060, 550, false),
          tok(1340, 556, true),
          tok(1960, 446, true),
          tok(2320, 406, false),
          tok(2690, 316, true)
        ],
        exitGate: { x: 2850, y: 264, w: 56, h: 86 }
      },

      // ============================================================
      // LEVEL 9: Forge of Tolerance (Hard) — 7 challenges, timed + limited attempts
      // ============================================================
      {
        id: 9,
        name: 'Forge of Tolerance',
        difficulty: 'Hard',
        description: '7 strict forge checks under countdown timers and 3-attempt limits!',
        width: 3120,
        height: 800,
        theme: {
          skyTop: '#1c0906',
          skyBottom: '#421409',
          basaltMain: '#362220',
          basaltTop: '#633c38',
          accentGlow: '#ff3d00',
          machinery: 'pistons'
        },
        spawn: { x: 65, y: 550 },
        wind: { enabled: true, period: 6.0, duration: 2.6, strength: 195, alternate: true, dir: -1 },
        platforms: [
          { id: 'l9_p1', x: 0, y: 610, w: 300, h: 190, type: 'steel' },
          { id: 'l9_c1', x: 360, y: 560, w: 120, h: 22, type: 'crusted', crackDelay: 1.0, respawnDelay: 2.5 },
          { id: 'l9_p2', x: 540, y: 510, w: 300, h: 290, type: 'basalt' },
          { id: 'l9_m1', x: 900, y: 490, startX: 900, startY: 500, endX: 1060, endY: 420, w: 105, h: 24, speed: 1.8, phase: 0, type: 'moving' },
          { id: 'l9_p3', x: 1220, y: 420, w: 320, h: 380, type: 'steel' },
          { id: 'l9_c2', x: 1610, y: 430, w: 120, h: 22, type: 'crusted', crackDelay: 0.95, respawnDelay: 2.4 },
          { id: 'l9_p4', x: 1800, y: 460, w: 320, h: 340, type: 'basalt' },
          { id: 'l9_m2', x: 2180, y: 440, startX: 2180, startY: 460, endX: 2340, endY: 360, w: 105, h: 24, speed: 1.85, phase: 1.1, type: 'moving' },
          { id: 'l9_p5', x: 2500, y: 370, w: 240, h: 430, type: 'steel' },
          { id: 'l9_p6', x: 2810, y: 330, w: 310, h: 470, type: 'basalt' }
        ],
        lavaZones: [
          { x: 300, y: 725, w: 240, h: 75 },
          { x: 840, y: 725, w: 380, h: 75 },
          { x: 1540, y: 725, w: 260, h: 75 },
          { x: 2120, y: 725, w: 380, h: 75 },
          { x: 2740, y: 725, w: 70, h: 75 }
        ],
        vents: [
          { id: 'v9_1', x: 615, y: 490, w: 36, h: 20, dir: 'up', cycleDuration: 3.6, warnDuration: 0.9, activeDuration: 1.3, phaseOffset: 0.2, flameLength: 130 },
          { id: 'v9_2', x: 1300, y: 400, w: 36, h: 20, dir: 'up', cycleDuration: 3.5, warnDuration: 0.9, activeDuration: 1.3, phaseOffset: 1.3, flameLength: 130 },
          { id: 'v9_3', x: 1885, y: 440, w: 36, h: 20, dir: 'up', cycleDuration: 3.6, warnDuration: 0.9, activeDuration: 1.4, phaseOffset: 2.2, flameLength: 135 },
          { id: 'v9_4', x: 2575, y: 350, w: 36, h: 20, dir: 'up', cycleDuration: 3.4, warnDuration: 0.85, activeDuration: 1.3, phaseOffset: 0.7, flameLength: 125 }
        ],
        checkpoints: [
          { id: 'l9_cp1', x: 1250, y: 364, w: 32, h: 56, activated: false },
          { id: 'l9_cp2', x: 1830, y: 404, w: 32, h: 56, activated: false }
        ],
        stations: [
          {
            id: 'l9_s1',
            name: 'Anvil Bench I',
            x: 730,
            y: 446,
            w: 58,
            h: 64,
            challenges: [
              ch('Tempered Pin', 'pin', 14.05, 14.00, 0.05, { timeLimitSec: 40, maxAttempts: 3 }),
              ch('Scrap Gear', 'gear', 17.65, 17.50, 0.05, { timeLimitSec: 40, maxAttempts: 3 })
            ]
          },
          {
            id: 'l9_s2',
            name: 'Anvil Bench II',
            x: 1410,
            y: 356,
            w: 58,
            h: 64,
            challenges: [
              ch('Forge Bushing', 'bushing', 23.45, 23.50, 0.05, { timeLimitSec: 40, maxAttempts: 3 }),
              ch('Oversize Collar', 'collar', 28.15, 28.00, 0.05, { timeLimitSec: 40, maxAttempts: 3 })
            ]
          },
          {
            id: 'l9_s3',
            name: 'Crucible Station',
            x: 2010,
            y: 396,
            w: 58,
            h: 64,
            challenges: [
              ch('Crucible Valve', 'pin', 31.80, 31.85, 0.05, { timeLimitSec: 38, maxAttempts: 3 }),
              ch('Warped Flange', 'flange', 20.30, 20.50, 0.05, { timeLimitSec: 38, maxAttempts: 3 })
            ]
          },
          {
            id: 'l9_s4',
            name: 'Master Seal Forge',
            x: 2855,
            y: 266,
            w: 58,
            h: 64,
            challenges: [
              ch('Master Tolerance Key', 'pin', 35.50, 35.50, 0.05, { timeLimitSec: 38, maxAttempts: 3 })
            ]
          }
        ],
        tokens: [
          tok(180, 576, true),
          tok(415, 526, false),
          tok(590, 476, true),
          tok(800, 476, true),
          tok(990, 405, false),
          tok(1270, 386, true),
          tok(1500, 386, true),
          tok(1665, 396, false),
          tok(1855, 426, true),
          tok(2075, 426, true),
          tok(2270, 345, false),
          tok(2530, 336, true),
          tok(2675, 336, true),
          tok(2940, 296, true)
        ],
        exitGate: { x: 3015, y: 244, w: 56, h: 86 }
      },

      // ============================================================
      // LEVEL 10: Final Magma Escape (Very Hard) — 8 challenges, all hazards combined
      // ============================================================
      {
        id: 10,
        name: 'Final Magma Escape',
        difficulty: 'Very Hard',
        description: 'Ascend the erupting caldera! Complete all 8 master calibrations to unlock the Grand Escape Portal.',
        width: 3420,
        height: 840,
        theme: {
          skyTop: '#190507',
          skyBottom: '#52150c',
          basaltMain: '#2b181d',
          basaltTop: '#6b323b',
          accentGlow: '#ffd54f',
          machinery: 'gears'
        },
        spawn: { x: 75, y: 590 },
        wind: { enabled: true, period: 5.5, duration: 2.7, strength: 215, alternate: true, dir: 1 },
        platforms: [
          { id: 'l10_p1', x: 0, y: 650, w: 290, h: 190, type: 'basalt' },
          { id: 'l10_c1', x: 350, y: 600, w: 115, h: 22, type: 'crusted', crackDelay: 0.95, respawnDelay: 2.4 },
          { id: 'l10_p2', x: 525, y: 540, w: 300, h: 300, type: 'steel' },
          { id: 'l10_m1', x: 885, y: 520, startX: 885, startY: 540, endX: 1045, endY: 450, w: 100, h: 24, speed: 1.95, phase: 0, type: 'moving' },
          { id: 'l10_p3', x: 1205, y: 450, w: 320, h: 390, type: 'basalt' },
          { id: 'l10_c2', x: 1590, y: 420, w: 115, h: 22, type: 'crusted', crackDelay: 0.9, respawnDelay: 2.3 },
          { id: 'l10_p4', x: 1770, y: 450, w: 320, h: 390, type: 'steel' },
          { id: 'l10_m2', x: 2150, y: 430, startX: 2150, startY: 450, endX: 2300, endY: 360, w: 100, h: 24, speed: 2.0, phase: 0.9, type: 'moving' },
          { id: 'l10_p5', x: 2460, y: 370, w: 300, h: 470, type: 'basalt' },
          { id: 'l10_c3', x: 2820, y: 340, w: 115, h: 22, type: 'crusted', crackDelay: 0.9, respawnDelay: 2.3 },
          { id: 'l10_m3', x: 2980, y: 340, startX: 2980, startY: 360, endX: 2980, endY: 270, w: 100, h: 24, speed: 1.9, phase: 0.4, type: 'moving' },
          { id: 'l10_p6', x: 3130, y: 280, w: 290, h: 560, type: 'steel' }
        ],
        lavaZones: [
          { x: 290, y: 760, w: 235, h: 80 },
          { x: 825, y: 760, w: 380, h: 80 },
          { x: 1525, y: 760, w: 245, h: 80 },
          { x: 2090, y: 760, w: 370, h: 80 },
          { x: 2760, y: 760, w: 370, h: 80 }
        ],
        vents: [
          { id: 'v10_1', x: 600, y: 520, w: 36, h: 20, dir: 'up', cycleDuration: 3.4, warnDuration: 0.85, activeDuration: 1.3, phaseOffset: 0.1, flameLength: 135 },
          { id: 'v10_2', x: 1295, y: 430, w: 36, h: 20, dir: 'up', cycleDuration: 3.3, warnDuration: 0.85, activeDuration: 1.3, phaseOffset: 1.2, flameLength: 135 },
          { id: 'v10_3', x: 1850, y: 430, w: 36, h: 20, dir: 'up', cycleDuration: 3.4, warnDuration: 0.85, activeDuration: 1.3, phaseOffset: 2.0, flameLength: 135 },
          { id: 'v10_4', x: 2540, y: 350, w: 36, h: 20, dir: 'up', cycleDuration: 3.2, warnDuration: 0.8, activeDuration: 1.3, phaseOffset: 0.5, flameLength: 135 }
        ],
        checkpoints: [
          { id: 'l10_cp1', x: 1235, y: 394, w: 32, h: 56, activated: false },
          { id: 'l10_cp2', x: 2490, y: 314, w: 32, h: 56, activated: false }
        ],
        stations: [
          {
            id: 'l10_s1',
            name: 'Caldera Bench I',
            x: 715,
            y: 476,
            w: 58,
            h: 64,
            challenges: [
              ch('Core Heat Pin', 'pin', 10.55, 10.50, 0.05, { timeLimitSec: 36, maxAttempts: 3 }),
              ch('Fractured Gear', 'gear', 15.90, 15.75, 0.05, { timeLimitSec: 36, maxAttempts: 3 })
            ]
          },
          {
            id: 'l10_s2',
            name: 'Caldera Bench II',
            x: 1410,
            y: 386,
            w: 58,
            h: 64,
            challenges: [
              ch('Piston Bushing', 'bushing', 22.45, 22.50, 0.05, { timeLimitSec: 36, maxAttempts: 3 }),
              ch('Cracked Collar', 'collar', 25.25, 25.00, 0.05, { timeLimitSec: 36, maxAttempts: 3 })
            ]
          },
          {
            id: 'l10_s3',
            name: 'Magma Core Bench',
            x: 1975,
            y: 386,
            w: 58,
            h: 64,
            challenges: [
              ch('Pressure Flange', 'flange', 29.95, 30.00, 0.05, { timeLimitSec: 36, maxAttempts: 3 }),
              ch('Reject Stem', 'pin', 18.20, 18.00, 0.05, { timeLimitSec: 36, maxAttempts: 3 })
            ]
          },
          {
            id: 'l10_s4',
            name: 'Grand Portal Lock',
            x: 2665,
            y: 306,
            w: 58,
            h: 64,
            challenges: [
              ch('Portal Bearing', 'bushing', 34.05, 34.00, 0.05, { timeLimitSec: 36, maxAttempts: 3 }),
              ch('Escape Key Pin', 'pin', 37.50, 37.50, 0.05, { timeLimitSec: 36, maxAttempts: 3 })
            ]
          }
        ],
        tokens: [
          tok(175, 616, true),
          tok(400, 566, false),
          tok(560, 506, true),
          tok(785, 506, true),
          tok(975, 435, false),
          tok(1255, 416, true),
          tok(1365, 416, true),
          tok(1640, 386, false),
          tok(1810, 416, true),
          tok(1920, 416, true),
          tok(2240, 355, false),
          tok(2505, 336, true),
          tok(2620, 336, true),
          tok(2870, 306, false),
          tok(3025, 230, false),
          tok(3205, 246, true)
        ],
        exitGate: { x: 3305, y: 194, w: 60, h: 86, isFinalExit: true }
      }
    ];
  }

  function cloneLevel(levelId) {
    const all = buildLevelsData();
    const found = all.find(function (lvl) { return lvl.id === levelId; });
    if (!found) return null;
    return JSON.parse(JSON.stringify(found));
  }

  function getLevelSummaries() {
    return buildLevelsData().map(function (lvl) {
      return {
        id: lvl.id,
        name: lvl.name,
        difficulty: lvl.difficulty,
        description: lvl.description,
        challengeCount: lvl.stations.reduce(function (sum, s) { return sum + s.challenges.length; }, 0),
        tokenCount: lvl.tokens.length
      };
    });
  }

  function validateAllLevels() {
    const levels = buildLevelsData();
    const expectedChallenges = [3, 4, 4, 5, 5, 5, 6, 6, 7, 8];
    const errors = [];

    if (levels.length !== 10) {
      errors.push('Expected 10 levels, found ' + levels.length);
    }

    const seenNames = new Set();
    levels.forEach(function (lvl, idx) {
      if (lvl.id !== idx + 1) errors.push('Level ID mismatch at index ' + idx);
      if (seenNames.has(lvl.name)) errors.push('Duplicate level name: ' + lvl.name);
      seenNames.add(lvl.name);

      if (!lvl.spawn || typeof lvl.spawn.x !== 'number') errors.push('Missing spawn in level ' + lvl.id);
      if (!lvl.exitGate || typeof lvl.exitGate.x !== 'number') errors.push('Missing exitGate in level ' + lvl.id);
      if (!Array.isArray(lvl.platforms) || lvl.platforms.length < 4) errors.push('Insufficient platforms in level ' + lvl.id);
      if (!Array.isArray(lvl.lavaZones) || lvl.lavaZones.length === 0) errors.push('Missing lavaZones in level ' + lvl.id);

      let totalChallenges = 0;
      lvl.stations.forEach(function (st) {
        st.challenges.forEach(function (c) {
          totalChallenges++;
          if (c.actualMm < 2 || c.actualMm > 39 || Math.abs(Math.round(c.actualMm * 20) - c.actualMm * 20) > 1e-6) {
            errors.push('Invalid actualMm ' + c.actualMm + ' in level ' + lvl.id);
          }
          if (c.targetMm < 2 || c.targetMm > 39 || Math.abs(Math.round(c.targetMm * 20) - c.targetMm * 20) > 1e-6) {
            errors.push('Invalid targetMm ' + c.targetMm + ' in level ' + lvl.id);
          }
          if (c.toleranceMm <= 0 || Math.abs(Math.round(c.toleranceMm * 20) - c.toleranceMm * 20) > 1e-6) {
            errors.push('Invalid toleranceMm ' + c.toleranceMm + ' in level ' + lvl.id);
          }
        });
      });

      if (totalChallenges !== expectedChallenges[idx]) {
        errors.push('Level ' + lvl.id + ' expected ' + expectedChallenges[idx] + ' challenges, got ' + totalChallenges);
      }
    });

    return { valid: errors.length === 0, errors: errors, levelCount: levels.length };
  }

  const api = {
    buildLevelsData,
    cloneLevel,
    getLevelSummaries,
    validateAllLevels
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.MagmaCaliper = root.MagmaCaliper || {};
  root.MagmaCaliper.Levels = api;
})(typeof window !== 'undefined' ? window : globalThis);
