# Primordia — Chemistry to Creatures

A procedural evolution sandbox in HD pixel art (canvas 2D). A lifeless, randomly generated planet orbits a real star, always inside the star's habitable zone. Whether it is actually warm depends on its air: young planets start as hot steamy CO₂ worlds, and some end up frozen. The universe has two engines only: **physics** and **chemistry**. Every element of the periodic table has an interaction value with every other element, and everything else follows from that and from physics: what the air keeps, what reacts, which metals enzymes use, whether life appears at all, what it looks like, and what survives.

Open `index.html` in a browser (it also works from `file://`). UI in English.

## Playing

- **Zoom** with the mouse wheel, pinch, the slider or `+`/`-`, through five scales:
  1. **Star:** the star system, with the orbit and moon.
  2. **Globe:** the rotating planet, with clouds and ice.
  3. **Map:** top-down terrain, with overlays for temperature, life, your lineage, prebiotic promise, species and any element.
  4. **Life:** individual organisms you can watch, from bacteria about 50 px across down at the deepest zoom, up to animals. They swim by real low-Reynolds-number physics, with Brownian jitter; bacteria run and tumble up food gradients. They feed and divide, predators chase and engulf prey, and the dead burst. Before life appears, lipid vesicles holding RNA strands form, grow and bud. Every body is built from its genes.
  5. **Atoms:** a live box of atoms sampled from the water or air at that spot. Bonds form and break by the same energies the planet uses.
- **Pan** by dragging or with the arrow keys. Double-click to zoom in on a place.
- **Time:** pause (`Space`), **real time (1 s/s)**, 1 min/s, 1 h/s (cells divide), 1 day/s, 1 yr/s, 1 kyr/s, 100 kyr/s, 3 Myr/s, **10 Myr/s** or MAX. At high speeds each planet step covers up to a million years. Every model integrates its step, gas exchange in short sub-steps, or counts events per step (mutations, migrations), so evolution keeps its pace per year. Pausing freezes everything, atoms and cells included. At slow speeds the clock shows the year, the day and the planet's local time, the globe and map turn through day and night, and light in the Life scale follows the sun.
- **Watch it:** when life appears, the notice offers a button that takes you to the first cells, at one hour per second. Click an individual to inspect it, then **Track this individual** to follow it.
- **Inspect** (click): a place (temperature, pressure, pH, dissolved molecules, elements), an organism or a species. An organism shows an animated portrait and its genome: domain, enzymes and their metal cofactors, tolerances, body plan, top speed, and how thick its legs are against what gravity requires.
- **Life tab:** biomass and diversity, the phylogenetic tree, the species list, and a chronicle of origins, innovations and extinctions. Mark a lineage with **★** to favourite it, and **Follow ★** keeps the camera on it.
- **Planet tab:** star and orbit, the habitable-zone bar (where the planet sits now and in 2 billion years), atmosphere, Jeans escape per gas, carbon cycle (volcanoes, land and seafloor weathering) and a history chart.
- **Elements tab:** the periodic table coloured by how strongly the selected element bonds with each of the others, its best partners, and a map overlay of where it is.
- **Cataclysm tab:** pick an event, set its size, click a target (`Esc` cancels). The choices are an asteroid impact (size, speed, composition), a supervolcano, flood basalts, a gamma-ray burst, a stellar superflare, a global glaciation or ocean anoxia. A report of species lost follows some time later.
- **New planet** takes a seed (the same seed gives the same planet). **Save** and **Load** use the browser's storage; saves are gzip-compressed, since an evolved world holds thousands of genomes. The game also autosaves every two minutes.
- **Phones and tablets**, upright or sideways:
  - upright, the panel is a bottom sheet; sideways, it is a drawer from the right;
  - a speed menu and a ⋮ menu (New, Save, Load, Full screen) replace the button rows;
  - tap to inspect, double-tap to zoom in, pinch to zoom.
- **Full screen:** the ⛶ button or `F` (where the browser allows it; iPhone Safari does not).

