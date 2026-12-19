# EARTH: Ocean Life

A browser-based, original procedural marine-life simulation. Choose a juvenile
reef fish, reef shark, or bottlenose dolphin and become part of a persistent
local food web rather than a human diving through it.

## Run

```bash
npm install
npm run dev
```

Open the URL printed by Vite. Requires WebGL2; no downloaded art assets or
textures are used. A desktop keyboard and mouse are recommended.

## Controls

- **W / S**: swim forward / slow or reverse (depending on species)
- **A / D**: turn
- **Arrow Up / Down**: ascend / dive
- **Shift**: faster swimming at greater energy cost
- **Mouse drag / wheel**: orbit / zoom the third-person camera
- **C**: switch between following the animal and its first-person view
- **Q**: sense nearby food; reports direction and approximate distance
- **E**: mate when close to a compatible, mature, well-fed animal
- **Space**: pause simulation
- **R**: restart and choose a new species

## Playable archetypes

| Animal | Locomotion | Food / perception | Reproduction |
|---|---|---|---|
| Reef fish | Agile lateral tail strokes; can reverse | Plankton, broad directional perception, schooling | Eggs drift and hatch |
| Reef shark | Continuous swimming, slower turning, lateral tail strokes | Hunts fish; local and forward sensory range | Live young following a gestation period |
| Bottlenose dolphin | Vertical strokes of horizontal flukes | Hunts fish, pod cohesion, simplified acoustic perception | Live young; must surface to replenish oxygen |

The player starts as a juvenile. Species identity controls movement, senses,
growth, energy consumption, mating compatibility, offspring and breathing.
Autonomous animals use the same life and diet rules as the player. Dolphins
independently surface when oxygen runs low; developing live young are lost if
their carrier dies. Sharks and dolphins hunt reef fish, not one another.
The ecosystem continues even after the player dies.

The reef is a finite procedural test environment, not yet a streamed global
ocean. There are deterministic schools of fish, plankton, ocean-current
advection, coral gardens, seaweed, moving caustic patterns and water surface,
light shafts, marine particles and a compressed day/night cycle. Static
terrain meshes are batched by material and spatial cell. Plankton are rendered
through a single dynamic points buffer. Simulation runs in fixed 30 Hz steps
with capped catch-up time.

## Scientific scope

The three archetypes represent general anatomical and ecological differences
rather than scientifically calibrated individual species. All speeds,
distances, lifespans, gestation, oxygen budgets, feeding and growth are
compressed/tuned for gameplay (60 seconds per simulated day). The reef shark
is inspired by live-bearing reef sharks such as the blacktip reef shark.
Dolphin calves are not yet nursed; the juvenile starts independently. The
Q display is an accessibility abstraction, not a reconstruction of actual
sensory experience or a physical acoustic wave simulation.

Background references:
- [NOAA Fisheries — Common bottlenose dolphin science](https://www.fisheries.noaa.gov/species/common-bottlenose-dolphin/science)
- [Shark Research Institute — Blacktip reef shark](https://www.sharks.org/blacktip-reef-shark-carcharhinus-melanopterus)

## Quality checks

```bash
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

The browser smoke test uses the production build, plays all three species,
tests juvenile status, diving, mating feedback, autonomous hatching,
perception, camera switching and dolphin breathing, records approximate
headless frame rates, checks for browser errors and captures screenshots under
`artifacts/`. Set `BROWSER_EXECUTABLE` to an installed Chromium binary if
necessary. GitHub Actions runs tests and the build and uploads screenshots.

## Roadmap

1. More anatomically accurate procedural models and physically based materials,
   skeletal locomotion and improved sensory perception.
2. Streamed biomes from shallow coral reefs and kelp forests to abyssal
   environments; more species and scalable food webs.
3. Water optics and volumetric light transport, GPU instancing and WebGPU.
4. Migration, persistent populations, kinship and nursing, save/load.
5. Continued visual inspection, profiling, playtesting and biological validation.

This remains an early playable prototype, not an AAA-quality finished game.
