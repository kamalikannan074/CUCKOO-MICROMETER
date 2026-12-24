# Cuckoo Micrometer

**Cuckoo Micrometer** is a precision horology arcade puzzle game built with vanilla HTML5 Canvas, CSS3, and JavaScript. Calibrate clockwork bridges with a circular micrometer dial, navigate gentle pendulums and cuckoo weights, manage steam pressure, and restore the Master Clock across five unique, beginner-friendly levels.

---

## How to Run (VS Code Live Server & GitHub Pages)

1. Open the project folder (`Cuckoo Micrometer`) in **Visual Studio Code**.
2. Install or enable the **Live Server** extension (`ritwickdey.LiveServer`).
3. Right-click `index.html` in the Explorer and select **Open with Live Server**.
4. Or host the static files directly on **GitHub Pages**—no build step is required.

> All graphics are rendered procedurally on the HTML5 2D Canvas and all sound effects/music are synthesized via the Web Audio API, so no external asset downloads are needed.

---

## Controls

### Micrometer Dial & Calibration
- **Mouse / Touch Drag**: Click and drag around the circular micrometer dial to rotate clockwise (`+`) or anticlockwise (`-`).
- **Mouse Wheel**: Scroll up/down to adjust the micrometer (`Hold Shift` for fine `0.05 mm` steps).
- **Keyboard**: `ArrowRight` / `D` / `ArrowUp` / `W` to increase (`+`), `ArrowLeft` / `A` / `ArrowDown` / `S` to decrease (`-`). Hold `Shift` for fine adjustment.

### Station Selection, Pressure & System Controls
- **Select Station**: Click any workbench station or press `Tab` to cycle.
- **Vent Pressure**: Hold `V` or click and hold the central Pressure Gauge to release steam pressure.
- **Pause / Resume**: `P` or `Escape`
- **Restart Current Level**: `R`
- **Confirm / Next Level / Retry**: `Enter` or `Space`
- **Return to Main Menu**: `M`

---

## Game Rules & Mechanics

1. **Bridge Calibration**: Turn the micrometer dial until the bridge height matches the level's `TARGET` millimeter value (also shown by the target dot on the dial rim) within the allowed tolerance (`±0.75 mm` in Level 1 down to `±0.28 mm` in Level 5).
2. **Marble Routes**: Clockwork marbles roll from the upper loft(s) across the calibrated bridge(s) into the emerald `GOAL` cup(s).
3. **Pendulums & Cuckoo Weights**: Gentle swinging pendulums and slow cuckoo weights add timing variety from Level 2 onward.
4. **Gearbox Windows**: In Levels 4 and 5, slow rotating gears open and close alignment windows with a clear green **SAFE WINDOW OPEN** timing bar.
5. **Pressure Gauge & Redline**: Pressure rises gradually and can be vented anytime (`V` or click/hold gauge) as well as automatically (`-28%`) on each delivery. Reaching **100% Pressure** triggers a **Redline Failure**.
6. **Progression & Saving**: Completing a level unlocks the next level and saves your best score in `localStorage`.

---

## Levels (5 Total)

1. **Level 1 — Clockmaker's Training Attic**: Easy tutorial with stationary pendulums, no cuckoo weights, single marble route, and generous tolerance (`±0.75 mm`, 3 deliveries).
2. **Level 2 — High-Pressure Cuckoo Chamber**: Gentle moving pendulums, 1 slow cuckoo weight, single simplified bridge, and pressure management (`±0.55 mm`, 4 deliveries).
3. **Level 3 — Twin Pendulum Laboratory**: Two slow predictable pendulums and two marble routes with distinct objectives (Route A: 2, Route B: 3; `±0.45 mm`, 5 deliveries).
4. **Level 4 — Gearbox Bridge Maze**: Slow rotating gears with long safe timing windows (`SAFE WINDOW OPEN` bar) and dual bridge calibration (`±0.35 mm`, 5 deliveries).
5. **Level 5 — Master Clock Restoration**: Final 3-stage restoration challenge combining pendulums, gears, and dual routes (`Stage 1: Escapement Sync`, `Stage 2: Dual Route Balance`, `Stage 3: Master Lock-In`; `±0.28 mm`, 6 deliveries) culminating in the Master Clock Restoration victory animation.

---

## Project Structure

```text
Cuckoo Micrometer/
├── index.html          # HTML5 Canvas, Main Menu, Instructions, Level Select, Pause & Game Over UI
├── style.css           # Responsive 16:9 layout, glassmorphic menus, level cards & transitions
├── utils.js            # Math, geometry, easing, and time-formatting utilities (GameUtils)
├── audio.js            # Web Audio API procedural sound & music engine (SoundEngine)
├── levels.js           # 5-level configurations (LEVEL_CONFIGS) & progress persistence (LevelProgressManager)
├── environment.js      # Attic/Lab/Maze/Master Clock backdrops, platforms & gear collisions
├── input.js            # Keyboard, pointer, repeat-prevention & station selection (InputManager)
├── micrometer.js       # Circular dial rotation, target marker, limits & attempt tracking (MicrometerDial)
├── bridges.js          # Adjustable/interconnected bridge sections & gear alignment windows (BridgeManager)
├── pendulums.js        # Harmonic pendulum physics & collision boundaries (PendulumManager)
├── cuckoo_weights.js   # Cuckoo weight cycles, bridge obstruction & predictors (CuckooWeightManager)
├── marbles.js          # Marble gravity, rolling, platform/weight/gear/goal collisions (MarbleManager)
├── pressure.js         # Central pressure gauge, warning/critical zones & redline failure (PressureGauge)
├── game.js             # Main game state, requestAnimationFrame loop, HUD & screen transitions
├── assets/             # Reserved directory for optional visual assets
├── audio/              # Reserved directory for optional audio assets
└── README.md           # Documentation, controls, rules, and project structure
```
