# Apex Drive 3D — Low-Poly City Driving Simulator

A playable, responsive 3D City Driving Simulator built with **HTML5, CSS3, JavaScript, and Three.js (`GLTFLoader`)**, integrating **15 low-poly vehicles** from the official **Kenney Car Kit (CC0 1.0 Public Domain)** alongside live AI city traffic and 8 playable game modes.

## Features

- **15 Playable Low-Poly Vehicles (CC0 GLB Assets in `models/cars/`)**
  - Police Cruiser (Black & White), Yellow City Taxi, Blue Sports Car, Red Sports Car, White Striped Sports Car, White Sedan, Black Sedan, Green Pickup Truck, Blue Pickup Truck, Black SUV, Brown SUV, Yellow Delivery Truck, Blue City Bus, White Ambulance, and Red Fire Truck.
  - Interactive **3D Garage**: drag-to-rotate showcase, vehicle category & stats, custom color swatches where appropriate, coin-based unlocking, and `localStorage` persistence.
- **8 Playable City Modes**
  1. **Free Drive** — Open city roaming with any selected vehicle and respawning coins.
  2. **Police Chase** — Drive the Police Cruiser and intercept the fleeing sports car suspect.
  3. **Delivery Mission** — Pilot the Yellow Delivery Truck to 4 city cargo drop-off zones.
  4. **Taxi Mission** — Pick up 3 passengers and deliver each to their destination.
  5. **Racing Challenge** — Race against 2 AI-controlled sports cars around a 6-checkpoint downtown circuit.
  6. **Parking Challenge** — Park cleanly inside the marked Parking Plaza bay while avoiding obstacles.
  7. **Checkpoint Challenge** — Clear all 8 sequential city checkpoints before time expires.
  8. **Coin Collection** — Collect 15 golden coins scattered around the avenues.
- **Live Computer-Controlled City Traffic**
  - Multi-type AI traffic vehicles following right-hand lanes, stopping at synchronized 3D intersection traffic lights, avoiding collisions, and turning naturally through the city grid.
- **Responsive PC & Mobile Controls**
  - **PC**: `W/↑` Forward, `S/↓` Brake/Reverse, `A/←` Left, `D/→` Right, `Space` Handbrake, `C` Camera (`Chase` / `Driver` / `Far`), `L` Headlights, `R` Reset, `ESC` Pause.
  - **Mobile**: Multi-touch hold controls for steering (`◀`/`▶`), pedals (`▲`/`▼`), and `BRAKE`, plus tap-friendly HUD buttons.

## Asset License

All `.glb` vehicle models in `models/cars/` are from **Kenney Car Kit (v3.1)** by Kenney (`www.kenney.nl`), licensed under **Creative Commons Zero (CC0 1.0 Universal — Public Domain)**. See [models/cars/LICENSE.txt](models/cars/LICENSE.txt).

## Running Locally & Deployment

Because `THREE.GLTFLoader` loads `.glb` binaries via HTTP `fetch`, serve the folder over a local web server (or deploy directly to Vercel):

```bash
npx serve .
```

Vercel deployment uses static root hosting via `vercel.json` (`buildCommand: ""`, `outputDirectory: "."`).