**The great transitions** are announced in the chronicle as they happen:

- oxygenic photosynthesis;
- endosymbiosis (the first eukaryote) and the first alga;
- multicellular life;
- eyes, fins and legs;
- life on land;
- bodies over a millimetre.

In test runs on hospitable planets they came within roughly 0.1–0.9 billion years of the origin of life. Nothing is scheduled, so planets differ. Some stay microbial for a long time. On some, large algae come to dominate; on others hunters and prey keep an arms race going.

Abiogenesis is slow on purpose. A young planet must first cool, as weathering draws its CO₂ down over tens of millions of years. Then on a good planet the first protocell usually appears after one to a few hundred million years at high speed. On a hostile one it may never appear.

## How it works

| Module | What it does |
| --- | --- |
| `js/elements.js` | All 118 elements with real data: mass, Pauling electronegativity, melting and boiling points, density, crustal abundance, covalent radius. Derived: block, group, category, valence, metal flag, homonuclear bond energy, colours. |
| `js/chemistry.js` | The 118×118 interaction matrix. Bond energies are measured where known, otherwise from Pauling's rule `D(A–B) = ½(D_AA + D_BB) + 96.5·Δχ²`. Each pair also gets a bond character (covalent, polar, ionic, metallic, none). About 30 molecules are stored as bond lists; reaction enthalpies follow from Hess's law, rates from Arrhenius, equilibria from ΔG = ΔH − TΔS. Enzymes lower activation energy, and how well a metal cofactor fits follows the Sabatier principle on the interaction values. |
| `js/planet.js` | Star (main-sequence mass–luminosity–lifetime, faint young star) and its habitable zone (Kopparapu et al. 2013). The orbit always lies inside the zone at the starting age. Also gravity, escape velocity, plates, terrain, hydrothermal vents, volcanoes, and the volatile inventory: young planets start with tens of bar of CO₂. Jeans escape decides which gases stay. |
| `js/climate.js` | Grey-atmosphere greenhouse: CO₂ with collision-induced absorption, saturating water vapour, CH₄, clouds' longwave effect and pressure broadening. Also Rayleigh scattering of thick air, a runaway greenhouse above the Simpson–Nakajima limit, ice–albedo feedback, Hadley-band rainfall, Clausius–Clapeyron boiling point, UV and ozone, and lightning. Calibrated to: Earth ≈ 288 K, a faint young Sun warmed by ~0.3 bar CO₂, the outer edge of the zone at ~8 bar, a young 50-bar world at ~430 K with liquid oceans, runaway inside the inner edge, and snowball without CO₂. |
| `js/geochem.js` | Per-cell ocean chemistry: prebiotic syntheses (HCN, formaldehyde, Strecker amino acids, formose sugars, nucleotides, Fischer–Tropsch lipids, peptides and RNA on clay), photolysis, outgassing, weathering (Walker–Hays–Kasting), Henry's law exchange, escape and ocean mixing. Carbon is conserved through methane photolysis (back to CO₂) and formaldehyde synthesis, which uses up its reductant. Land weathering is supply-limited; seafloor weathering (Sleep & Zahnle 2001) cools a young CO₂ world. |
| `js/abiogenesis.js` | Origin of life as a Poisson process driven by local RNA, peptide and lipid levels, energy and a temperature window. |
| `js/genome.js` | Enzymes (one reaction each, with efficiency and a metal cofactor), tolerances and mutation rate, plus a **developmental body genome**. Cell genes: shape (aspect, curvature, lobes), wall, silica frustule or chalk plates, flagella (number, length, placement), cilia, eyespot, gas vesicles, colonies. Body genes for multicellular life: symmetry, Hox-like segments with duplication, a width profile, appendages (fins, legs with joints and thickness, tentacles, spines), eyes, antennae, jaws, tail fin, skeleton and pattern. The phenotype is physics: Stokes drag and flagellar or ciliary thrust for cells; fineness ratio, fins and undulation for swimmers; legs that must carry the weight at the planet's gravity (stress ∝ m·g / thickness²). Also sensing range, prey-size window from the mouth, armour, and organ costs. Endosymbiosis turns a cell into a eukaryote once there is free oxygen, and later may give it chloroplasts. Multicellularity needs a eukaryote. |
| `js/life.js` | Demes (one genotype in one cell, with biomass in mol C) compete for light, H₂, sulfide, organic matter and prey. Metabolism exchanges real gases with the air: methanogens make CH₄, photosynthesis releases O₂, and burial of dead matter leaves oxygen behind. Weathering of that buried carbon and of reduced minerals removes it again over a few million years, and neither carbon nor oxygen can be used that is not there. Mutations sweep demes according to their selective advantage. Gene flow mixes the genomes of connected populations: traits blend, and pathways spread but are never erased. Isolated populations drift apart into new species. Ecology: hunters see the prey their mouth suits; predation pressure falls on prey that are bigger, armoured or faster; colonies protect cells from being swallowed. A single cell much larger than 50 µm starves inside. Bodies beyond 0.1 mm need oxygen, from ~0.0004 bar at 0.1 mm to ~0.1 bar at 1 m, so animals wait for an oxygenated world, as on Earth. Algae making their own oxygen are exempt. A multicellular body cannot be both a good photosynthesiser and a good hunter, so lineages split into algae and animals. |
| `js/micro.js` | The micro world at the Life scale: individuals sampled from the planet's populations in the cell under the camera, in a dense patch (a mat, bloom or vent plume). It covers low-Reynolds swimming with Brownian rotation (kT / 8πηr³), run-and-tumble chemotaxis on a local food field, inertial animals, feeding, binary fission at size-scaled doubling times, predation and lysis, plus prebiotic vesicles and marine snow. It never feeds back into the planet model. |
| `js/events.js` | Cataclysms built on the same physics: impacts (Collins et al. crater scaling, fireball, dust winter, delivered elements), sulfate aerosols, CO2 from flood basalts, ozone loss, solar dimming, anoxia. |
| `js/world.js` | Simulation loop with adaptive time steps (fine during events), history and chronicle. |
| `js/render/*` | HD pixel art: one art pixel per CSS pixel, nearest-neighbour upscaled. Tones are banded, with ordered (Bayer) dithering, 1-px outlines, shaded spheres and bodies. Star system with limb darkening and the habitable zone (`astro.js`); globe with real sunlight at slow speeds. The zoomed map (`map.js`) gets relief noise that refines with zoom and domain-warped biome borders, and is cached and refined progressively. Organisms (`organism.js`) are built part by part from their genes, with pigments from their metabolism; atom box in `molecular.js`. Plant colours follow the star's spectrum. |
| `js/ui.js`, `js/main.js`, `js/camera.js`, `js/save.js` | Interface, input, continuous log-scale zoom with cross-fades between scales, save and load. |

All scripts are plain classic scripts sharing the `window.PR` namespace. No build step or dependencies.

## Tests

```
node primordia/tests/run.js      # unit tests (Node)
node primordia/tests/smoke.js    # browser smoke test (Playwright): every scale, every tab, every event, save/load, fps
```

The unit tests check:

- the element table;
- Pauling energies against reference values;
- that every reaction is atom-balanced and that the enthalpy signs are right;
- Jeans escape;
- that planets are deterministic per seed and meet the prebiotic constraints;
- long runs and cataclysms without NaN or negative values;
- the climate calibration points above, that every planet orbits inside its habitable zone, and that young planets start hot and cool;
- that forced life spreads and speciates;
- that photosynthesis makes no oxygen without CO2 (mass balance);
- that mutation is deterministic per seed;
- that body genes always give finite phenotypes, that multicellularity needs a eukaryote, that fins speed swimmers and armour slows them, that legs must be thicker under higher gravity, and that bacteria swim at µm/s;
- that micro-world individuals swim, divide at real doubling times and come only from the populations present.
