# Apex Drive 3D — City Driving Simulator

A playable, responsive 3D City Driving Simulator built with **HTML5, CSS3, JavaScript, and Three.js (`GLTFLoader`)**, powered exclusively by the provided `BMW.glb` 3D vehicle model in `models/Cars models/` alongside live AI city traffic and 8 playable game modes.

## Features

- **Provided Original 3D Vehicle (`models/Cars models/BMW.glb`)**
  - Preserves all original body colors, paint materials, decals, windows, glass, headlights, taillights, and gold-lip alloy wheels with separated rotating & steering front/rear wheels.
  - Interactive **3D Garage** turntable showcase with drag-to-rotate preview, performance stats, and consistent Garage-to-gameplay vehicle instantiation.
- **8 Playable City Modes**
  1. **Free Drive** — Open city roaming with respawning coins and live traffic.
  2. **Highway Pursuit** — Intercept the fleeing street racer across city streets.
  3. **Delivery Mission** — Complete 4 commercial drop-off stops before the deadline.
  4. **Express Transfer** — Pick up 3 passengers and deliver each safely.
  5. **Racing Challenge** — Battle 2 AI rivals around a 6-checkpoint downtown circuit.
  6. **Parking Challenge** — Park cleanly inside the marked Parking Plaza bay.
  7. **Checkpoint Challenge** — Clear all 8 sequential city checkpoints before time expires.
  8. **Coin Collection** — Collect 15 golden coins scattered around the avenues.
- **Responsive PC & Mobile Controls**
  - **PC**: `W/↑` Forward, `S/↓` Brake/Reverse, `A/←` Left, `D/→` Right, `Space` Handbrake, `C` Camera (`Chase` / `Driver` / `Far`), `L` Headlights, `R` Reset, `ESC` Pause.
  - **Mobile**: Multi-touch hold controls for steering (`◀`/`▶`), pedals (`▲`/`▼`), and `BRAKE`, plus tap-friendly HUD buttons.

## Running Locally & Deployment

Serve the project folder over a local web server (or deploy directly to Vercel via `vercel.json`):

```bash
npx serve .
```
