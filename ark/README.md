# The Ark

How big a wooden ship would hold a male and female of every animal that cannot live in the sea, with four months of food? Would it float, could it be ventilated, and would the 1909 schooner Wyoming do?

Page: `riyadh_web/site/ark/` (generated, do not edit there). Source: `page.html`.

| Step | Command (run in this folder) | Writes |
|---|---|---|
| Name every species, find weights | `python3 census.py <traits> <checklists>` | `data/census.json` |
| Food, floor, crew, ship length | `python3 size.py <checklists>` | `data/sizing.json` |
| Floating, flooding, rolling, Wyoming | `python3 export.py <checklists>` | `data/report.json`, `data/sim.json`, `species.csv` |
| Test the simulation, air cases | `node test_sim.cjs` | `data/vent.json` |
| Build both pages | `python3 build.py` | `index.html`, the site page |

`sim.js` is the engine used by both the page and the tests. The source databases are not in the repository: Mammal Diversity Database 2.5, IOC World Bird List 15.2, Catalogue of Life (Dec 2026), EltonTraits 1.0, Amniote Life-history Database, AmphiBIO, FishBase (non-commercial).

`model.py`, `final.py`, `data/results.json`, `data/ship.json` and `data/species.csv.gz` belong to the first study. Its species list was replaced because it held extinct and unnamed species.

This is a concept study, not a design to build from.
