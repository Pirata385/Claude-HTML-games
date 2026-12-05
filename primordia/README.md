# Primordia — Chemistry to Creatures

A procedural evolution sandbox in pixel-art canvas 2D. A lifeless, randomly generated planet orbits a real star. The universe has two engines only: **physics** and **chemistry**. Every element of the periodic table has an interaction value with every other element, and everything else follows from that and from physics: what the air keeps, what reacts, which metals enzymes use, whether life appears at all, and what survives.

Open `index.html` in a browser (it also works from `file://`). UI in English.

## Playing

- **Zoom** with the mouse wheel, pinch, the slider or `+`/`-`, through five scales:
  1. **Star:** the star system, with the orbit and moon.
  2. **Globe:** the rotating planet, with clouds and ice.
  3. **Map:** top-down terrain, with overlays for temperature, life, your lineage, prebiotic promise, species and any element.
  4. **Life:** procedurally drawn organisms (microbes with flagella, jellies, segmented animals with IK legs, plants, sessile forms) at the spot you zoomed into.
  5. **Atoms:** a live box of atoms sampled from the water or air at that spot. Bonds form and break by the same energies the planet uses.
- **Pan** by dragging or with the arrow keys. Double-click to zoom in on a place.
- **Time:** pause (`Space`), 1 kyr/s, 100 kyr/s, 3 Myr/s or MAX.
- **Inspect** (click): a place (temperature, pressure, pH, dissolved molecules, elements), an organism (genome, enzymes and their metal cofactors, tolerances, body plan) or a species.
- **Life tab:** biomass and diversity, the phylogenetic tree, the species list, and a chronicle of origins, innovations and extinctions. Mark a lineage with **★** to favourite it, and **Follow ★** keeps the camera on it.
- **Planet tab:** star and orbit, atmosphere, Jeans escape per gas, carbon cycle and a history chart.
- **Elements tab:** the periodic table coloured by how strongly the selected element bonds with each of the others, its best partners, and a map overlay of where it is.
- **Cataclysm tab:** pick an event, set its size, click a target (`Esc` cancels). The choices are an asteroid impact (size, speed, composition), a supervolcano, flood basalts, a gamma-ray burst, a stellar superflare, a global glaciation or ocean anoxia. A report of species lost follows some time later.
- **New planet** takes a seed (the same seed gives the same planet). **Save** and **Load** use the browser's storage; the game also autosaves every two minutes.

Abiogenesis is slow on purpose. On a good planet the first protocell usually appears after tens to a few hundred million years at high speed. On a hostile one it may never appear.

## How it works

| Module | What it does |
| --- | --- |
| `js/elements.js` | All 118 elements with real data: mass, Pauling electronegativity, melting and boiling points, density, crustal abundance, covalent radius. Derived: block, group, category, valence, metal flag, homonuclear bond energy, colours. |
| `js/chemistry.js` | The 118×118 interaction matrix. Bond energies are measured where known, otherwise from Pauling's rule `D(A–B) = ½(D_AA + D_BB) + 96.5·Δχ²`. Each pair also gets a bond character (covalent, polar, ionic, metallic, none). About 30 molecules are stored as bond lists; reaction enthalpies follow from Hess's law, rates from Arrhenius, equilibria from ΔG = ΔH − TΔS. Enzymes lower activation energy, and how well a metal cofactor fits follows the Sabatier principle on the interaction values. |
| `js/planet.js` | Star (main-sequence mass–luminosity–lifetime, faint young star), orbit, gravity, escape velocity, plates, terrain, hydrothermal vents, volcanoes, initial atmosphere. Jeans escape decides which gases stay. |
| `js/climate.js` | Grey-atmosphere greenhouse (CO2, H2O, CH4, with pressure broadening), ice–albedo feedback, Hadley-band rainfall, clouds, Clausius–Clapeyron boiling point, UV and ozone, lightning. |
| `js/geochem.js` | Per-cell ocean chemistry: prebiotic syntheses (HCN, formaldehyde, Strecker amino acids, formose sugars, nucleotides, Fischer–Tropsch lipids, peptides and RNA on clay), photolysis, outgassing, weathering (Walker–Hays–Kasting), Henry's law exchange, escape, ocean mixing. |
| `js/abiogenesis.js` | Origin of life as a Poisson process driven by local RNA, peptide and lipid levels, energy and a temperature window. |
| `js/genome.js` | Enzymes (one reaction each, with efficiency and a metal cofactor), tolerances, body plan and mutation rate. Mutations: point changes, cofactor swaps, gene duplication, rare neofunctionalisation into a related pathway, deletion, and body-plan changes. A neutral molecular clock adds to genetic distance. |
| `js/life.js` | Demes (one genotype in one cell, with biomass in mol C) compete for light, H2, sulfide, organic matter and prey. Metabolism exchanges real gases with the air: methanogens make CH4, photosynthesis releases O2, burial of dead matter leaves oxygen behind, and weathering of that buried carbon and of reduced minerals removes it again over a few million years. Carbon is never fixed from CO2 that is not there. Mutations sweep demes by their selective advantage; gene flow holds connected populations together, and isolated ones drift apart into new species. |
| `js/events.js` | Cataclysms built on the same physics: impacts (Collins et al. crater scaling, fireball, dust winter, delivered elements), sulfate aerosols, CO2 from flood basalts, ozone loss, solar dimming, anoxia. |
| `js/world.js` | Simulation loop with adaptive time steps (fine during events), history and chronicle. |
| `js/render/*` | Low-resolution framebuffer, scaled up nearest-neighbour: star system and globe (`astro.js`), map and overlays (`map.js`), organisms (`organism.js`), atom box (`molecular.js`). Plant colours follow the star's spectrum. |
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
- that forced life spreads and speciates;
- that photosynthesis makes no oxygen without CO2 (mass balance);
- that mutation is deterministic per seed.
