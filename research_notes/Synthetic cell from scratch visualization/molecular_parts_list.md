# Molecular parts list of a bottom-up synthetic cell (Adamala lab / Build-a-Cell style)

**Scope note for the report writer:** The central primary source found is the 2026 Adamala-lab preprint describing "SpudCell" — *A Chemically Defined Synthetic Cell Capable Of Growth And Replication* (Gaut et al.), University of Minnesota. It is a **preprint and not peer-reviewed** as of the coverage found ([ScienceAlert](https://www.sciencealert.com/for-the-first-time-scientists-say-theyve-built-a-synthetic-cell-from-scratch)). I downloaded and read the full manuscript PDF (hosted at a [Fox News static URL](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf); the bioRxiv landing page is [10.64898/2026.07.01.735724v1](https://www.biorxiv.org/content/10.64898/2026.07.01.735724v1.full.pdf) but returned HTTP 429 to automated fetches). All quotations below marked "SpudCell Methods/Results" are verbatim-sourced from that full text. PDB molecular weights and resolutions were pulled directly from the RCSB Data API (`data.rcsb.org/rest/v1/core/entry/<ID>`); lipid formulas from PubChem and the RCSB chemical-component dictionary.

---

## Membrane: lipids, vesicle size, bilayer thickness, lipid counts, pores

### Takeaway
The SpudCell membrane is a simple three-component mix — **DOPE : DOPC : cholesterol at 1:3:1 molar ratio**, 1 mM total lipid for cells and 2 mM for "feeder" liposomes — with cells extruded through 2 µm membranes and feeders through 0.4 µm. The only genetically encoded membrane protein is **His-tagged α-hemolysin (αHL)**, with the canonical heptamer structure PDB **7AHL** (233 kDa, ~10 nm channel). Note that many *other* bottom-up studies use POPC or DOPC/cholesterol, and PEG-lipids or fatty acids in protocell work; SpudCell itself uses no PEG-lipid and no fatty-acid protocell chemistry.

### Cited Findings

**Lipid composition (primary, verbatim from SpudCell Methods §4):**
- "Liposomes were prepared with DOPE (1,2-dioleoyl-sn-glycero-3-phosphoethanolamine, Avanti 850725P), DOPC (1,2-dioleoyl-sn-glycero-3-phosphocholine, Avanti 850375P) and cholesterol (Avanti, 700100P) at a **1:3:1 molar ratio**." — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- "Cholesterol was not included in the 'total lipid' calculation, so each 1 mM liposome sample contained **0.2 mM DOPE, 0.75 mM DOPC and 0.25 mM cholesterol**." — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- Each synthetic cell liposome sample contained **1 mM total lipids** ("1x"); a typical prep is **30 µL at 1 mM**, made from 5.58 µL DOPE + 17.7 µL DOPC + 2.9 µL cholesterol chloroform stocks (each 1 mg/mL), dried 6 h under nitrogen. Liposomes were made by an **oil (inverted-emulsion) extrusion protocol**, all steps at 4 °C. — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- Feeder liposomes: **2 mM total lipid**, 30 µL per generation, same 1:3:1 lipid mix, plus **0.6 mol% Ni-NTA lipid** of the membrane. Resource-limitation series: 1× = 2 mM, 0.5× = 1 mM, 0.25× = 0.5 mM, 0.1× = 0.2 mM. — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf); corroborated by an independent reference dossier, [spudcell-lab reference](https://github.com/gabrielekarra/spudcell-lab/blob/main/docs/spudcell-reference.md)
- Fluorescent membrane dyes used at **0.1 mol% of total lipid**, i.e. 1 µM dye in a 1 mM liposome sample (FRET donor/acceptor pair used to read out membrane growth). — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- Fusion falls off above **1 mol% Ni-NTA** (Fig. 2b–c, S1, S8). — [spudcell-lab reference](https://github.com/gabrielekarra/spudcell-lab/blob/main/docs/spudcell-reference.md)

**Lipid molecular identifiers and masses (for drawing real 3D structures):**

| Lipid | PubChem CID | Formula | MW (g/mol) | PDB chem-comp ID |
|---|---|---|---|---|
| DOPC (18:1 Δ9-cis PC) | 10350317 | C44H84NO8P | 786.1 | **PCW** |
| DOPE (18:1 Δ9-cis PE) | 9546757 | C41H78NO8P | 744.0 | **PEE** |
| Cholesterol | 5997 | C27H46O | 386.7 | **CLR** |
| POPC (16:0/18:1 PC) — used in much of the wider GUV literature, not in SpudCell | 5497103 | C42H82NO8P | 760.1 | — |

Sources: PubChem PUG-REST compound records for each name (CIDs above), and RCSB chemical-component dictionary entries [PCW](https://www.rcsb.org/ligand/PCW), [PEE](https://www.rcsb.org/ligand/PEE), [CLR](https://www.rcsb.org/ligand/CLR).

**Vesicle sizes (primary, verbatim from SpudCell Methods §4):**
- "For all liposomes in this work, the starting size was guided by the extrusion during initial preparation. For synthetic cell cycle experiments, liposomes were extruded through **2 µm membrane**. Feeder liposomes were extruded through membrane with **0.4 µm pores**. For DLS liposomes were extruded through **0.8 µm membrane**." — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- For converting concentration to per-cell copy number the paper assumes **1.5 µm liposomes with 1 mM lipids, volume 1.77 fL per liposome** (Table S8). — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)

**Bilayer thickness:**
- A POPC bilayer is approximately **4 nm** thick; SANS fits of extruded POPC vesicles give **~37 Å (3.7 nm)**. — [Langmuir SANS lamellarity study](https://pmc.ncbi.nlm.nih.gov/articles/PMC6506804/)
- The αHL heptamer's exterior hydrophobic belt — the part that sits in the bilayer — is **28 Å (2.8 nm) wide**. — [RCSB 7AHL](https://www.rcsb.org/structure/7ahl)

**Membrane proteins / pores with PDB IDs** (MW and resolution queried live from the RCSB Data API):

| Protein | PDB ID | Structure weight | Resolution | Note |
|---|---|---|---|---|
| α-hemolysin heptamer (*S. aureus*) | **7AHL** | 233.03 kDa (7 × 293-residue chains) | 1.89 Å | The pore SpudCell encodes. Channel ~100 Å long on the 7-fold axis, diameter varying ~14–46 Å; 14-strand β-barrel, each protomer contributing two ~65 Å strands; 28 Å hydrophobic belt. — [RCSB 7AHL](https://www.rcsb.org/structure/7ahl) |
| MscL, mechanosensitive channel of large conductance | **2OAR** | 94.68 kDa | 3.5 Å | Common bottom-up osmotic-release valve; not used in SpudCell. — RCSB Data API |

- The SpudCell αHL is engineered: "We inserted a **6x-His tag into a trans-membrane loop of αHL, before Asp129**", a location consistent with prior functionalisation of αHL to display tags; the tag is displayed on the **outer** surface and binds Ni-NTA lipids on feeder liposomes, triggering fusion. — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- The αHL structure the paper itself cites is Song et al., *Science* **274**, 1859–1866 (1996) — i.e. exactly PDB 7AHL. — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- αHL is also noted to "express robustly in cell-free systems, inserting into the liposome and spanning the whole membrane", citing Chalmeau, Noireaux et al. — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- Independent description of the mechanism: the pore is "simple, unselective", carries a surface tag that binds matching hooks on feeder liposomes and triggers fusion. — [Asimov Press interview with Kate Adamala](https://www.asimov.press/p/spudcell-adamala); [Biotic SpudCell summary](https://biotic.org/spudcell/)

### Inferences

**Bilayer area and lipid count per vesicle (my arithmetic; marked ESTIMATE).** Using a 4 nm bilayer and an assumed mean area per lipid of 0.7 nm² (a standard figure for fluid-phase PC bilayers — *I was unable to verify a specific citable area-per-lipid value in this session, so treat the absolute lipid counts as estimates*):

- **1.5 µm vesicle** (the paper's own reference size, r = 750 nm):
  - Outer leaflet area = 4πr² = 4π(750)² = **7.07 × 10⁶ nm²**
  - Inner leaflet area = 4π(746)² = **6.99 × 10⁶ nm²**
  - Total = 1.41 × 10⁷ nm² ÷ 0.7 nm²/lipid ≈ **2.0 × 10⁷ lipids per vesicle**
- **1.0 µm vesicle** (r = 500 nm): (4π·500² + 4π·496²) = 6.23 × 10⁶ nm² ÷ 0.7 ≈ **8.9 × 10⁶ lipids**
- **2.0 µm vesicle** (r = 1000 nm): ≈ 2.51 × 10⁷ nm² ÷ 0.7 ≈ **3.6 × 10⁷ lipids**
- Split by the 1:3:1 ratio, a 1.5 µm SpudCell membrane is roughly **4 × 10⁶ DOPE + 1.2 × 10⁷ DOPC + 4 × 10⁶ cholesterol**. (Cholesterol's cross-sectional area is smaller than a phospholipid's, so this over-counts phospholipid displacement somewhat.)
- **Vesicle number density cross-check:** 1 mM phospholipid = 6.02 × 10¹⁷ molecules/L. At 2.0 × 10⁷ lipids per 1.5 µm vesicle, that is ≈ **3 × 10¹⁰ vesicles/L = 3 × 10⁴ vesicles per µL**, so a 30 µL SpudCell prep contains on the order of **10⁶ cells**. This is a derived estimate, not a stated figure.

### Gaps
- **Measured** (e.g. DLS or microscopy) cell and feeder diameters are not reported in the text I extracted — only extrusion pore sizes and the 1.5 µm assumption used for copy-number conversion. DLS was performed (Methods §19) but the numeric size distribution did not appear in the extracted text.
- Ni-NTA content of the *cell* (as opposed to feeder) membranes is not stated.
- No citable area-per-lipid value for DOPC/DOPE was located in this session; the lipid-count arithmetic rests on an assumed 0.7 nm².
- SpudCell uses **no PEG-lipid, no phosphatidylglycerol, and no fatty-acid protocell chemistry** — the question's list of candidate lipids is broader than what this particular system uses. I found no source stating PEG-lipid or POPC use in SpudCell.
- GUV preparations are not always purely unilamellar — one study found a multilamellar subpopulation of 16% after repeated extrusion, which would change any per-vesicle lipid estimate. — [Langmuir SANS study](https://pmc.ncbi.nlm.nih.gov/articles/PMC6506804/)

---

## Cell-free expression machinery: the PURE system, component by component

### Takeaway
PURE (Protein synthesis Using Recombinant Elements, Shimizu et al. 2001) is a defined mixture of ~36 purified *E. coli* proteins plus 70S ribosomes, tRNAs, NTPs and amino acids; a published component table gives per-component concentrations with the ribosome at **1.2 µM**. SpudCell does not build PURE from scratch — it uses **NEB PURExpress (E6800L)** with Solution A at 0.1× and Solution B at **60% of total reaction volume**, plus a custom energy mix.

### Cited Findings

**Why PURE and not TXTL, in the authors' own words:**
- "the central dogma of biology can be reconstituted using two major methods: TxTl (translation system based on whole cell extracts) and PURE (Protein Synthesis using Recombinant Elements). **Unlike TxTl, PURE is a defined reaction mixture, with all the components and their concentrations known. Thus, we used PURE**, except for early experiments establishing the feeding mechanism (TxTl is used on Figure 2 and SI figures related to Figure 2, PURE is used in the rest of the work)." — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)

**PURE vs crude-extract TXTL, quantitative comparison:**
- Crude extracts contain roughly **500–1000** complex proteins; PURE contains **36 purified proteins** plus tRNAs, ribosomes and factors.
- Crude extracts contain mRNA- and peptide-degrading contaminants; PURE does not.
- Preparation: ~4 days for crude extract vs >1 week for PURE.
- Cost: **$0.3–0.5/µL** (extract) vs **$0.6–2/µL** (PURE).
- Yield/noise: extract = high yield, high noise; PURE = low yield, low noise. PURE is easier to control for genetic-code expansion.
— all from [Cell-Free PURE System: Evolution and Achievements (PMC10521753)](https://pmc.ncbi.nlm.nih.gov/articles/PMC10521753/)

**PURE component table** (as reproduced in the PMC review of the Shimizu formulation; units exactly as the source states them) — [PMC10521753](https://pmc.ncbi.nlm.nih.gov/articles/PMC10521753/):

| Component | Concentration |
|---|---|
| **70S ribosome** | **1.2 µM** |
| IF1 | 2.7 µM |
| IF2 | 0.4 µM |
| IF3 | 1.5 µM |
| EF-Tu | 0.92 µM *(see caveat below)* |
| EF-Ts | 0.66 µM |
| EF-G | 0.26 µM |
| RF1 | 0.25 µM |
| RF2 | 0.24 µM |
| RF3 | 0.17 µM |
| RRF | 0.5 µM |
| T7 RNA polymerase | 10 µg/mL |
| MTF (methionyl-tRNA formyltransferase) | 4500 U/mL |
| Creatine kinase | 4 µg/mL |
| Myokinase (adenylate kinase) | 3 µg/mL |
| Nucleoside-diphosphate kinase | 1.1 µg/mL |
| Inorganic pyrophosphatase | 2 U/mL |
| tRNAs (total) | 56 A₂₆₀ units/mL |
| ATP | 2 mM |
| GTP | 2 mM |
| CTP | 1 mM |
| UTP | 1 mM |
| Creatine phosphate | 20 mM |
| Each of the 20 amino acids | 0.3 mM |
| 10-formyl-5,6,7,8-tetrahydrofolate | 10 mg/mL |
| HEPES-KOH pH 7.6 | 50 mM |
| Potassium glutamate | 100 mM |
| Magnesium acetate | 13 mM |
| Spermidine | 2 mM |
| DTT | 1 mM |

**The 20 aminoacyl-tRNA synthetases**, same source, given in activity units rather than molarity: AlaRS 1900 U/mL, ArgRS 2500, AsnRS (listed as 20 mg/mL — unit inconsistent with the rest, likely a transcription error in the source), AspRS 2500, CysRS 630, GlnRS 1300, GluRS 1900, GlyRS 5000, HisRS 630, IleRS 2500, LeuRS 3800, LysRS 3800, MetRS 6300, PheRS 1300, ProRS 1300, SerRS 1900, ThrRS 1300, TrpRS 630, TyrRS 630, ValRS 3100 U/mL. — [PMC10521753](https://pmc.ncbi.nlm.nih.gov/articles/PMC10521753/)

**Original-paper ribosome titration:** Shimizu et al. 2001 ran translation reactions at ribosome concentrations of **1.2, 2.4 and 3.6 µM**. The original is *Nature Biotechnology* **19**(8):751–755 (2001), DOI 10.1038/90802. — [PMC10521753](https://pmc.ncbi.nlm.nih.gov/articles/PMC10521753/); [ResearchGate record of the 2001 paper](https://www.researchgate.net/publication/11862579_Cell-Free_Translation_Reconstituted_with_Purified_Components)

**Protein count discrepancy:** sources consistently cite **36** purified proteins, but one copy of the original 2001 paper states "32 components that we purified individually". — [ResearchGate](https://www.researchgate.net/publication/11862579_Cell-Free_Translation_Reconstituted_with_Purified_Components), vs [PMC10521753](https://pmc.ncbi.nlm.nih.gov/articles/PMC10521753/)

**Component sensitivity:** a homemade-PURE preprint reports that "small concentration differences in many of the protein components led to only negligible changes in protein expression yield" — though reported as data not shown. — [bioRxiv 420570](https://www.biorxiv.org/content/10.1101/420570v1.full)

**SpudCell's actual reaction formulation (primary, verbatim from Methods):**
- "The following reagents were combined at the following final concentrations: 1x Energy Mix from above, 1x rNTP mix from above, **0.1x PURExpress Solution A (NEB E6800L), 60% of total volume PURExpress Solution B (NEB E6800L)**, 0.6 mM dATP, 0.6 mM dGTP, 0.6 mM dCTP, 0.6 mM dTTP, 4 mM DTT, **0.4 U/µl NxGen Phi29** (Lucigen 30221-2), and plasmids. For most experiments... reactions were incubated at 30 °C for 8 hours."
- SpudCell **10× energy mix**: 700 mM potassium glutamate, 79 mM magnesium glutamate, 1 M HEPES pH 8.0, 250 mM creatine phosphate, 3.75 mM spermidine, **5.18 g/L E. coli tRNAs**, 60 mM DTT, and **3.6 mM of each of the 20 L-amino acids**.
- SpudCell **50× rNTP mix**: 18.75 mM ATP, 12.5 mM GTP, 6.25 mM CTP, 6.25 mM UTP (→ 1× = 0.375 mM ATP, 0.25 mM GTP, 0.125 mM CTP/UTP).
— all [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)

**SpudCell's TXTL (early-experiment) reaction**, for contrast: 130 mM potassium glutamate, 10 mM ammonium acetate, 10 mM magnesium glutamate, 1.5 mM ATP and GTP, 0.9 mM CTP and UTP, 0.068 mM folinic acid, 200 µg/mL E. coli tRNA mixture, 0.33 mM NAD, 0.26 mM CoA, 1.5 mM spermidine, 4 mM sodium oxalate, 0.75 mM cAMP, 30 mM 3-PGA, 50 mM HEPES pH 8, 2 mM of each amino acid. Extract made from **Rosetta 2(DE3)** cells grown in 2×YT+P to OD 1.5–2, lysed by sonication in S30A buffer. — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)

**Representative PDB structures for PURE components** — every MW and resolution below was fetched live from the RCSB Data API:

| Component | PDB ID | Title / organism | Structure weight | Resolution |
|---|---|---|---|---|
| 70S ribosome | **7K00** | Structure of the Bacterial Ribosome at 2 Å Resolution | **2210 kDa** | 1.98 Å |
| 70S ribosome (alternative) | **4YBB** | High-resolution structure of the *E. coli* ribosome, *E. coli* K-12; 51 unique protein chains | — | 2.4 Å (BGSU lists 2.1 Å — [sources differ](https://rna.bgsu.edu/rna3dhub/nrlist/view/NR_4.0_83717.17)) ([RCSB 4YBB](https://www.rcsb.org/structure/4YBB)) |
| T7 RNA polymerase | **1MSW** | Transition from initiation to elongation in T7 RNAP (with DNA/RNA) | 113.54 kDa | 2.1 Å |
| EF-Tu | **1EFC** | Intact elongation factor from *E. coli* | 87.41 kDa (2 chains → ~43.7 kDa monomer) | 2.05 Å |
| EF-Tu·EF-Ts complex | **1EFU** | EF-Tu/EF-Ts complex from *E. coli* | 145.13 kDa | 2.5 Å |
| IF1 | **1AH9** | Translational initiation factor IF1 from *E. coli*, NMR | 8.13 kDa | NMR |
| IF2 (+IF1, tRNA) | **1ZO1** | IF2, IF1 and tRNA fitted to cryo-EM of *E. coli* 70S initiation complex | 86.84 kDa | 13.8 Å (low) |
| IF3 (C-terminal domain only) | **1TIG** | Translation initiation factor 3 C-terminal domain | 10.75 kDa | 2.0 Å |
| RF2 | **1GQE** | Polypeptide chain release factor 2 from *E. coli* | 41.68 kDa | 1.81 Å |
| RF3 | **2H5E** | *E. coli* polypeptide release factor RF3 | 120.19 kDa (likely 2 chains → ~60 kDa monomer) | 2.8 Å |
| RRF | **1EK8** | Ribosome recycling factor from *E. coli* | 21.46 kDa | 2.3 Å |
| MTF / Fmt | **1FMT** | Methionyl-tRNA^fMet formyltransferase from *E. coli* | 68.14 kDa (2 chains → ~34 kDa monomer) | 2.0 Å |
| MetRS (representative aaRS) | **1QQT** | Methionyl-tRNA synthetase from *E. coli* | 62.91 kDa | 2.03 Å |
| AspRS (representative class-II aaRS) | **1L0W** | Aspartyl-tRNA synthetase-1 | 132.25 kDa (dimer) | 2.01 Å |
| tRNA (representative) | **1EHZ** | Yeast phenylalanine tRNA | 25.2 kDa | 1.93 Å |
| Creatine kinase | **2CRK** | Muscle creatine kinase | 43.69 kDa | 2.35 Å |
| Myokinase / adenylate kinase | **4AKE** | Adenylate kinase | 47.24 kDa (2 chains → ~23.6 kDa monomer) | 2.2 Å |
| Nucleoside-diphosphate kinase | **2HUR** | *E. coli* nucleoside diphosphate kinase | 92.68 kDa (oligomer) | 1.62 Å |
| Inorganic pyrophosphatase | **2AU7** | R43Q variant of *E. coli* inorganic pyrophosphatase | 20.09 kDa (monomer; functional hexamer) | 1.05 Å |
| Phi29 DNA polymerase (SpudCell replicase) | **2PYJ** | Phi29 DNA polymerase ternary complex with primer-template and incoming nucleotides | 158.99 kDa (complex) | 2.03 Å |

### Inferences
- SpudCell runs PURExpress **Solution B at 60% v/v** against a standard protocol of 30% v/v, so the ribosome and enzyme loading is plausibly **~2× the stock PURExpress level**, while Solution A (the small-molecule half) is cut to 0.1× because the authors substitute their own energy and rNTP mixes. This is my inference from the stated volume fractions; the paper does not state a ribosome molarity.
- The Phi29 polymerase is added as a **purified enzyme (0.4 U/µL)** *and* encoded on the genome (pREP) — so for visualisation it exists both as a supplied part and a self-made part.

### Gaps
- **The per-component table above is reported by a review, not read by me from Shimizu et al. 2001 directly.** I could not access the *Nature Biotechnology* full text (DOI 10.1038/90802) in this session.
- **Important caveat on the EF-Tu value:** EF-Tu at 0.92 µM — below the 1.2 µM ribosome concentration — is biochemically surprising, since EF-Tu must be present at roughly stoichiometric or greater levels than aminoacyl-tRNA. The units in the source table may be mis-transcribed (0.92 mg/mL of the 43.7 kDa protein would be ~21 µM, which fits expectations). **Do not present 0.92 µM as settled**; it needs verification against the original Table 1 or NEB's PURExpress documentation, which I was not able to retrieve.
- NEB PURExpress documentation (component list and ribosome molarity for the commercial kit) was not retrieved.
- Per-protein molarities for the 20 aaRSs are not available — the source gives activity units only, which cannot be converted to µM without specific activities.
- **Two PDB IDs I checked turned out to be the wrong organism and should NOT be used as "E. coli PURE" representatives:** `1ZBT` is RF1 from *Streptococcus mutans*, and `4FN5` is EF-G from *Pseudomonas aeruginosa*. I did not find verified *E. coli* RF1 and EF-G standalone entries; for a visualisation, EF-G and RF1 are best taken from an *E. coli* 70S complex structure, but I could not confirm a specific ID.

---

## Genetic program: the DNA templates

### Takeaway
SpudCell's genome is **90.3 kbp**, physically split across a small set of plasmids encoding the translation apparatus, Phi29 replicase, T7 RNAP, the αHL pore and a GFP reporter. Templates are supplied at **~10 nM each**. The paper's own Table S6 enumerates **seven** named plasmids summing to 90.3 kbp, while the body text says "eight" — a real internal inconsistency.

### Cited Findings

**Genome table (SpudCell Table S6, read verbatim from the manuscript):**

| Plasmid | Size | Genes encoded |
|---|---|---|
| pREP | 4.6 kbp | Phi29 DNA polymerase (replicase) |
| pLD1 | 30.1 kbp | RF1, HisRS, TyrRS, CysRS, TrpRS, SerRS, ValRS, MetRS, ArgRS, GlnRS, LeuRS, ThrRS, LysRS |
| pLD2 | 20.0 kbp | AsnRS, IleRS, AlaRS, PheRS1, PheRS2, MTF, EF-Ts, IF3, IF1 |
| pLD3 | 23.4 kbp | AspRS, ProRS, GlyRS1, GlyRS2, GluRS, RF3, RF2, RRF, EF-G, IF2 |
| GFP | 2.5 kbp | Green fluorescent protein (reporter) |
| T7RNAP | 5.4 kbp | T7 RNA polymerase |
| αHL | 4.3 kbp | α-hemolysin, 6×His tagged |
| **Total** | **90.3 kbp** | |

— [SpudCell manuscript, Table S6](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf). The seven sizes sum arithmetically to exactly 90.3 kbp (4.6+30.1+20.0+23.4+2.5+5.4+4.3).

- Body text: "We built a synthetic minimal cell encapsulating a **90 kbp genome, divided into eight plasmids** (Table S6)." — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf). Secondary coverage splits three ways: seven plasmids per [ScienceAlert](https://www.sciencealert.com/for-the-first-time-scientists-say-theyve-built-a-synthetic-cell-from-scratch), eight per the [Asimov Press interview](https://www.asimov.press/p/spudcell-adamala), nine per [Biotic](https://biotic.org/spudcell/).
- qPCR tracked "all individual plasmids in the cell genome: **GFP, αHL, pLD1, pLD2, pLD3, pREP and T7RNAP**" — seven names. — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- The pLD1/pLD2/pLD3 plasmids were a **gift from Anthony Forster**; the αHL and T7 RNA polymerase plasmids a gift from **Vincent Noireaux**; the pREP plasmid a gift from **Hannes Mutschler and Kai Libicher**. — [SpudCell manuscript, Acknowledgments](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- "Prior analysis has speculated that a minimal genome for a living cell could be as small as **113 kbp**. The synthetic cells presented here encode a 90 kbp genome." — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- Template concentrations: genome templates typically **10 nM each** (Methods §11); **3 nM αHL plasmid** in the starting cell population for cell-cycle experiments; fusion efficiency rises with αHL plasmid up to ~10 nM and falls above that. Generation counter: 1 nM top strands in cells, 4 nM bottom oligo per feeder generation. — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf); [spudcell-lab reference](https://github.com/gabrielekarra/spudcell-lab/blob/main/docs/spudcell-reference.md)
- Replication mechanism: "We used the **Phi29 replicase to carry out rolling circle amplification** of the plasmids constituting the genome", via TTcDR (Transcription-Translation coupled DNA Replication), based on the *Bacillus subtilis* phage Phi29 replicase. New DNA was detected only when Phi29 was present; samples were DpnI-digested first to distinguish new from input DNA. — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- The Adamala interview confirms the genome is replicated by "a rolling-circle viral polymerase", and that the team plans to consolidate to a **single megaplasmid of ~40–45 kbp** to fix random segregation at division. — [Asimov Press](https://www.asimov.press/p/spudcell-adamala)

**Reporter protein structures:**

| Reporter | PDB ID | Structure weight | Resolution |
|---|---|---|---|
| Superfolder GFP | **2B3P** | 29.14 kDa | 1.4 Å |
| GFP (*Aequorea victoria*, wild-type fold) | **1EMA** | 27.23 kDa | 1.9 Å |

— fetched live from the RCSB Data API.

### Inferences
- The 90.3 kbp total and the seven-row Table S6 are self-consistent; the "eight plasmids" in the body text is most likely a drafting error, or counts the generation-counter oligo construct as a genome element. For a visualisation, **render seven plasmids** and footnote the discrepancy.
- Because the cell cannot make ribosomes or lipids, the genome encodes only the *protein* half of the translation apparatus plus replication, transcription, feeding and division — ribosomes, tRNAs and lipids arrive from feeder liposomes.

### Gaps
- Individual gene/ORF lengths within pLD1–3 are not broken out; only plasmid totals.
- The division-tag membrane protein is described functionally by the interview ("a second population of membrane proteins carries a division tag"; division by protein crowding, not a contractile ring — [Asimov Press](https://www.asimov.press/p/spudcell-adamala)) but I did not locate its molecular identity or a plasmid row for it in Table S6.
- Promoter details (T7 promoter usage per plasmid) were not extracted.

---

## Copy numbers per vesicle: the arithmetic

### Takeaway
The paper's own conversion basis is a **1.5 µm liposome of 1.77 fL**, in which **1 nM ≈ 1.06 copies**. Applying N = c × V × N_A to the PURE table gives roughly **1.3 × 10³ ribosomes** and **~10 copies of each plasmid** in such a cell — and only a handful of copies of anything present at single-digit nM, which is exactly the "too few molecules" regime.

### Cited Findings

- **SpudCell Table S8, verbatim:** "Conversion of plasmid concentration to plasmid copy number. The table is prepared for **1.5 µm liposomes with 1 mM lipids, assuming volume of 1.77 fL per liposome**": 1 nM → **1.06** copies; 5 nM → **5.32**; 10 nM → **10.64**; 15 nM → **15.96**. — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- The formula is the standard Poisson mean: "the mean number μ_i of entrapped i-th solute (initially present in solution with a concentration C_i) in a vesicle of volume V is given by **μ_i = N_A C_i V**." — [Extrinsic stochastic factors review, *Synthetic Biology* 3(1):ysy011](https://academic.oup.com/synbio/article/3/1/ysy011/5060605)
- Stochastic encapsulation effects "will affect the solute encapsulation efficiency **especially in the case of small liposomes and low solute concentrations**", from simulations of PURE encapsulation under both Poisson and power-law models; the ribosome is treated as "an individual macromolecule within the roughly 80 PURE macromolecules". — [Characterization of the emergent properties of a synthetic quasi-cellular system, BMC Bioinformatics](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3434441/)
- Caveat on the model: "no experimental studies are available as yet to ascertain whether a power law rules the encapsulation of multiple solutes, as in the PURE system." — [Synthetic Biology ysy011](https://academic.oup.com/synbio/article/3/1/ysy011/5060605)
- **Sources conflict on how much low copy number actually matters.** One review of liposome-encapsulated cell-free expression attributes uncorrelated component levels to "the low copy-number of some components in liposome-confined reactions"; a 2021 *ACS Synthetic Biology* paper using commercial PURExpress argues that "stochastic effects associated with low copy numbers should be virtually absent because other components are present at similar or higher concentrations." — [Synthetic Biology ysy011](https://academic.oup.com/synbio/article/3/1/ysy011/5060605); [Cell-Free Gene Expression Dynamics in Synthetic Cell Populations, ACS Synth Biol](https://pubs.acs.org/doi/10.1021/acssynbio.1c00376)
- The SpudCell paper itself notes the cartoon figures are "a visual guide only, not an accurate description of content of each cell (each cell contains **multi-plasmid genome, multiple copies of ribosomes, polymerases, and generation counters**)" — a useful caution for any visualisation. — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)

### Inferences — all arithmetic shown, N = c × V × N_A, N_A = 6.022 × 10²³ mol⁻¹

**Step 1 — vesicle volumes** (V = 4/3 π r³):
- d = 1.0 µm: V = (4/3)π(0.5 × 10⁻⁶ m)³ = 5.236 × 10⁻¹⁹ m³ = **0.524 fL**
- d = 1.5 µm: V = (4/3)π(0.75 × 10⁻⁶ m)³ = 1.767 × 10⁻¹⁸ m³ = **1.767 fL** ✓ matches the paper's stated 1.77 fL
- d = 2.0 µm: V = (4/3)π(1.0 × 10⁻⁶ m)³ = 4.189 × 10⁻¹⁸ m³ = **4.19 fL**

**Step 2 — validate against the paper.** 1 nM in 1.767 fL = (1 × 10⁻⁹ mol/L)(1.767 × 10⁻¹⁵ L)(6.022 × 10²³) = **1.064 copies**, versus the paper's 1.06. The method reproduces Table S8 exactly, so the same conversion can be trusted for the PURE components.

**Step 3 — copy numbers per vesicle** (using the published PURE concentrations; all ESTIMATES derived by me):

| Species | Conc. | d = 1.0 µm (0.524 fL) | d = 1.5 µm (1.77 fL) | d = 2.0 µm (4.19 fL) |
|---|---|---|---|---|
| 70S ribosome | 1.2 µM | **≈ 378** | **≈ 1,280** | **≈ 3,030** |
| IF1 | 2.7 µM | ≈ 852 | ≈ 2,870 | ≈ 6,810 |
| IF3 | 1.5 µM | ≈ 473 | ≈ 1,600 | ≈ 3,780 |
| EF-Tu (at the table's 0.92 µM — see caveat) | 0.92 µM | ≈ 290 | ≈ 979 | ≈ 2,320 |
| EF-G | 0.26 µM | ≈ 82 | ≈ 277 | ≈ 656 |
| RF3 | 0.17 µM | ≈ 54 | ≈ 181 | ≈ 429 |
| Each plasmid at 10 nM | 10 nM | ≈ 3.2 | **≈ 10.6** | ≈ 25.2 |
| αHL plasmid at 3 nM | 3 nM | ≈ 0.95 | **≈ 3.2** | ≈ 7.6 |
| Generation-counter top strand at 1 nM | 1 nM | ≈ 0.32 | ≈ 1.06 | ≈ 2.5 |
| Amino acids (each, at 2 mM SpudCell / 0.3 mM PURE) | 2 mM | ≈ 6.3 × 10⁸ | ≈ 2.1 × 10⁹ | ≈ 5.0 × 10⁹ |
| ATP (2 mM) | 2 mM | ≈ 6.3 × 10⁸ | ≈ 2.1 × 10⁹ | ≈ 5.0 × 10⁹ |
| Membrane lipids (from the geometry above, not concentration) | — | ≈ 8.9 × 10⁶ | ≈ 2.0 × 10⁷ | ≈ 3.6 × 10⁷ |

Worked example for the ribosome at 1.5 µm: (1.2 × 10⁻⁶ mol/L)(1.767 × 10⁻¹⁵ L) = 2.12 × 10⁻²¹ mol; × 6.022 × 10²³ = **1,277 ribosomes**.

**Step 4 — the "too few molecules" point.** At 3 nM αHL plasmid in a 1.0 µm vesicle the Poisson mean is **0.95**, i.e. below one copy. Under Poisson loading with μ = 0.95, P(zero copies) = e^(−0.95) ≈ **0.39** — roughly 39% of such vesicles would carry no αHL gene at all and therefore could never feed or fuse. This is the quantitative core of the small-vesicle problem, and it is a direct inference from the Poisson formula cited above rather than a figure the papers state. It also explains why SpudCell extrudes cells at **2 µm** (≈7.6 copies, P(zero) ≈ 5 × 10⁻⁴) rather than at sub-micron sizes.
- If, as inferred above, PURExpress Solution B at 60% v/v roughly doubles the stock ribosome loading, the per-cell ribosome counts for SpudCell could be ~2× the table values (≈2,600 in a 1.5 µm cell). Flagged as inference only.

### Gaps
- No published measurement of ribosomes-per-vesicle was found; all per-vesicle protein counts here are calculated, not measured.
- SpudCell does not state its own ribosome molarity, so the ribosome counts above inherit the Shimizu-formulation value rather than SpudCell's actual PURExpress-derived value.
- Whether encapsulation follows Poisson or a power law for multi-solute mixtures like PURE is explicitly unresolved in the literature — so counts could be systematically off, in either direction, for the smallest vesicles.

---

## Sizes: molecular weights and dimensions for drawing to scale

### Takeaway
A scale drawing spans about six orders of magnitude: a 1.5 µm vesicle (1500 nm) down to a water molecule, with the 70S ribosome (~20 nm, 2.2 MDa) as the largest single machine and the αHL pore (~10 nm tall, 233 kDa) as the only object spanning the 4 nm membrane.

### Cited Findings

| Object | MW | Dimension | Source |
|---|---|---|---|
| Synthetic cell (SpudCell) | — | 1.5 µm reference diameter / 1.77 fL; extruded at 2 µm | [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf) |
| Feeder liposome | — | extruded at 0.4 µm | [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf) |
| Lipid bilayer | — | ~4 nm (POPC); SANS fit ~3.7 nm | [PMC6506804](https://pmc.ncbi.nlm.nih.gov/articles/PMC6506804/) |
| 70S ribosome | **2210 kDa** (PDB 7K00 structure weight) | ~20 nm across (one review); 18 nm (another source); eukaryotic 23–30 nm | RCSB Data API 7K00; [ScienceDirect ribosome overview](https://www.sciencedirect.com/topics/immunology-and-microbiology/mitochondrial-ribosome); [MGCUB lecture notes](https://www.mgcub.ac.in/storage/materials/202004130311327f031a10bc.pdf) |
| 70S ribosome (alternative mass figure) | ~2.6 × 10⁶ Da | — | patent texts cited in search; **sources differ: 2.2 MDa (PDB model) vs ~2.6–2.7 MDa (textbook)** |
| α-hemolysin heptamer | **233.03 kDa** | channel ~100 Å long; bore 14–46 Å; 28 Å hydrophobic belt; 14-strand β-barrel | [RCSB 7AHL](https://www.rcsb.org/structure/7ahl) |
| MscL pentamer | 94.68 kDa | — | RCSB Data API 2OAR |
| T7 RNA polymerase (elongation complex) | 113.54 kDa | — | RCSB Data API 1MSW |
| EF-Tu | ~43.7 kDa monomer (87.41 kDa, 2 chains) | — | RCSB Data API 1EFC |
| EF-Tu·EF-Ts | 145.13 kDa | — | RCSB Data API 1EFU |
| Phi29 DNA polymerase ternary complex | 158.99 kDa | — | RCSB Data API 2PYJ |
| tRNA | 25.2 kDa (PDB 1EHZ); ~25 kDa reported | **~75 Å (7.5 nm)** end to end | RCSB Data API 1EHZ; [ScienceDirect](https://www.sciencedirect.com/topics/immunology-and-microbiology/mitochondrial-ribosome) |
| Superfolder GFP | 29.14 kDa | — | RCSB Data API 2B3P |
| GFP | 27.23 kDa | — | RCSB Data API 1EMA |
| Creatine kinase | 43.69 kDa | — | RCSB Data API 2CRK |
| Adenylate kinase (myokinase) | ~23.6 kDa monomer (47.24 kDa, 2 chains) | — | RCSB Data API 4AKE |
| NDK | 92.68 kDa oligomer | — | RCSB Data API 2HUR |
| Inorganic pyrophosphatase | 20.09 kDa monomer | — | RCSB Data API 2AU7 |
| DOPC / DOPE / cholesterol | 786.1 / 744.0 / 386.7 g/mol | — | PubChem CIDs 10350317 / 9546757 / 5997 |
| IF1 | 8.13 kDa | — | RCSB Data API 1AH9 |
| RRF | 21.46 kDa | — | RCSB Data API 1EK8 |
| RF2 | 41.68 kDa | — | RCSB Data API 1GQE |
| MTF | ~34 kDa monomer (68.14 kDa, 2 chains) | — | RCSB Data API 1FMT |
| MetRS | 62.91 kDa | — | RCSB Data API 1QQT |
| AspRS | 132.25 kDa dimer | — | RCSB Data API 1L0W |

### Inferences
- "Structure weight" from RCSB is the weight of the deposited asymmetric unit, which for several entries contains more than one copy of the protein or includes bound DNA/RNA/ligands. Where I could tell the chain count I divided; where the complex includes nucleic acid (1MSW, 2PYJ) the figure is the complex, not the protein. A visualisation should use per-chain masses, not these totals, for anything but the ribosome and αHL.
- At a scale where a 1.5 µm vesicle is 1500 px, a ribosome is 20 px, an αHL pore 10 px, a tRNA 7.5 px, and the bilayer 4 px — so a literal to-scale drawing will make everything but the vesicle nearly invisible. Any usable figure needs either a magnified inset or an explicit scale break.

### Gaps
- **Ribosome mass sources disagree** (2.2 MDa from the PDB model vs ~2.6–2.7 MDa in textbook/patent sources). The PDB figure is lower because deposited models omit some disordered or unmodelled components; prefer ~2.3–2.5 MDa with the discrepancy noted.
- I could not reach the BioNumbers database itself, so no BioNumbers IDs are cited; dimension figures for the ribosome come from reviews and lecture material of varying quality rather than a canonical database entry.
- No dimensions (nm) were located for T7 RNAP, EF-Tu, GFP or the aaRSs — these must be measured from the PDB coordinates directly (e.g. bounding box from the mmCIF) rather than quoted.

---

## Specific UMN / Adamala-lab components and prior work

### Takeaway
SpudCell builds directly on a decade of Adamala-lab liposome work — particularly programmable fusion and differentiation of synthetic minimal cells — and on Noireaux (also UMN) for αHL and T7 RNAP plasmids, Forster for the pLD translation-machinery plasmids, and Mutschler/Libicher for the pREP replication plasmid.

### Cited Findings
- **Adamala-lab prior work cited as the basis of the fusion mechanism:** Gaut, N. J. *et al.*, "Programmable Fusion and Differentiation of Synthetic Minimal Cells", *ACS Synthetic Biology* **11**, 855–866 (2022) — reference 34 in the SpudCell manuscript. — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- **Liposome preparation lineage:** Fujii, S. *et al.*, "Liposome display for in vitro selection and evolution of membrane proteins", *Nature Protocols* — reference 35, the oil-extrusion protocol SpudCell follows. — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- **αHL functionalisation precedent:** Harjung, A., Fracassi, A. & Devaraj, N. K., "Encoding extracellular modification of artificial cell membranes using engineered self-translocating proteins", *Nat. Commun.* **15**, 9363 (2024) — reference 62, the basis for the Asp129 tag insertion site. — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- **αHL cell-free expression precedent:** Chalmeau, J., Monina, N., Shin, J., Vieu, C. & Noireaux, V., "α-Hemolysin pore formation into a supported phospholipid bilayer using cell-free expression", *BBA* — reference 64. — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- **Membrane growth by lipid biosynthesis (the alternative route SpudCell did not take):** Exterkate, M., Caforio, A., Stuart, M. C. A. & Driessen, A. J. M., "Growing Membranes in Vitro by Continuous Phospholipid Biosynthesis from Free Fatty Acids", *ACS Synthetic Biology* **7**, 153–165 (2018) — reference 33. — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- **Why SpudCell feeds rather than synthesises:** "Our synthetic cells have a very limited metabolism and **cannot make ribosomes**; complete metabolic independence will require a larger genome... we needed a method for feeding enzymes, small molecules, ribosomes, and lipids... We achieved that using small 'feeder' liposomes as a source of both lipids for membrane growth, and other molecules." The feeders "contain all the enzymes and small molecules needed for synthetic cell metabolism (RNA polymerase, Phi29, PURE system) **but no DNA**." — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- **Division mechanism:** cells were "first divided using mechanical extrusion, to provide high division yields", with lower-yield genetically encoded division shown later in the paper. The interview describes genetically encoded division as relying on **protein crowding, not a contractile ring**, with the number of daughters set by how much of the division-tag protein the genome encodes, and notes the cell lacks a cytoskeleton. — [SpudCell manuscript](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf); [Asimov Press](https://www.asimov.press/p/spudcell-adamala)
- **Scope of the demonstration:** five generations of cell cycle, with yields dropping each generation as waste accumulates; the system shows a primitive form of selection but **has not been shown to evolve**. — [Asimov Press](https://www.asimov.press/p/spudcell-adamala); [ScienceAlert](https://www.sciencealert.com/for-the-first-time-scientists-say-theyve-built-a-synthetic-cell-from-scratch)
- Funding: John Templeton Foundation award 61184. — [SpudCell manuscript, Acknowledgments](https://static.foxnews.com/foxnews.com/content/uploads/2026/07/spudcell-manuscript.pdf)
- Kate Adamala is at the University of Minnesota and co-founded the Build-a-Cell initiative. — [Wikipedia: Kate Adamala](https://en.wikipedia.org/wiki/Kate_Adamala); coverage of the result in [Science in Poland](https://scienceinpoland.pl/en/news/news,113820,polish-researchers-team-first-build-synthetic-cell-scratch.html)
- A separate, contemporaneous *Nature Communications* paper reports "A synthetic cell with integrated DNA self-replication and lipid biosynthesis" — a PURE-in-liposome system that *does* make its own lipids. Authorship was not established from the search result, so **do not attribute it to the Adamala lab**. — [Nat. Commun. s41467-026-69531-9](https://www.nature.com/articles/s41467-026-69531-9)

### Inferences
- For a visualisation, the SpudCell "parts list" naturally splits into three tiers: (1) **supplied, not encoded** — ribosomes, tRNAs, amino acids, NTPs, lipids, purified Phi29; (2) **encoded and made** — the 20 aaRSs, IF1/2/3, EF-Ts, EF-G, RF1/2/3, RRF, MTF, T7 RNAP, αHL, Phi29, GFP; (3) **structural** — the DOPE/DOPC/cholesterol bilayer and Ni-NTA lipid tags. Tier 2 maps one-to-one onto Table S6, which makes it the natural backbone of a figure.
- The sharpest visual story is the feeding cycle: a 2 µm cell expressing His-αHL, a 0.4 µm Ni-NTA feeder docking onto the displayed His tag, fusion, and lumen mixing — all three stages are quantified in the paper.

### Gaps
- Earlier Adamala-lab work on **communication between synthetic cells** and synthetic-cell **organelles** was not retrieved in this session; the question asks for it and I found no citations for those specific lines of work beyond the 2022 fusion/differentiation paper.
- The Protobiology page describes a 1 mol% azido-lipid immobilisation setup that **conflicts** with the 0.6 mol% Ni-NTA figure in the primary manuscript; I treat the manuscript as authoritative and flag Protobiology as unreliable here. — [Protobiology](https://protobiology.org/spudcell.php)
- The [spudcell-lab GitHub dossier](https://github.com/gabrielekarra/spudcell-lab/blob/main/docs/spudcell-reference.md) is an **unofficial third-party compilation**. Every figure I took from it I independently confirmed in the primary manuscript text, except the resource-limitation series (Fig. 5a values) and the Ni-NTA >1 mol% cutoff, which remain single-sourced to that dossier.
