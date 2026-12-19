# Visualising the molecules of a minimal or synthetic cell: tools, data and design practice

Scope: approaches to an accurate, compelling web visualisation and explanatory figures of a synthetic cell. The cell is a lipid vesicle containing ribosomes, translation factors, RNA polymerase, tRNAs, DNA and metabolites, and the notes cover the range from single proteins to the whole cell at mesoscale. Research date: 2026-12-19. Each claim has an inline source. Anything without a source is listed under Gaps.

## Context: the UMN "cell from scratch" (SpudCell) and why it shapes the visual

### Takeaway
The UMN "cell from scratch" is **SpudCell**, from the Adamala and Engelhart labs. It is a liposome that runs a commercial 36-enzyme DNA-to-protein kit, replicates a tiny genome and divides without a cytoskeleton. It cannot make its own ribosomes, which arrive from separate "feeder" liposomes. A faithful visual therefore has to show a reconstituted, non-living system, not a bacterium.

### Cited Findings
- The UMN team (Kate Adamala, Aaron Engelhart) announced SpudCell on July 1, 2026. It is a synthetic cell built from non-living chemicals that grows, replicates its DNA and divides — [CBS UMN](https://cbs.umn.edu/blog-posts/worlds-first-synthetic-cell-complete-life-cycle); [Quanta](https://quantamagazine.org/for-the-first-time-a-cell-built-from-scratch-grows-and-divides-20260701)
- Components:
  - Liposome membrane.
  - A commercial pack of 36 enzymes that reads DNA and makes protein.
  - A DNA replication system adapted from Mutschler and Danelon.
  - Feeder liposomes that carry sugar, lipids, enzymes, tRNA and ribosomes, and fuse with the cell through a modified membrane protein.
  - A tiny genome with no metabolic genes.

  Source: [Quanta](https://quantamagazine.org/for-the-first-time-a-cell-built-from-scratch-grows-and-divides-20260701)
- Division happens when membrane protein tags recruit proteins that crowd around and bend the membrane, after the mechanism described by Lipowsky. There is no cytoskeleton — [Quanta](https://quantamagazine.org/for-the-first-time-a-cell-built-from-scratch-grows-and-divides-20260701)
- The work is a preprint posted to bioRxiv on July 2, 2026 (doi 10.64898/2026.07.01.735724) and was not peer-reviewed at the time of reporting — [Quanta](https://quantamagazine.org/for-the-first-time-a-cell-built-from-scratch-grows-and-divides-20260701)
- Adamala says SpudCells are not alive. They cannot make ribosomes, which she calls the hardest remaining part — [Quanta](https://quantamagazine.org/for-the-first-time-a-cell-built-from-scratch-grows-and-divides-20260701); [CTV/Science News coverage](https://www.ctvnews.ca/sci-tech/article/scientists-say-they-have-built-a-cell-from-scratch-for-the-first-time/)
- Adamala and colleagues founded Biotic, a non-profit or public-benefit organisation, to share open tools and data — [KSTP](https://kstp.com/?p=3967423); [Quanta](https://quantamagazine.org/for-the-first-time-a-cell-built-from-scratch-grows-and-divides-20260701)

### Inferences
- The "36 enzymes" kit is very likely a PURE-type reconstituted translation system. It should not be labelled "PURE" in a figure until the preprint confirms it.
- The most honest picture is not a crowded bacterium. It is a vesicle whose interior holds a known, defined list of purified components, plus the feeder-vesicle fusion step.
- The ribosome is probably the single most important "hero" molecule, because it is what the cell cannot yet make.

### Gaps
- The notes have no SpudCell vesicle diameter, lipid composition or per-vesicle copy numbers. Quanta gives none, and Science News returned HTTP 403. These need to come from the preprint's methods and supplement.

## 1. Mesoscale whole-cell modelling and rendering (cellPACK family, Syn3A models, Simularium)

### Takeaway
The mature open pipeline has four steps:
1. Curate a "recipe" (a list of molecules with copy numbers and structures) in Mesoscope.
2. Pack it into 3D with cellPACK.
3. View it on the web in Mol* Mesoscale Explorer, which handles up to billions of atoms.
4. Optionally render stills in Blender with Molecular Nodes.

The closest existing models of a minimal cell are:
- Goodsell's 2022 JCVI-syn3A cross-section (CC-BY 4.0).
- Maritan et al.'s 2022 cellPACK model of *M. genitalium*.
- The Luthey-Schulten/Marrink group's Syn3A kinetic and Martini models.

### Cited Findings
- **cellPACK** assembles models of the biological mesoscale, which sits between molecular and cellular scale (10⁻⁷ to 10⁻⁸ m). Its input "recipe" lists molecular "ingredients" with behaviours that mimic biological constraints — [cellPACK paper, PMC4281296](https://pmc.ncbi.nlm.nih.gov/articles/PMC4281296); [Scripps CCSB cellPACK](https://ccsb.scripps.edu/cellpack/)
- The Scripps cellPACK site also offers two related tools — [Scripps CCSB](https://ccsb.scripps.edu/cellpack/):
  - CellPAINT, for 2D/3D mesoscale illustration.
  - Mesoscope, for building recipes.
- **Mesoscope** is an interactive web tool for generating and curating mesoscale recipes. It starts from a molecule list and produces a portable file that cellPACK can use — [Mesoscope, MolVA 2020](https://unpaywall.org/10.2312%2Fmolva.20201098)
- The Allen Institute maintains a Python `cellpack` package, listed on PyPI as MIT-licensed — [PyPI cellpack](https://pypi.org/project/cellpack/). The licence was not verified on GitHub.
- **Maritan et al. 2022** (Maritan, Autin, Karr, Covert, Olson, Goodsell) is reported as the first 3D structural model of a whole *Mycoplasma genitalium* cell — [PubMed 34774566](https://pubmed.ncbi.nlm.nih.gov/34774566/); [PMC8752489](https://pmc.ncbi.nlm.nih.gov/articles/PMC8752489)
  - Published in *J Mol Biol* 434(2):167351, DOI 10.1016/j.jmb.2021.167351.
  - Built with cellPACK.
  - Includes all proteins, DNA and RNA, with lattice-based genome models.
  - The cell shape is simplified and the attachment organelle is omitted.
  - The organism is *M. genitalium*, not Syn3A, although Syn3A work is sometimes attributed to this paper.
- **Goodsell 2022** (*J Integr Bioinform* 19(2):20220013) is an illustration of a cross-section through a dividing JCVI-syn3A cell about 400 nm in diameter — [PMC9377704](https://pmc.ncbi.nlm.nih.gov/articles/PMC9377704)
  - Inputs:
    - 452 proteins and 38 RNAs.
    - Copy numbers from the Syn3A proteome, averaged over three time points.
    - Homologs from the *M. genitalium* model.
    - AlphaFold2 structures for 89 proteins.
    - Ribosome distribution from cryo-EM.
  - Proteins missing from the proteome were assigned an arbitrary 20 copies each.
  - A draft 3D model was built in cellPACK.
  - The illustration and its key are CC-BY 4.0 on PDB-101 (doi:10.2210/rcsb_pdb/goodsell-gallery-042).
- **Thornburg et al. 2022** (*Cell* 185:345–360) is a fully dynamical whole-cell kinetic model of JCVI-syn3A — [NSF PAR copy](https://par.nsf.gov/servlets/purl/10336711)
  - It covers about 2,000 reactions and 251 metabolites.
  - It includes spatial ribosome distribution and chromosome configuration.
  - Syn3A has 493 genes and a 543 kbp chromosome.
- **Gilbert et al. 2021** (*Front Mol Biosci* 8:644133) reconstructed Syn3A from cryo-ET — [Frontiers](https://frontiersin.org/journals/molecular-biosciences/articles/10.3389/fmolb.2021.644133/full); [PMC8339304](https://pmc.ncbi.nlm.nih.gov/articles/PMC8339304)
  - It recovered cell boundaries and ribosome positions.
  - Ribosomes are nearly randomly distributed.
  - Chromosome location is inferred from where ribosomes are absent.
  - Data: tomogram EMD-23661 and tilt series EMPIAR-10685 ([EMDB](https://www.ebi.ac.uk/emdb/EMD-23661); [EMPIAR](https://empiar.pdbj.org/entry/10685/)).
- **Stevens et al. 2023** (*Front Chem*, Marrink lab) is a stepwise Martini coarse-grained build of Syn3A — [Frontiers](https://www.frontiersin.org/articles/10.3389/fchem.2023.1106495); [PubMed 36742032](https://www.pubmed.gov/36742032/)
  - The workflow covers chromosome, then cytoplasm, then envelope, using Polyply, Martinize2 and TS2CG.
  - A full model would need about 550 million CG particles, or more than 6 billion atoms.
  - A critical review says no data show the model performing dynamic function, and that Martini cannot compute reactions such as translation — [arXiv 2412.01743](https://arxiv.org/pdf/2412.01743)
- **Syn3A Martini model composition**, as rendered by VTX — [Frontiers Bioinform 2025](https://www.frontiersin.org/journals/bioinformatics/articles/10.3389/fbinf.2025.1588661/full):

  | Component | Count |
  |---|---|
  | Total CG beads | ~114 million (447 million water beads not shown) |
  | Soluble proteins | ~60,887 |
  | Membrane proteins | ~2,200 |
  | Ribosomes | 503 |
  | Circular dsDNA | one, ~500 kbp |
  | Lipids | 1.3 million |
  | Metabolites | 1.7 million |
  | Ions | 14 million |

- Goodsell and Autin (2023) generated lattice-based atomic models of whole JCVI-Syn3A nucleoids — [PMC10784680](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10784680/)
- **Simularium** (Allen Institute, *Nature Methods* 2022) is a web viewer for 4D simulation trajectories — [Nature Methods](https://www.nature.com/articles/s41592-022-01442-1.pdf); [Allen Institute](https://alleninstitute.org/news/simularium-accelerating-discovery-by-animating-insight)
  - It is open source under a modified BSD licence, with code at github.com/simularium.
- A 2026 arXiv paper describes **MesoCraft**, a browser tool for procedural mesoscale modelling. It cites Mesoscope — [arXiv 2610.37954](https://arxiv.org/pdf/2610.37954). This is a preprint and was not examined in detail.

### Inferences
- For a SpudCell-like vesicle, the cellPACK recipe is much simpler than for Syn3A. It needs perhaps 40 to 60 distinct ingredients: the kit enzymes, ribosomes, tRNAs, RNAP, DNA, metabolites as small spheres, and a membrane. Hand-curating it in Mesoscope is feasible.
- Simularium suits animated trajectories, for example diffusion and binding from a particle simulation. Mesoscale Explorer suits static, explorable atomic scenes.
- Lattice Microbes outputs (RDME particle positions) could be shown as Simularium trajectories. That pairing is inferred, not documented in the sources above.

### Gaps
- The notes have no primary source on Lattice Microbes licensing or output formats.
- No public download of Goodsell's draft Syn3A cellPACK model was found. The 2022 article does not say where it is deposited.
- Whether cellPAINT runs in a browser, and under what licence, was not verified.

## 2. Molecular viewers for web embedding and offline rendering

### Takeaway
**Mol\*** is the clear choice for web embedding:
- It is MIT-licensed and is RCSB's default viewer.
- It has instancing and impostor spheres.
- Its Mesoscale Explorer app is proven at billion-atom scale.

Use NGL or 3Dmol.js only for lightweight single-protein widgets. Use Blender with Molecular Nodes for publication stills and animations. VMD, ChimeraX and PyMOL are desktop tools and struggle at whole-cell scale.

### Cited Findings
- **Mol\***
  - MIT-licensed — [npm molstar](https://npmjs.com/package/molstar/v/0.7.0-dev.9); [Wikipedia](https://en.wikipedia.org/wiki/Mol*)
  - The npm package unpacks to 19.2 MB across 4,164 files. That is on-disk size, not the gzipped bundle a page loads — [npm](https://npmjs.com/package/molstar/v/0.7.0-dev.9)
  - Its keywords cite WebGL/WebGL2, and no WebGPU support was found — [npm](https://npmjs.com/package/molstar/v/0.7.0-dev.9)
  - It renders large systems such as ribosomes and virus capsids, and streams data efficiently — [Mol* Viewer paper, PMC8262734](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8262734/)
  - It is the default viewer at RCSB PDB — [molstar.org](https://molstar.org)
- **Mesoscale Explorer** (Rose, Sehnal, Goodsell, Autin; *Protein Science* 2024 33(10):e5177) is built on Mol* — [PMC11409463](https://pmc.ncbi.nlm.nih.gov/articles/PMC11409463/)
  - Rendering techniques:
    - Instancing.
    - Ray-cast sphere impostors, with simplification of adjacent spheres.
    - Distance-based level of detail.
    - Frustum and occlusion culling.
    - Contact shadows and multiscale SSAO.
    - Clipping objects.
  - Its "Quality" preset is interactive on models of up to 3 billion atoms. Test machines were a Threadripper with a Quadro RTX 8000, and an Apple M1.
  - Inputs: mmCIF, BinaryCIF, PetWorld mmCIF, a ZIP manifest (JSON plus BCIF) and .molx sessions.
  - Bundled example scenes include *M. genitalium*, HIV (cellPACK), SARS-CoV-2 and synapses.
  - App at https://molstar.org/me/; docs at https://molstar.org/me-docs/.
- **NGL**
  - Uses ray-cast impostors and MMTF.
  - Halves peak heap memory or better on very large structures — [NGL paper, PMC6198858](https://pmc.ncbi.nlm.nih.gov/articles/PMC6198858)
  - RCSB historically used NGL for structures with more than 10,000 residues — [RCSB news](https://Rcsb.Org/news/579a47754905dd2004193027)
- **3Dmol.js** is a GLmol fork reworked for API and performance. Its benchmark against Jmol, JSmol, GLmol and PV is self-reported — [3Dmol.js paper, PMC4393526](https://pmc.ncbi.nlm.nih.gov/articles/PMC4393526)
- **Desktop benchmark** on the 114M-bead Syn3A Martini model, using a laptop with a Quadro RTX 3000 — [VTX, Frontiers Bioinform 2025](https://www.frontiersin.org/journals/bioinformatics/articles/10.3389/fbinf.2025.1588661/full):

  | Tool | Result | Notes |
  |---|---|---|
  | VTX 0.4.4 | 11–13 FPS | Loads in ~205 s; free for non-commercial use; desktop only; impostors + SSAO; no instancing |
  | VMD 1.9.3 | ~1.4 FPS | |
  | ChimeraX 1.9 | Froze while loading | |
  | PyMOL 3.1 | Crashed | |
  | Mol* | Not benchmarked | |

- **Blender + Molecular Nodes** (Brady Johnston) — [Blender Extensions](https://extensions.blender.org/add-ons/molecularnodes/); [PyPI](https://pypi.org/p/molecularnodes)
  - Imports cellPACK ensembles and EM density maps.
  - Installs from inside Blender 4.2 and later.
  - Latest listed version is 4.5.12 (March 17, 2026).

### Inferences
- **Recommended web stack:** Mol* via npm, or the Mesoscale Explorer app with a custom JSON+BCIF manifest. Writing a custom three.js renderer would mean re-implementing instancing, impostors, LOD and SSAO that Mol* already ships.
- **Load-time budget:** with the scene stored as BinaryCIF plus instance transforms, a vesicle of about 10⁴ macromolecules (about 10⁸ atoms) should load from a few MB of unique structures plus transforms. This follows from the instancing logic and was not measured.
- Mol* lacks WebGPU, so WebGL2 limits apply. Mesoscale Explorer shows these limits are not binding at about 10⁹ atoms.

### Gaps
- No verified gzipped bundle size was found for a minimal Mol* viewer build.
- Licences for NGL, 3Dmol.js and Molecular Nodes were not confirmed from primary sources. Assumed MIT, BSD-3 and GPL-3 respectively; check each GitHub repository.
- No head-to-head benchmark of the web viewers (Mol*, NGL, 3Dmol.js) on mesoscale scenes was found.

## 3. Level-of-detail (LOD) strategies for thousands of macromolecules

### Takeaway
The proven recipe combines:
- Instancing (each molecule type stored once).
- GPU ray-cast sphere impostors, coarsened with distance.
- Frustum and occlusion culling.
- Screen-space ambient occlusion.
- Goodsell-style flat colour with depth-discontinuity outlines.

This has scaled from 100 million atoms at 10 FPS (cellVIEW, 2015) to interactive 3-billion-atom scenes in the browser (Mesoscale Explorer, 2024).

### Cited Findings
- **cellVIEW** (Le Muzic, Autin, Parulek, Viola; VCBM 2015) — [cellVIEW paper](https://diglib.eg.org/bitstream/handle/10.2312/vcbm20151209/061-070.pdf); [TU Wien project page](https://www.cg.tuwien.ac.at/research/projects/illvisation/cellview/cellview.php)
  - Stores each molecule type once and instances it.
  - Renders up to 100 million atoms at 10 FPS on commodity hardware.
- Le Muzic et al. 2014 reached 30 billion atoms at 10 FPS in full HD on a GTX Titan using GPU rasterisation and LOD. Earlier work reached 25 billion atoms at 3.6 FPS on a GTX 580 — both as cited in the [cellVIEW paper](https://diglib.eg.org/bitstream/handle/10.2312/vcbm20151209/061-070.pdf)
- Later work by the same group showed 250 HIV copies in blood plasma at 60 FPS, as cited in [arXiv 2404.05116](https://arxiv.org/html/2404.05116v1)
- Mesoscale Explorer's optimisations were explicitly inspired by cellVIEW — [PMC11409463](https://pmc.ncbi.nlm.nih.gov/articles/PMC11409463/). Its techniques:
  - Sphere simplification and coarsening with distance.
  - Reduced render resolution.
  - Culling.
  - Multiscale SSAO.
  - Ultra, Quality, Balanced and Performance presets.
- **Goodsell's Illustrate** (Goodsell, Autin, Olson; *Structure* 2019 27:1716–1720) — [PMC6834899](https://pmc.ncbi.nlm.nih.gov/articles/PMC6834899)
  - Renders space-filling spheres.
  - Draws outlines where the Z-buffer and other properties change sharply.
  - Adopted direction-independent SSAO-like shading in 2007.
  - Used for PDB-101 Molecule of the Month.
  - Released as open Fortran source with a web interface.
- VTX uses impostors plus SSAO, and tessellation-shader LOD for cartoons. It skips instancing because instancing suits static scenes, not trajectories — [Frontiers Bioinform 2025](https://www.frontiersin.org/journals/bioinformatics/articles/10.3389/fbinf.2025.1588661/full)

### Inferences
- Suggested LOD ladder for the synthetic-cell explainer:
  - **Whole vesicle, about 1 µm field:** one coarse sphere per macromolecule, or per few residues, coloured by function, with outlines.
  - **Neighbourhood, about 100 nm:** residue-level spheres with SSAO.
  - **Hero molecule (ribosome or RNAP):** full-atom space-filling or cartoon, with a cross-fade at the switch.
- **Instancing versus animation:** static instancing conflicts with per-molecule animation. Animate a small sampled subset, or move instance transforms on the GPU, which is cheap because transforms are tiny compared with atoms.

### Gaps
- No primary benchmark was found for outline (edge-detection) shading cost or for impostor-versus-mesh comparisons in WebGL. Mesoscale Explorer's ms timings appear only in its Figure 7 and were not extracted.

## 4. Data sources, formats and licences

### Takeaway
All the structural data needed is openly licensed:

| Source | Licence |
|---|---|
| PDB, EMDB, BMRB archives | CC0 1.0 (attribution encouraged) |
| AlphaFold DB predictions | CC-BY 4.0 |
| Goodsell's Syn3A illustration | CC-BY 4.0 |

Use BinaryCIF for the web. Use the EMDB/EMPIAR Syn3A tomograms to justify ribosome placement.

### Cited Findings
- **wwPDB**
  - Places PDB archive data under CC0 1.0 Universal (since 2021) and encourages attribution — [wwPDB usage policy](https://www.wwpdb.org/about/usage-policies); [RCSB policies](https://rcsb.org/pages/policies); [PDBj announcement](https://pdbj.org/news/wwpdb-cc0-10)
  - Files in the core archives (PDB, EMDB, BMRB) may be redistributed in original form without restriction — [wwPDB usage policy](https://www.wwpdb.org/about/usage-policies)
- **AlphaFold DB**
  - Predictions are CC-BY 4.0 for academic and commercial use, subject to EMBL-EBI Terms of Use and AlphaFold citation — [AlphaFold DB licence](https://alphafold.ebi.ac.uk/assets/License-Disclaimer.pdf); [AFDB download page](https://www.alphafold.ebi.ac.uk/download)
  - The AlphaFold code is Apache-2.0, but the model parameters are CC-BY-NC 4.0 — [AlphaFold GitHub mirror](https://github.com/antgr/alphafold)
- **Syn3A cryo-ET:** tomogram EMD-23661 and tilt series EMPIAR-10685 — [EMDB](https://www.ebi.ac.uk/emdb/EMD-23661); [EMPIAR](https://empiar.pdbj.org/entry/10685/)
- Mesoscale Explorer consumes mmCIF/BinaryCIF and a ZIP manifest of JSON plus BCIF entities — [PMC11409463](https://pmc.ncbi.nlm.nih.gov/articles/PMC11409463/)
- Goodsell's Syn3A work used AlphaFold2 models for 89 proteins that lacked experimental homologs — [PMC9377704](https://pmc.ncbi.nlm.nih.gov/articles/PMC9377704)

### Inferences
- Likely PDB entries for a SpudCell recipe: the *E. coli* 70S ribosome, EF-Tu, EF-G, IF1–3, aminoacyl-tRNA synthetases, T7 RNAP and tRNA. These are inferred and the entries were not checked.
- Where the CC0 PDB data is supplemented with CC-BY AlphaFold models, the attribution obligation should be met on the page.
- Integrative whole-cell models would belong in PDB-IHM (formerly PDB-Dev).

### Gaps
- PDB-IHM's licence and its support for mesoscale model deposition were not verified.
- No cryo-ET of PURE-system liposomes or SpudCells was found in EMDB.
- UniProt's licence was not checked. It is commonly cited as CC-BY 4.0; verify.

## 5. Science-communication accuracy and visualisation research evidence

### Takeaway
Visualisation-education research supports showing crowding and random motion. In Jenkinson and McGill's studies, the most complex animation, with crowding and random motion, best improved student understanding. Goodsell's methods supply the practical conventions: real copy numbers from proteomics, a cross-section at a stated cell size, and flat functional colour coding.

### Cited Findings
- **Jenkinson & McGill 2012** (*CBE Life Sci Educ*) — [PMC3292069](https://pmc.ncbi.nlm.nih.gov/articles/PMC3292069)
  - Tested four variants of a receptor-binding animation that differed in conformational change, crowding and random motion.
  - Used a pre/post design with a 2-week delayed post-test.
  - The most complex variant was the most effective.
  - Diffusion, random motion and crowding are poorly understood and often neglected in teaching.
  - Students struggle to reconcile biological efficiency with randomness.
- Jantzen, McGill & Jenkinson (2024, *Front Bioinform*) propose twelve design principles for molecular animation. They tie conventions such as directed, purposeful motion to misconceptions about molecular agency — [Frontiers Bioinform 2024](https://www.frontiersin.org/journals/bioinformatics/articles/10.3389/fbinf.2024.1353807/pdf)
- In a randomised trial, a serious game about molecular emergence reduced misconceptions (p < .001 compared with baseline) — [Gauthier & Jenkinson 2016](https://discovery.ucl.ac.uk/id/eprint/10076776/1/Gauthier,%20Jenkinson%20-%202016%20-%20Serious%20Game%20Facilitates%20Conceptual%20Change%20About%20Molecular%20Emergence%20Through%20Productive%20Negativity%20(RCT).pdf)
- Goodsell's Syn3A illustration grounds its choices in data — [PMC9377704](https://pmc.ncbi.nlm.nih.gov/articles/PMC9377704):
  - Proteomics-derived abundances.
  - A stated cell size (about 400 nm).
  - Cryo-EM ribosome distribution.
  - A published key that maps colours and shapes to molecules.
- In Syn3A cryo-ET, ribosomes are nearly random, and the nucleoid appears as a ribosome-depleted zone. This is useful ground truth for spatial layout — [PMC8339304](https://pmc.ncbi.nlm.nih.gov/articles/PMC8339304)

### Inferences
- **Practices to adopt:**
  - **Persistent scale bar:** a nanometre bar that rescales with zoom.
  - **Copy-number legend:** show each molecule's count per cell, sourced, with "estimated" flags where applicable.
  - **Functional colour families:** translation, transcription, DNA, membrane, metabolites.
  - **Random, Brownian-style motion:** never directed "walking" to targets, per Jantzen et al. If speeds are slowed, label the time-scale compression.
  - **Uncertainty disclosure:** flag placeholder abundances as Goodsell did with "20 copies".
- **A SpudCell-specific risk:** a vesicle with only diluted cell-free extract may genuinely be far less crowded than a bacterium. The visual should show its actual concentration, not borrow bacterial crowding, and say so explicitly.

### Gaps
- The often-quoted cytoplasmic crowding figure of about 20–30% (or 30–40% by volume) was not sourced in this round. Cite a primary measurement, such as Zimmerman & Trach 1991 for *E. coli*, before using it.
- No published crowding or volume fraction for PURE-system liposomes was found.
- No controlled study was found on scale bars or colour coding specifically in mesoscale cell visualisation.

## 6. Existing interactive references on the web

### Takeaway
The best live references are:
- Mol* Mesoscale Explorer, with its *M. genitalium*, HIV and synapse scenes and the "Machinery of Life" tour.
- PDB-101's Goodsell gallery, including the Syn3A and Mycoplasma pages.
- Simularium's example trajectories.

No interactive explainer specific to SpudCell or another bottom-up synthetic cell was found.

### Cited Findings
- **Mesoscale Explorer** — [PMC11409463](https://pmc.ncbi.nlm.nih.gov/articles/PMC11409463/); [molstar.org](https://molstar.org)
  - Ships guided tours, including a *Mycoplasma genitalium* model and "Machinery of Life", which covers 96 PDB machines.
  - The Mol* site links an interactive cellPACK HIV-capsid example.
- **PDB-101** hosts a Goodsell "Model of a Mycoplasma Cell" gallery page — [PDB-101](https://pdb101.rcsb.org/sci-art/goodsell-gallery/model-of-a-mycoplasma-cell) — and the CC-BY Syn3A illustration (doi:10.2210/rcsb_pdb/goodsell-gallery-042) — [PMC9377704](https://pmc.ncbi.nlm.nih.gov/articles/PMC9377704)
- **Simularium** hosts an online viewer of 4D simulations from the Allen Institute Cell Science team — [Allen Institute](https://alleninstitute.org/news/online-simulations-offer-scientists-new-views-inside-cells)

### Inferences
- **Concrete recommended approach** (synthesised from all sections):
  1. Build a SpudCell-like recipe in Mesoscope.
     - Use CC0 PDB and CC-BY AlphaFold structures.
     - Take copy numbers from the preprint, flagging guesses.
  2. Pack the recipe with cellPACK, with a membrane plus a lumen.
  3. Export the scene as BCIF plus a JSON manifest.
  4. Embed it with Mol* (MIT), using Mesoscale Explorer's techniques: instancing, impostors, LOD, SSAO and outlines.
  5. Add an HTML overlay layer with scale bar, legend and copy numbers.
  6. Add a "zoom to hero" step: vesicle, then ribosome, then mRNA/tRNA.
  7. For motion, use a short Simularium trajectory, or animate a subset of instances.
  8. Render explanatory stills and figures in Blender with Molecular Nodes, using Goodsell-like flat colours and outlines.
- **Trade-offs:**
  - Mol* is heavyweight (a 19 MB package) but production-proven.
  - A custom three.js or WebGPU renderer gives full art direction at high engineering cost.
  - Simularium handles motion well but offers less atomic detail.

### Gaps
- No public SpudCell 3D model or animation was found.
- No accessibility evaluation (for example colour-blind-safe palettes) of existing mesoscale viewers was found.
