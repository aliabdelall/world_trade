# Xenobots and Anthrobots: synthetic living machines (Levin/Tufts + Bongard/UVM)

Scope note: all numbers below come from the primary papers where possible (PNAS 2020, Science Robotics 2021, PNAS 2021, Advanced Science 2023/2026). Where only press material was available, that is flagged. Several published numbers conflict *within* the same paper (noted explicitly) — the report writer should not silently harmonize them.

## Xenobots v1 (2020, PNAS): evolutionary design + surgical construction

### Takeaway
"A scalable pipeline for designing reconfigurable organisms" (Kriegman, Blackiston, Levin, Bongard, PNAS 117(4):1853–1859, 13 Jan 2020) coupled an evolutionary algorithm running on UVM's Deep Green GPU cluster to manual micro-surgery on *Xenopus laevis* embryonic cells. Six sub-millimeter constructs were physically built from the in-silico designs; locomotion came from contracting cardiac muscle, not cilia (cilia were genetically suppressed), and the quantitative claim demonstrated was that body-plan orientation predicted direction of net displacement.

### Cited Findings
- Paper: "A scalable pipeline for designing reconfigurable organisms," PNAS 117(4):1853–1859, published 13 Jan 2020 — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6994979)
- Design loop: a behavioral goal (maximize net displacement) plus building blocks of contractile (red) and passive (cyan) voxels were handed to an evolutionary algorithm; **100 independent evolutionary trials** were run from different random starting populations. Population size and generation count are not given in the main text — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6994979)
- Fitness: designs ranked by net displacement over a **10-second** evaluation, with phase-modulated contraction at **2 Hz**; a second pass added first-order hydrodynamics and randomized actuation phase offsets (perturbed with SD 0.4π) as a robustness filter — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6994979)
- Pass-2 designs maintained ground contact **93.3%** of the time vs **52.7%** for pass-1 designs (pass-1 gaits were not realizable in vivo) — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6994979)
- Compute: the paper acknowledges the Vermont Advanced Computing Core but gives no cluster specs. UVM/press material identifies the machine as **Deep Green**, added to VACC in 2019 on a ~$1M NSF grant, >70 GPUs, >8 petaflops mixed precision; press says the 100 runs "considered billions of designs" — [UVM VACC](https://www.uvm.edu/vacc/about); [UVM News](https://www.uvm.edu/uvmnews/news/team-builds-first-living-robots). Note: a VACC page calls the main system "Bluemoon" with Deep Green a later addition, so press descriptions of "the supercomputer" are loose.
- Cell sources: pluripotent cells from blastula-stage (St. 9) *X. laevis* animal caps, **five caps pooled per aggregate**; contractile tissue from presumptive cardiac field cells (stage 23–24) that differentiate into cardiomyocytes — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6994979)
- Construction: reaggregation for **24 h at 14 °C**, shaping begun 48 h later by manual subtraction with surgical forceps and a **13-µm wire cautery electrode**. Designs with >50% muscle were filtered out, and concavities had to be ≥**100 µm** wide — described as 12% of total body length (implying body length ≈0.8 mm) — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6994979)
- Scale: figure scale bars are **500 µm** for the individual constructs — i.e. these are sub-millimeter, roughly 0.7–1 mm objects — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6994979)
- Cilia were deliberately suppressed by overexpressing Notch intracellular domain (NotchICD); **370 pg per transcript** of mRNA injected at the four-cell stage. So v1 motion is cardiomyocyte contraction pushing against the dish, not ciliary swimming — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6994979)
- Sample sizes: the evolved locomotion design was evaluated 25× in silico (1 min each); **six organisms were physically built** (three evaluated 4× and three 5×, 10 min each → 27 trajectories). An inverted-body control gave 22 trajectories (four inverted bots × 5 runs + two × 1) — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6994979)
- Statistics: movement direction matched prediction (P < 0.01); inverting the body reduced displacement in silico (P < 0.001) and in vivo (P < 0.0001) — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6994979)
- Lifespan: constructs self-locomote for "days or weeks" without added nutrients; they carry their own yolk-derived energy — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6994979)
- Additional behaviors (object manipulation, debris transport, collective behavior) were shown **qualitatively**, with no main-text sample sizes — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6994979)
- Self-repair was reported in press coverage via Bongard: "We sliced the robot almost in half and it stitches itself back up and keeps going" — [UVM News](https://www.uvm.edu/uvmnews/news/team-builds-first-living-robots)
- Authors' own stated limitations: cilia were not modeled and were suppressed; cardiomyocyte coordination was modeled only as random noise; sim-to-real transfer was shown for at least one design and only when upright; shaping remains manual; the generality of the approach is "as of yet unknown"; the constructs have no nervous system — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6994979)

### Inferences
- "Designed by a supercomputer, built by hand" is the accurate framing: the evolutionary search produced a body-plan shape, but construction was manual micro-surgery, and only one or two evolved designs made it into flesh. The quantitative in-vivo claim is narrow (direction/displacement vs an inverted control), not a demonstration that the evolved shape was optimal.
- Reported speeds in µm/s are absent from v1; velocity appears only graphically. Any press figure for v1 speed should be treated as unsourced.

### Gaps
- Exact population size, number of generations, and total design evaluations in the 2020 evolutionary runs are not in the main text (press says "billions of designs" across 100 runs, which is a press figure).
- No numeric locomotion speed for v1.

## Xenobots v2 (2021, Science Robotics): self-assembling ciliated spheroids

### Takeaway
Blackiston et al., "A cellular platform for the development of synthetic living machines," *Science Robotics* 6(52), 31 Mar 2021, dropped the designed body plan and cardiac muscle entirely: dissociated animal-cap cells were simply allowed to heal into spheres, whose native multiciliated cells made them swim at >100 µm/s. v2 is faster, simpler to produce at scale, self-healing, and carries a proof-of-principle "molecular memory."

### Cited Findings
- Method: explants of *Xenopus* embryonic ectoderm (Nieuwkoop–Faber stage 9 animal caps) were excised, allowed to heal 30 min–1 h in 0.75× Marc's Modified Ringer's (pH 7.8), whereupon the tissue balls up into a sphere of presumptive ectoderm; it differentiates into ciliated epithelium over **4 days** — no sculpting or genomic editing required — [Science Robotics preprint PDF via NSF PAR](https://par.nsf.gov/servlets/purl/10357806)
- Speed and size: explants "became mobile in aqueous solutions and capable of moving at rates exceeding **100 µm/s**"; fully differentiated spheres averaged **487 ± 39 µm** (smallest cut explants, n = 15) to **602 ± 30 µm** (largest, n = 13). Doubling xenobot size significantly reduced average velocity — [NSF PAR](https://par.nsf.gov/servlets/purl/10357806)
- Movement first appears **4 days** after construction and average velocity stays constant across the cohort lifespan; wild-type and NotchICD explants have a lifespan of **~9 days** in standard 0.75× MMR, and the paper states the swimmers "survive for up to 10 days in mild saline solution without additional energy sources and for multiple months if supplemented with cell culture medium" (text elsewhere: "timeframes exceeding 90 days") — [NSF PAR](https://par.nsf.gov/servlets/purl/10357806)
- Cell count: press (Axios) reports "a few thousand cells" per bot and ~10-day survival on yolk — [Axios](https://www.axios.com/2021/03/31/frog-cells-living-robot). The companion PNAS 2021 paper states spheroids of **~3,000 cells** each — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8670470)
- Mortality: in no case was mortality observed; all individuals (n = 15) persisted through testing — [NSF PAR](https://par.nsf.gov/servlets/purl/10357806)
- Self-repair: bots given lacerations "were able to heal the wound" and resolve the injury within **48 hours of healing**, in all cases — [NSF PAR](https://par.nsf.gov/servlets/purl/10357806)
- Navigation: in a glass capillary of **0.58 mm (580 µm) inner diameter**, **42% of xenobots tested (n = 12)** traversed the full tube length and emerged; narrowing a maze to 2 mm produced frequent wall-circling — [NSF PAR](https://par.nsf.gov/servlets/purl/10357806)
- Behavioral profiling: 12 hours of movement recordings analyzed, n = 8 bots; trajectories tended toward circular rotation — [NSF PAR](https://par.nsf.gov/servlets/purl/10357806)
- Collective behavior: bots released into arenas covered with 5-µm silicone-coated iron oxide particles aggregated the particles into piles across the field, clearing regions of the arena — [NSF PAR](https://par.nsf.gov/servlets/purl/10357806)
- Swarm simulation: swarms of five simulated spherical xenobot disks (nine voxels diameter) were evolved for pile-making behavior over **500 generations**, across "hundreds of thousands of simulations" (vs a single swarm simulation in the 2020 work); the five champion swarms had mean fitness 4278.2 ± 76.69 vs random-network controls — [NSF PAR](https://par.nsf.gov/servlets/purl/10357806)
- Molecular memory: mRNA encoding the photoconvertible fluorescent protein **EosFP** was injected; green fluorescence converts permanently to red on exposure to 390-nm light, with total photoconversion within **2 min**. Ten xenobots were released into a **5-cm** arena containing an illuminated **7-mm** spot of 400-nm, 0.6-mW blue light for 1 h; two days later fluorescence imaging revealed which individuals had entered the lit zone (three individuals showed strong conversion) — [NSF PAR](https://par.nsf.gov/servlets/purl/10357806)

### Inferences
- v2 is a genuinely different construct from v1: bottom-up emergent ciliary propulsion from an unsculpted sphere, versus v1's top-down designed shape with implanted cardiac muscle. The paper says so explicitly, contrasting with "our previously reported design method."
- The "memory" is a one-bit, write-once, externally-read optical tag, not a memory the bot itself uses — a point press coverage frequently blurs.

### Gaps
- The Science Robotics text I retrieved was a two-column PDF extraction, so a few sentences are interleaved; figures/stats that appear only in supplementary material (fig. S1 etc.) were not retrieved.

## Xenobots v3 (2021, PNAS): "kinematic self-replication"

### Takeaway
Kriegman, Blackiston, Levin & Bongard, "Kinematic self-replication in reconfigurable organisms," *PNAS* 118(49):e2112672118 (29 Nov 2021) — note this is **PNAS, not Science Advances**. Swarms of ciliated spheroids swimming through a field of loose dissociated stem cells pushed those cells into piles; piles above a size threshold matured into new ciliated spheroids that could repeat the process. This is kinematic (mechanical gathering of pre-made parts), not template-copying replication, and it damps out after a few rounds.

### Cited Findings
- Setup: groups of **12 wild-type spheroids, aged 5–6 days**, placed among roughly **60,000 loose stem cells in a 60-mm dish**; stem-cell densities 25–150 cells/mm² (wild-type trials) and 61–91 cells/mm² (AI-designed semitoroid trials) — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8670470)
- Mechanism: parental motion pushes loose cells into piles; **piles of at least 50 cells** mature into ciliated offspring over about **5 days**; offspring are then transferred to a fresh dish with more loose cells to attempt the next round. **Without progenitors present, no offspring self-assembled** — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8670470)
- Wild-type result (5 independent trials): four produced one generation, one produced two; mean rounds **1.2 ± 0.4 SD** — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8670470)
- AI-designed semitoroid ("C-shape" with a narrow mouth) result (3 trials): one reached two generations before fungal contamination stopped it; the others reached three (at 61 cells/mm²) and four (at 91 cells/mm²); mean **3 ± 0.8 SD** rounds, a **250% increase** over wild type. Offspring diameter increased **149%** with semitoroid progenitors, and offspring size correlated with generations achieved (ρ = 0.93, P < 0.001) — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8670470)
- Evolutionary search: shapes encoded as generative neural networks placing voxels in a fixed volume; each run began with 16 random encodings and each evaluation used nine simulated progenitors in a simulated dish; the search ran **48 hours wall-clock on eight NVIDIA Tesla V100 GPUs**, with **49 independent optimization trials**. The paper does not report total simulated generations, does not use the word "Pac-Man," and does not name the cluster "Deep Green" (press/UVM material does) — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8670470); [UVM News](https://www.uvm.edu/news/story/scientists-create-next-generation-living-robots)
- Why it is not biological replication, in the authors' own terms: the constructs "lack clear constructor, copier, controller, or blueprint components" and so do not map onto von Neumann's self-replication framework; the behaviors are "currently rudimentary"; replication halts after a few rounds because offspring shrink each generation until they can no longer become self-motile — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8670470)
- The paper itself contains no explicit caveat about the *word* "replication" — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8670470)
- Utility claim is a forecast, not an experiment: a simulated microcircuit-completion task over 50 bifurcations switching on 5,024 light emitters, fit by symbolic regression/least squares to 2.7x² − 43x + 182.4 (R² = 0.9988); the authors note the quadratic growth may not hold in practice — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8670470)
- External critique of the terminology: Ars Technica science editor **John Timmer** called the research "generally interesting" but said xenobots do not really replicate because they do not make true copies — the team had "optimized a way of getting mobile clusters of cells to organize other cells into smaller clusters" — and blamed loose terminology for the exaggerated headlines — [Pioneer Works](https://pioneerworks.org/broadcast/xenobots-2-claire-evans)
- A dedicated US patent covers this behavior: US12215344B2, "Engineered multicellular ciliated organisms and kinematic self-replication thereof" — [Google Patents](https://patents.google.com/patent/US12215344)

### Inferences
- What was demonstrated: a mechanically-mediated, externally-supplied-parts assembly loop with hard physical limits (offspring must exceed ~50 cells and shrink each round), sustained for 1–4 rounds and requiring the experimenter to transfer offspring into a fresh cell supply. There is no heredity, no genotype copying, no variation-and-selection; the "parent" and "offspring" are genetically identical cells from the same embryos, and the AI's contribution was choosing a body shape that mechanically sweeps cells more efficiently.
- The strongest defensible claim is that a body shape found by simulation increased the number of sustained rounds ~2.5× and offspring diameter ~1.5× over the default sphere, in 3 trials vs 5 — small n on both sides.

### Gaps
- Offspring diameters in micrometers are not given in the text (only 500-µm figure scale bars).
- No independent replication of the self-replication result by an outside lab was found.

## Anthrobots (2023, Advanced Science): human tracheal-cell biobots

### Takeaway
Gumuskaya et al., "Motile Living Biobots Self-Construct from Adult Human Somatic Progenitor Seed Cells," *Advanced Science* 11(4):2303575 (published online 30 Nov 2023). Genetically unmodified adult human airway epithelial cells, cultured so their cilia end up facing outward, self-assemble into motile spheroids 30–500 µm across that live 45–60 days; aggregated "superbots" bridging a scratch in a human neuron monolayer produced localized gap closure within 72 h in 5 of 10 replicates. The repair mechanism is unknown.

### Cited Findings
- Cells: **normal human bronchial epithelial (NHBE) cells, purchased from Lonza (CC2540S)**, described as from "the adult human lung"; the Discussion also calls the origin "tracheal," so the paper uses both airway terms. Donors were adults whose cells had spent "over 4–8 decades" in the body; cells were not passaged beyond passage 3 — [Advanced Science via PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10811512/)
- No genetic modification: cells are "genetically wild-type," with no genomic editing, scaffolds, or nanomaterials — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10811512/)
- Self-assembly protocol: single cells seeded at **30,000 cells/mL into 25% Matrigel with retinoic acid for 14 days** forming apical-in spheroids; on day 14 released with dispase, strained through 40 µm, moved to low-adhesive dishes with retinoic acid, where they invert so cilia face outward. Motility begins within ~7 days of dissolution, peaking around day 10; total ≈**20 days (paper also says "3 weeks")** from single cell to cilia-coated motile bot. No surgery, tweezers or scalpels needed — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10811512/); [Tufts/Wyss release](https://wyss.harvard.edu/news/scientists-build-tiny-biological-robots-from-human-cells)
- Propulsion is ciliary: ciliobrevin blocked motility — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10811512/)
- Size: abstract gives **30–500 µm diameter**; the Discussion says "≈20 to 300+ micrometers" — **these two figures conflict within the paper** — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10811512/)
- Lifespan: stated as "living for **45–60 days**" in one place and "4–6 weeks" in another, after which they degrade into nonviable debris — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10811512/)
- Motility: speeds **5–50 µm/s**. Of **2,281 spheroids** screened, about **50% were non-movers**; motile n = 1,127. Four movement classes — circular, linear, curvilinear, "eclectic" — with persistence (probability of staying in the same class) of 92.1%, 80.0%, 75.3% and 39.6% respectively; switching between circular and linear was very rare (0.2–0.3%) — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10811512/)
- Morphotypes (~350 bots): Type 1 smallest/smoothest, uniformly ciliated (n = 125, mostly non-movers/wigglers); Type 2 largest, least regular, non-polarized cilia (n = 24, mostly linear movers); Type 3 irregular with polarized cilia (n = 201, mostly circular movers). 62% of non-movers were Type 1; ~85% of linear bots were Type 2; 88% of circular bots were Type 3. The paper notes the morphotype→behavior link is **correlational, not causal** — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10811512/)
- Bilateral symmetry along the movement axis was higher in linear bots, called "preliminary evidence" (circular-bot result p = 0.048, n = 15 circular vs 13 linear; linear result p = 0.1116) — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10811512/)
- Superbots: formed by letting multiple Anthrobots self-aggregate in a smaller dish; they fuse only in the days immediately after dissolution. Size is controlled by the number of bots per well; **no numerical superbot size is given** — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10811512/)
- Neuron assay — substrate: monolayers of human neurons derived from **human induced neural stem cells (hiNSCs)**, scratched to create a gap. Scratch width is given as **400–1,000 µm in the Results but 150–500 µm in the figure legend — a conflict within the paper** — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10811512/)
- Neuron assay — traversal: bots moved across scratches; circularity and speed correlated positively with scratch coverage (n = 17; text and legend report different slopes/p-values: slope 1.5, p = 0.01 vs slope 1.15, p = 0.017), and gyration vs scratch-trajectory similarity was quadratic (p = 0.006, n = 13) — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10811512/)
- Neuron assay — the actual repair result: a **superbot placed as a bridge across the scratch produced gap closure within 72 hours, at the bridge site only**. Of **N = 10 replicates, 50% of bridges stayed in contact with both sides for all three days, and all of those produced gap closure**. Gap-closure cell density at the bridge was statistically indistinguishable from native tissue (p = 0.37) and differed from adjacent and distal scratch regions (p = 0.006 and p = 0.005); mean closure aspect ratio 0.7 — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10811512/)
- Control: four days of agarose contact (passive mechanical loading) produced no repair, arguing against a purely mechanical explanation — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10811512/)
- Stated limitations: in vitro only, no in vivo data; the neural injury model has no immune cells, inflammatory signaling or endogenous repair cues; the biochemical/biophysical mechanism of repair is unknown; morphotype–movement link correlational; symmetry results preliminary with small n and borderline p; behavioral clustering used 30-s windows with inactive bots excluded; superbot formation limited to the early post-dissolution window; therapeutic applications (plaque clearance, mucus clearance, drug delivery) are explicitly speculative — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10811512/)
- Press framing matches the papers on the key caveat: Scientific American and Live Science both report that the researchers do not know the mechanism behind the neuron regrowth — [Scientific American](https://www.scientificamerican.com/article/robots-made-from-human-cells-can-move-on-their-own-and-heal-wounds/); [Live Science](https://livescience.com/technology/robotics/astonishing-biobots-called-anthrobots-can-help-neurons-regrow)

### Inferences
- The headline "biobots repair neurons" rests on 5 successful replicates out of 10, in a scratch assay on cultured hiNSC-derived neurons, with the effect strictly local to the bridge. It is a real, controlled in-vitro observation, not a demonstrated therapy, and the paper says so.
- The most methodologically significant claim is arguably not the repair but the autonomy of construction: unmodified adult human somatic cells, given only altered physical/chemical culture conditions, build a novel motile multicellular form with a stereotyped behavioral repertoire that is not part of their native (mucociliary clearance) role.

### Gaps
- Cells per Anthrobot is not stated in the paper.
- No numeric superbot dimensions.
- The size, scratch-width and lifespan internal conflicts are unresolved; I could not determine which figure the authors intend as canonical.

## Claimed vs demonstrated applications

### Takeaway
Everything in the application column is proposed. Demonstrated capabilities are confined to a dish: locomotion, debris aggregation, traversal of narrow channels, self-repair of lacerations, an optical exposure tag, kinematic pile-making for 1–4 rounds, and localized gap closure in a neuron scratch assay.

### Cited Findings
- Demonstrated (xenobots): directed locomotion predicted by designed body plan; object manipulation and transport (qualitative); collective aggregation of 5-µm iron-oxide particles into piles; traversal of a 580-µm capillary by 42% of n = 12; wound healing within 48 h; write-once EosFP light-exposure memory; kinematic pile-making — [NSF PAR](https://par.nsf.gov/servlets/purl/10357806); [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8670470)
- Demonstrated (Anthrobots): self-assembly from unmodified adult human cells, ciliary motility at 5–50 µm/s with four reproducible movement classes, superbot aggregation, and local gap closure across a scratched human-neuron monolayer in 5/10 replicates — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10811512/)
- Proposed only: targeted drug delivery, scraping arterial plaque, clearing mucus, microplastic collection, water-contamination sensing, environmental bioremediation, microcircuit/microfluidic cleaning, and patient-derived personalized medicine (bots built from the patient's own cells, avoiding immune rejection) — [Wyss/Tufts release](https://wyss.harvard.edu/news/scientists-build-tiny-biological-robots-from-human-cells); [Axios](https://www.axios.com/2021/03/31/frog-cells-living-robot); [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10811512/)
- The self-replication paper's "utility" argument for microcircuit completion is a simulation with a curve fit, explicitly not an empirical test — [PNAS/PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8670470)
- Containment/biosafety point the authors make: xenobots live only in very specific environments and are highly limited, in contrast to synthetic biology efforts that replicate readily in the biosphere — [Biological Robots essay, arXiv 2207.00880](https://arxiv.org/pdf/2207.00880v1)

### Inferences
- No application has been tested in an animal, in flowing physiological fluid, or against any disease model. The gap between demonstrated and proposed is roughly the entire translational pipeline.

### Gaps
- No published in vivo xenobot or Anthrobot study was found.

## Criticism and framing disputes

### Takeaway
The substantive disputes are terminological ("robot," "organism," "self-replication") rather than challenges to the underlying data; the authors themselves concede in a 2023 *Soft Robotics* essay that "organism" has no operational definition and that one of the authors does not consider the constructs organisms. The sharpest outside objections are that the self-replication framing overstates what happened and that the constructs are, in developmental-biology terms, sculpted animal caps.

### Cited Findings
- The authors' own response piece: Blackiston, Kriegman, Bongard & Levin, "Biological Robots: Perspectives on an Emerging Interdisciplinary Field," *Soft Robotics* (2023), preprint arXiv:2207.00880 — [SAGE](https://journals.sagepub.com/doi/full/10.1089/soro.2022.0142); [arXiv PDF](https://arxiv.org/pdf/2207.00880v1)
- In that essay: "The most common point of discussion is that our system is not a robot nor engineered"; the authors call that view valid but narrow — [arXiv 2207.00880](https://arxiv.org/pdf/2207.00880v1)
- Same essay, on "organism": "while reconfigurable organism is the specific nomenclature used in the manuscripts (the current author does not consider the designs organisms), this term can also be problematic as biologists currently have no operational definition of the word organism, with some arguing [it is] without technical meaning" — [arXiv 2207.00880](https://arxiv.org/pdf/2207.00880v1)
- Same essay, on novelty: regarding self-replication, "our innovation comes not from novel developmental insight, but rather using [simulation to reconfigure] tissues into novel configurations" — i.e. the authors concede the underlying cell behavior is known developmental biology and the contribution is the design/configuration step — [arXiv 2207.00880](https://arxiv.org/pdf/2207.00880v1)
- Kriegman's position in that essay: parts of animals are not robots on their own, but "once we artificially combine and [shape them for desired behaviors]" they become artifacts — "artificial yet fully biological robots." Bongard's: the boundary between bodies and brains, and between robot and non-robot, is not binary — [arXiv 2207.00880](https://arxiv.org/pdf/2207.00880v1); [SAGE](https://journals.sagepub.com/doi/full/10.1089/soro.2022.0142)
- The essay also rejects the von Neumann tape/machine dichotomy as applicable: "there is no clear 'tape' and 'machine' in our self-replicating xenobots" — [arXiv 2207.00880](https://arxiv.org/pdf/2207.00880v1)
- Ethics, per the authors: the "most pressing ethical concern of xenobot research" is that simulation-based design is energy-intensive and its carbon footprint grows with each second of simulation time — [arXiv 2207.00880](https://arxiv.org/pdf/2207.00880v1)
- John Timmer (Ars Technica) on replication: the bots "don't really replicate," the team "optimized a way of getting mobile clusters of cells to organize other cells into smaller clusters," and the loose terminology drove "inherently lazy" headlines — [Pioneer Works](https://pioneerworks.org/broadcast/xenobots-2-claire-evans)
- Unnamed developmental biologists, per the same piece, argue xenobots are "at best, 'animal caps' under a new name" and that calling animal caps robots is misleading — framed as a dispute about language rather than data. Blackiston has said the work "enraged" some developmental biologists partly over terminology — [Pioneer Works](https://pioneerworks.org/broadcast/xenobots-2-claire-evans)
- Bioethics commentary: a Bioethics Today piece argues xenobots lack the self-maintaining functions of organisms, so are best called "life-forms" but not organisms, and flags that future biobots with nervous systems could raise sentience and moral-status questions — [Bioethics Today](https://bioethicstoday.org/blog/living-robots-ethical-questions-about-xenobots/)
- Wikipedia summarizes the state of play as an open debate over whether xenobots are robots, organisms, or something else — [Wikipedia](https://en.wikipedia.org/wiki/Xenobot)

### Inferences
- I found **no published methodological rebuttal** disputing the experimental results themselves (no failed-replication paper, no technical comment in PNAS). The criticism is about category labels, novelty framing, and press amplification, with the authors largely conceding the terminological point while defending the usefulness of the "robot" frame.
- The sentience objection is prospective, and the Feb 2026 neurobot work (below) is exactly the development that would make it concrete.

### Gaps
- I could not find a named critic from outside the group making a sustained, peer-reviewed objection; the critiques cited are from a science journalist and from unnamed biologists quoted in a long-form piece. The authors' own essay is the fullest catalogue of objections, which is a self-reported source.
- I did not locate the specific bioethics journal literature (as opposed to blog commentary) on biobot moral status.

## Work after 2023

### Takeaway
Three lines: an Anthrobot life-cycle/transcriptome paper (2025, *Advanced Science*), "neurobots" — frog biobots with surgically implanted neural precursors that grow a self-organized nervous system (Feb 2026, *Advanced Science*) — and a 2026 preprint on calcium-signaling "memory" in xenobots. No independent replication by an unaffiliated lab was found.

### Cited Findings
- Gumuskaya, Levin et al., "The Morphological, Behavioral, and Transcriptomic Life Cycle of Anthrobots," *Advanced Science* 12(31):2409330 (2025), DOI 10.1002/advs.202409330 — tracks morphogenesis, maturation and demise; reports "massive remodeling of gene expression relative to their cellular source, including several embryonic patterning genes"; 27 Anthrobots were examined through the inversion in which cilia move to the outer surface, yielding two behavior patterns — [DOAJ record](https://library.kab.ac.ug/Record/doaj-art-5267fc4ced9b4db883ff38d50c7f2f6c/Details); [preprint](https://sciety.org/articles/activity/10.31219/osf.io/whm5u)
- Epigenetic-age claim from the same line of work: cells from a 21-year-old donor with an epigenetic age of 25 produced Anthrobots measuring 18.7 years, reported as a ~25% reduction in epigenetic age. This comes from secondary coverage and a preprint, not from a figure I verified in the final paper — treat as preliminary — [News-Medical](https://www.news-medical.net/news/20250621/Formation-of-tiny-living-bots-can-reset-the-cellular-aging-clock.aspx); [Templeton](https://www.templeton.org/news/can-we-turn-back-time-anthrobots-can)
- Neurobots: Fotowat, Levin et al., "Engineered Living Systems With Self-Organizing Neural Networks: From Anatomy to Behavior and Gene Expression," *Advanced Science*, 20 Feb 2026. Undifferentiated *X. laevis* embryonic skin tissue is balled into a sphere during the 30-min healing window, and neuronal precursor cells from separate donor embryos are micro-surgically implanted into the interior; bots heal in ~2 days and multiciliated cells appear ~1 day later. The precursors matured into neurons with cell bodies, axons and dendrites, connected to each other, and extended processes to surface cells including multiciliated cells, goblet cells, ionocytes and small secretory cells — [EurekAlert/Wyss](https://www.eurekalert.org/news-releases/1120086); [IEEE Spectrum](https://spectrum.ieee.org/neurobot-living-robot-nervous-system)
- Neurobot phenotype: more elongated, more active, more complex spontaneous movement with recurring motifs, and substantially different global gene expression vs plain biobots and sham controls. Pentylenetetrazole (a GABA-A inhibitor) made plain biobots *less* motile, which surprised the team; neurobots either increased or decreased movement complexity. Unexpectedly, a large upregulated gene group was linked to *Xenopus* visual-system development — the authors state protein-level validation and cell-level mapping are still needed, and no light-driven behavior has been tested — [EurekAlert/Wyss](https://www.eurekalert.org/news-releases/1120086); [phys.org](https://phys.org/news/2026-03-frog-cell-neurobots-nervous-gene.html)
- Funders of the neurobot work: Department of Defense, John Templeton Foundation, Northpond Ventures — [EurekAlert](https://www.eurekalert.org/news-releases/1120086)
- Planned extension: Levin's team intends to add human neural cells to Anthrobots; as of the reporting this is a plan, not a result — [IEEE Spectrum](https://spectrum.ieee.org/neurobot-living-robot-nervous-system)
- Xenobot "memory" preprint (2026): Levin's group (with Vaibhav Pai, James A. Traer, Megan M. Sperry, Yuxin Zheng) posted "Behavioral, Physiological, and Transcriptional..." reporting that exposure to specific environmental stimuli altered spatiotemporal calcium-signaling patterns across xenobots, framed as a test of whether synthetic cell collectives can store information without a nervous system. Preprint, not peer-reviewed — [Levin announcement](https://x.com/drmichaellevin/status/2035373617282978110)

### Inferences
- The neurobot result is the clearest escalation of the research program since Anthrobots: it adds the one component every prior generation explicitly lacked (a nervous system), and it does so by self-organization rather than wiring, which is precisely the condition the bioethics commentary flagged as morally significant.
- The 2026 press "visual system may be forming" framing is downstream of a gene-expression signature only, with the authors themselves saying protein-level evidence is missing — a case where the press-release language outruns the data.

### Gaps
- No peer-reviewed paper on human neurobots (Anthrobots + neural cells) exists yet.
- No evidence found of any unaffiliated lab replicating or extending xenobot/Anthrobot construction; the "cdorgs"/Institute for Computationally Designed Organisms code repositories were not located in this search, so public code availability is unverified.
- The 2026 neurobot release reports no sample sizes or statistics; the underlying paper was not retrieved.
