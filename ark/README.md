# The Ark

What would it take to keep a male and female of every land and freshwater species, subspecies and breed alive at sea for four months? The answer here is a fleet of twelve 140 m wooden ships, with expected losses. Evidence: `../reports/Living four months on the ark.md`.

Page: `riyadh_web/site/ark/` (generated, do not edit there). Source: `page.html`.

| Step | Command (run in this folder) | Writes |
|---|---|---|
| Name every species, find weights | `python3 census.py <traits> <checklists>` | `data/census.json` |
| Name every breed, match official totals | `python3 breeds.py <vbo.obo> <saved list pages>` | `data/breeds.json`, `breeds.csv` |
| Size the fleet, check each hull afloat | `python3 fleet.py <checklists>` | `data/fleet.json` |
| Give every pair a ship and deck | `python3 manifest.py <checklists>` | `data/ships.json`, `herd.json`, `species.csv`, `subspecies.csv` |
| Data for the simulation | `python3 simdata.py` | `data/sim.json`, `data/imo.json` |
| Test the simulation, air cases | `node test_sim.cjs` | `data/vent.json` |
| Build both pages | `python3 build.py` | `index.html`, the site page |

`sim.js` is the engine used by both the page and the tests. The source databases are not in the repository: Mammal Diversity Database 2.5, IOC World Bird List 15.2, Catalogue of Life (Dec 2026), EltonTraits 1.0, Amniote Life-history Database, AmphiBIO, Vertebrate Breed Ontology (Nov 2026), FCI nomenclature, FishBase (non-commercial).

`model.py`, `final.py`, `data/results.json`, `data/ship.json` and `data/species.csv.gz` belong to the first study; `export.py` and `data/report.json` to the single-ship design. Its species list was replaced because it held extinct and unnamed species.

This is a concept study, not a design to build from.
