# Cuckoo Tachometer

A browser-based 2D steampunk action-puzzle game built with **HTML5**, **CSS3**, **Vanilla JavaScript**, **HTML5 Canvas**, and the **Web Audio API**.

## Features
- Antique clockmaker's attic environment with rotating gears, wooden platforms, cuckoo chalets, and glowing status indicators.
- Two mechanically coupled flywheels driven by a tensioned mainspring.
- Pendulum-chime escapement timing with `PERFECT`, `GOOD`, `OFF-BEAT`, and `BLOCKED` feedback.
- Friction Chamber thermal management (`High Friction` vs. `Zero Friction` with 2x score multiplier).
- Unsynchronized moving cuckoo weights with collision detection and gear-tug surges.
- Synthesized mechanical clockwork sound effects with mute toggle (zero external assets or dependencies).
- Persistent best scores and star ratings saved in `localStorage`.

## Four Playable Levels
1. **Clockwork Basics** (30s) — Two coupled flywheels, pendulum timing, and live tutorial guidance.
2. **The Friction Chamber** (40s) — Toggle High Friction / Zero Friction while managing brake heat.
3. **Cuckoo Chaos** (45s) — Navigate two unsynchronized cuckoo weights blocking node escapements.
4. **The Grand Clock** (60s) — Escalating quarter-hour phases with three cuckoo weights including a central pendulum obstacle.

## Controls
- **`1` / `2`** (or click flywheel): Select Node 1 or Node 2
- **`SPACE`** (or click **Strike Pendulum Chime**): Activate pendulum chime
- **`F`** (or click **Friction Switch** / canvas lever): Toggle friction state (Levels 2–4)
- **`ESC`**: Pause / Resume
- **`R`**: Restart current level

## How to Run Locally
Open `index.html` directly in **Google Chrome**, or serve the folder locally:
```powershell
python -m http.server 8000
```
Then visit `http://localhost:8000`.
