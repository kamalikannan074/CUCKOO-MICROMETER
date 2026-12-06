# Cuckoo Micrometer

**Cuckoo Micrometer** is a precision horology arcade puzzle game built with vanilla HTML5 Canvas, CSS3, and JavaScript. Calibrate clockwork bridges with a circular micrometer dial, navigate swinging pendulums and unsynchronized cuckoo weights, manage steam pressure, and restore the Master Clock across six escalating levels.

---

## How to Run (VS Code Live Server)

1. Open the project folder (`Cuckoo Micrometer`) in **Visual Studio Code**.
2. Install or enable the **Live Server** extension (`ritwickdey.LiveServer`).
3. Right-click `index.html` in the Explorer and select **Open with Live Server**.
4. The game will launch in your default browser at `http://127.0.0.1:5500/index.html` (or your configured Live Server port).

> All graphics are rendered procedurally on the HTML5 2D Canvas and all sound effects/music are synthesized via the Web Audio API, so no external asset downloads or build steps are required.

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

1. **Bridge Calibration**: Turn the micrometer dial until the bridge height matches the level's `TARGET` millimeter value within the allowed tolerance (`±0.50 mm` in Level 1 down to `±0.08 mm` in Level 6).
2. **Marble Routes**: Clockwork marbles roll from the upper loft(s) across the calibrated bridge(s) into the emerald `GOAL` cup(s). Misaligned bridges block or deflect marbles.
3. **Pendulums & Cuckoo Weights**: From Level 2 onward, swinging pendulums and unsynchronized bobbing cuckoo weights can deflect marbles or temporarily obstruct the bridge.
4. **Gearbox Windows**: From Level 4 onward, rotating gears open and close temporary alignment windows—deliveries must be timed when the gear window is open.
5. **Pressure Gauge & Redline**: Pressure rises over time and spikes on misalignments, falls, or impacts. Vent pressure manually (`V` or click/hold gauge) and complete deliveries to vent `-24%`. Reaching **100% Pressure** triggers a **Redline Failure**.
6. **Progression & Saving**: Completing a level unlocks the next level and saves your best score in `localStorage`.

---

## Levels

1. **Level 1 — Clockmaker's Training Attic**: Two-node micrometer, stationary pendulums, no cuckoo weights, single marble route (`±0.50 mm`, 5 deliveries).
2. **Level 2 — High-Pressure Cuckoo Chamber**: Moving pendulums, active cuckoo weights, dual counter-balanced bridge sections (`±0.30 mm`, 7 deliveries).
3. **Level 3 — Twin Pendulum Laboratory**: Independent pendulum speeds, 3 micrometer nodes, dual opposing marble routes (`±0.18 mm`, 9 deliveries, both routes required).
4. **Level 4 — Gearbox Bridge Maze**: Rotating gears with temporary alignment windows, 4 micrometer nodes, 3 moving bridge sections, limited adjustment attempts (`±0.12 mm`, 10 deliveries).
5. **Level 5 — Cuckoo Chaos Tower**: 3 pendulums, 4 cuckoo weights, 5 micrometer nodes, interconnected bridge sections, pressure surge waves (`±0.10 mm`, 12 deliveries, 4+ per route).
6. **Level 6 — Master Clock Restoration**: Central Master Clock, multiple gear systems, 4-section complex bridge network, full restoration sequence (`±0.08 mm`, 14 deliveries, 5+ per route).

---

## Project Structure

```text
Cuckoo Micrometer/
├── index.html          # HTML5 Canvas, Main Menu, Instructions, Level Select, Pause & Game Over UI
├── style.css           # Responsive 16:9 layout, glassmorphic menus, level cards & transitions
├── utils.js            # Math, geometry, easing, and time-formatting utilities (GameUtils)
├── audio.js            # Web Audio API procedural sound & music engine (SoundEngine)
├── levels.js           # 6-level configurations (LEVEL_CONFIGS) & progress persistence (LevelProgressManager)
├── environment.js      # Attic/Lab/Maze/Tower/Master Clock backdrops, platforms & gear collisions
├── input.js            # Keyboard, pointer, repeat-prevention & station selection (InputManager)
├── micrometer.js       # Circular dial rotation, limits & attempt tracking (MicrometerDial)
├── bridges.js          # Adjustable/interconnected bridge sections & gear alignment windows (BridgeManager)
├── pendulums.js        # Harmonic pendulum physics & collision boundaries (PendulumManager)
├── cuckoo_weights.js   # Unsynchronized weight cycles, bridge obstruction & predictors (CuckooWeightManager)
├── marbles.js          # Marble gravity, rolling, platform/weight/gear/goal collisions (MarbleManager)
├── pressure.js         # Central pressure gauge, warning/critical zones & redline failure (PressureGauge)
├── game.js             # Main game state, requestAnimationFrame loop, HUD & screen transitions
├── assets/             # Reserved directory for optional visual assets
├── audio/              # Reserved directory for optional audio assets
└── README.md           # Documentation, controls, rules, and project structure
```
