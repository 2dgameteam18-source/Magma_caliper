# MAGMA CALIPER

A complete 2D volcanic industrial adventure-puzzle platformer built with **HTML5, CSS3, Vanilla JavaScript, and HTML5 Canvas**. Explore 10 distinct basalt caverns, navigate lava, wind gusts, erupting vents, moving platforms, and fragile crust ledges, and operate an interactive 0.05 mm vernier caliper to inspect and sort machined metal components.

## Project Structure

```text
magma-caliper/
├── index.html
├── style.css
├── js/
│   ├── main.js       # Main requestAnimationFrame loop, state machine, input & canvas rendering
│   ├── player.js     # Explorer physics, animation states (idle/walk/jump/fall), respawn & drawing
│   ├── physics.js    # Solid AABB collisions, moving platform carrying, vents, wind & lava logic
│   ├── caliper.js    # Interactive 2D 0.05 mm vernier caliper, 20x loupe & tolerance evaluator
│   ├── levels.js     # 10 distinct playable level definitions and level validation
│   ├── ui.js         # HUD, menus, level selection, station UI, pause, game over & victory screens
│   ├── audio.js      # Procedural Web Audio API sound effects and volcanic ambience
│   └── storage.js    # localStorage persistence, level unlocking & confirmed progress reset
├── tests/
│   ├── run_tests.js      # Automated unit, physics, tolerance, storage & 10-level geometry tests
│   └── browser_test.js   # Headless Chrome CDP end-to-end integration test suite
└── README.md
```

## How to Run

No build tools, package managers, or external downloads are required.

- **Option 1 (Direct Open):** Double-click `index.html` (or open it directly in Google Chrome).
- **Option 2 (Local HTTP Server):**
  ```bash
  python -m http.server 8080
  ```
  Then open `http://localhost:8080` in Chrome.

## Controls

- **A / Left Arrow**: Move Left
- **D / Right Arrow**: Move Right
- **SPACE**: Jump
- **E**: Interact with a Caliper Station when nearby
- **Up / Down Arrow** (or **Mouse Drag / Scroll / Step Buttons**): Adjust vernier caliper jaws in exact `0.05 mm` increments (`Shift + Arrow` steps `0.50 mm`)
- **Enter** or **MEASURE** button: Lock in measurement
- **ESC**: Pause / Resume / Exit Station

## Running Automated Tests

```bash
node tests/run_tests.js
node tests/browser_test.js
```
