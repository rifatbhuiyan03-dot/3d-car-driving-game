# Apex Drive 3D — Car Driving Simulator

A playable, responsive 3D Car Driving Simulator built with **HTML5, CSS3, JavaScript, and Three.js**. Designed for smooth performance on both **PC (keyboard)** and **Mobile (multi-touch)** browsers with zero external image, model, or audio dependencies.

## Features

- **6 Playable City Modes & Missions**
  1. **Free Drive** — Open city roaming with respawning bonus coins.
  2. **Checkpoint Challenge** — Pass through 8 sequential glowing checkpoints within the time limit.
  3. **Parking Challenge** — Navigate around obstacles into the Parking Plaza and park cleanly inside the bay.
  4. **Coin Collection** — Collect 15 golden coins across the city avenues before time runs out.
  5. **Obstacle Challenge** — Slalom through barriers and knockable traffic cones on the Southern Proving Course.
  6. **Time Trial** — High-speed perimeter ring-road sprint to the Finish Arch.
- **4 Unlockable 3D Vehicles & Garage**
  - **BMW M4 Competition** (4-door sports sedan in British Racing Green), **Urban RS Hatch**, **Titan X5 SUV**, and **Hyperion GT-R**.
  - Catmull-Rom smooth lofted body surfaces, twin-kidney grille, 4 doors & handles, transparent windows with visible interior & rotating steering wheel, carbon-fiber roof, forged Y-spoke alloy wheels, and 8 metallic paint finishes.
- **Driving Physics & Cameras**
  - Smooth acceleration, braking, reverse gear, handbrake drifting, suspension pitch/roll, dynamic brake/reverse lights, and capsule collision resolution.
  - 3 Camera Modes: **Chase**, **First-Person Driver**, and **Far Overhead** (`C` key or HUD camera button).
- **Procedural 3D City & Audio**
  - City road grid, intersections with crosswalks, downtown towers, suburban houses, Central Park fountain, Parking Plaza, street lights, traffic signs, and dynamic sun shadows.
  - Web Audio API synthesizer for dynamic engine RPM hum, tire skid noise, coin/checkpoint chimes, and collision effects.
- **Responsive PC & Mobile Controls**
  - **PC**: `W/↑` Forward, `S/↓` Brake/Reverse, `A/←` Left, `D/→` Right, `Space` Handbrake, `C` Camera, `L` Headlights, `R` Reset, `ESC` Pause.
  - **Mobile**: Multi-touch hold buttons for steering (`◀`/`▶`), pedals (`▲`/`▼`), and `BRAKE`, plus touch-friendly HUD controls.

## Project Structure

```text
Car game/
├── index.html           # App shell, menus, HUD, and touch controls
├── vercel.json          # Vercel static deployment & header configuration
├── .gitignore           # Git ignore rules
├── README.md            # Project documentation
├── css/
│   └── styles.css       # Responsive UI, HUD, and mobile styles
├── vendor/
│   └── three.min.js     # Bundled Three.js (r147 UMD) for offline/production reliability
└── js/
    ├── config.js        # Cars, colors, missions, and localStorage manager
    ├── audio.js         # Procedural Web Audio API sound engine
    ├── textures.js      # Procedural CanvasTexture generators
    ├── carBuilder.js    # Smooth Catmull-Rom lofted 4-door BMW M4 & garage fleet
    ├── world.js         # Restored city map with architectural LOD buildings & traffic lights
    ├── physics.js       # Vehicle physics & collision detection
    ├── input.js         # Keyboard + multi-touch pointer input
    ├── missions.js      # Mission rules, markers & scoring
    └── game.js          # Main loop, cameras, minimap & UI controller
```

## Running Locally

Because all assets (`vendor/three.min.js`, procedural textures, models, and audio) are self-contained using relative paths:

- **Option 1 (Direct)**: Double-click `index.html` to open it in any modern browser.
- **Option 2 (Local Server)**: Serve the folder with any static server, for example:
  ```bash
  npx serve .
  ```
  Then open the displayed `http://localhost:...` URL.

## Uploading to GitHub

1. Create a new empty repository on [GitHub](https://github.com/new) (e.g., `apex-drive-3d`). Do not initialize it with a README or `.gitignore`.
2. Open a terminal inside the project folder (`Car game`) and run:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Apex Drive 3D Car Driving Simulator"
   git branch -M main
   git remote add origin https://github.com/<YOUR_USERNAME>/apex-drive-3d.git
   git push -u origin main
   ```

## Deploying to Vercel

### Option A: Vercel Dashboard (Recommended)
1. Go to [vercel.com/new](https://vercel.com/new) and import your GitHub repository.
2. Confirm the project settings (already pre-configured in `vercel.json`):
   - **Framework Preset**: `Other`
   - **Root Directory**: `./`
   - **Build Command**: *(leave empty / none)*
   - **Output Directory**: `.`
3. Click **Deploy**. Your game will be live at `https://<your-project>.vercel.app`.

### Option B: Vercel CLI
```bash
npm i -g vercel
vercel
# Follow prompts, then deploy to production:
vercel --prod
```
