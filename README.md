# Apex Drive 3D — City Driving Simulator

A playable, responsive 3D City Driving Simulator built with **HTML5, CSS3, JavaScript, and Three.js (`GLTFLoader`)**, integrating your organized GLB asset library across `models/Cars models/`, `models/City models/`, and `models/Tree models/`.

## Integrated 3D Assets

- **Vehicles (`models/Cars models/`)**
  - `BMW.glb` — BMW E46 M3 GTR (split & axle-locked rotating/steering wheels)
  - `Cars.glb` — Classic Muscle SS (split rubber tire + deep-dish rim wheels)
  - `cars3.glb` — V8 Muscle Eleanor (combined chassis/wheel geometry)
  - `carss.glb` — Apex GT Hypercar (combined chassis/wheel geometry)
  - Includes **Garage 3D showcase**, Previous/Next switching, `Original Color` vs `Custom Color` palette + HEX picker + `Reset Color`, and direct Garage-to-gameplay vehicle synchronization.
- **City (`models/City models/city.glb`)**
  - Extracted real 3D architectural building clusters placed along the connected 5×5 asphalt street grid, raised sidewalks, intersections, traffic lights, road signs, streetlights, Parking Plaza, and Central Park.
- **Trees (`models/Tree models/`)**
  - `tree1.glb` & `tree2.glb` rendered via `THREE.InstancedMesh` along sidewalks, boulevards, and Central Park without blocking roads.

## Controls

- **PC**: `W/↑` Forward, `S/↓` Brake/Reverse, `A/←` Left, `D/→` Right, `Space` Handbrake, `C` Camera (`Chase` / `Driver` / `Far`), `L` Headlights, `R` Reset, `ESC` Pause.
- **Mobile**: Multi-touch hold controls for steering (`◀`/`▶`), pedals (`▲`/`▼`), and `BRAKE`.
