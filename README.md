# EARTH: Ocean Life

A procedural, browser-based marine-life simulation. Experience an ocean ecosystem from the perspective of a reef fish.

## Run

```bash
npm install
npm run dev
```

Open the URL printed by Vite. Requires a modern browser with WebGL2 support.

## Controls

- **W / S**: swim forward / backward
- **A / D**: turn
- **Arrow Up / Down**: dive / ascend
- **Shift**: sprint
- **Mouse drag**: orbit camera
- **Mouse wheel**: zoom
- **Space**: pause simulation
- **E**: release an egg when near a compatible, mature, well-fed mate
- **R**: restart

## Prototype features

- Procedural reef terrain, corals, kelp, rocks, and articulated fish anatomy (tapered bodies, paired fins, tails); no external art assets.
- Underwater fog, sunlight shafts, animated water surface, suspended particles.
- Playable fish with energy, hunger, growth and aging.
- Cohesion/alignment/separation schooling, predator avoidance, prey selection, plankton feeding and pursuit.
- Day/night cycle and an autonomous lifecycle: eggs, hatching, juvenile growth, mating, feeding, predation, starvation and old age.
- The player starts as a juvenile; reproduction requires maturity, energy and a nearby compatible partner. After death, the ecosystem continues until restart.
- Ecological time is compressed (60 seconds per simulated day); the generic species parameters are gameplay approximations, not measured biological lifespans. Population includes eggs and is capped at 145.
- Deterministic world generation from a seed.

## Quality checks

Run `npm test` for steering, predator, procedural fish and lifecycle regression tests. GitHub Actions runs tests and the Vite production build on every push and pull request. Rendering and visual quality still require browser playtesting.

## Roadmap

1. Species-driven locomotion and perception, ecological food-web simulation.
2. Streamed biomes and scalable world generation.
3. Higher-fidelity physically based rendering, volumetrics and GPU instancing.
4. Lifecycle, reproduction, migration and save/load.
5. Profiling, automated playtests and biological validation.

This is an early interactive prototype, not an AAA-quality finished game.

## Browser smoke test

After installing dependencies, run `npx playwright install chromium` and `npm run test:browser`.
The test loads the production build, enters the reef, checks dive controls and mating feedback, waits for an autonomous hatch, and captures screenshots under `artifacts/`. It also records approximate frame rate in the headless software renderer and fails on browser errors. GitHub Actions uploads the screenshots as a workflow artifact.

Static terrain decorations are grouped by material into 24 m spatial cells to reduce draw submissions while preserving frustum culling. The ocean surface and wildlife remain separate dynamic objects.
