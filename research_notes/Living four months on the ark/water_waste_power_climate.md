# Shipboard utilities for four months at sea: water, washing, waste, power, climate control, route

Evidence tags used on every finding:
- **[R]** = I opened the source and read the number in it (or pulled it from the data service named).
- **[S]** = taken from a search-engine extract of the source; the source itself was blocked (403) or not opened. Treat as probable, not verified.
- **[C]** = my calculation from cited inputs; method stated.

Design figures used throughout: 140 x 28 x 19.2 m, draught 5.5 m, 18,800 t, GM 9.33 m, 880,000 m3/h air (244 m3/s), 170 t animals, 240 crew, 122 days, 290 t fuel.

## 1. How much fresh water do the animals, the washing and the crew need?

### Takeaway
Plan on about 10-12 t/day for animal drinking in cool conditions and 20 t/day as the design figure, 45-60 t/day for a crew of 240 at normal ship standards, and salt water for bulk washing. That is roughly 70-100 t/day of fresh water, mostly for people. The 200 t buffer covers 2-3 days, against a 7-day livestock reserve rule.

### Cited Findings
**General equations**
- Total water turnover (drinking + water in food + metabolic water), all mammals including elephants: log10(L/day) = 0.924 x log10(kg) - 0.971; adjusted R2 0.97. Elephants sat about 17-18% above the line for other mammals. [R] Peer-reviewed, strong — [Pontzer et al. 2020, zoo African elephants](https://pmc.ncbi.nlm.nih.gov/articles/PMC7735349/)
- Drinking water: mammals 0.099 x kg^0.90 L/day; birds 0.059 x kg^0.67 L/day (Calder and Braun 1983). [R], as reproduced in a US national laboratory manual — [ORNL TM-13391](https://rais.ornl.gov/documents/tm13391.pdf)

**By species**

| Animal | Litres/day | Source |
|---|---|---|
| Beef cow, dry | 22-54, average 38 | [R] [Ontario factsheet](https://files.ontario.ca/omafra-water-requirements-livestock-23-023-en-2023-04-25.pdf) |
| Beef cow with calf | 43-67, average 55 | [R] same |
| Dairy cow in milk | 68-155, average 115 | [R] same |
| Feedlot cattle 364-636 kg | 27-55, average 41 | [R] same |
| Ewe or ram, 80 kg | 4.0-6.5; lactating 9.0-10.5 | [R] same |
| Horse 500 lb / 1,000 lb / 1,500 lb | 13-20 / 26-39 / 39-59 | [R] same |
| Growing pig, 23 kg / 100 kg | 4.5 / 9 | [R] same |
| Camel, feedlot, about 200-290 kg | mean 24.1 (17-30.4), i.e. 7.5-14.3% of body weight | [R] [Omani camel trial](https://isocard.info/images/journal_camelid/FILEeac25aed90390e3.pdf) |
| African elephant bull, 5,684 kg | 359 turnover; 325 cool, 427 at 23-24 C | [R] [Pontzer et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC7735349/) |
| African elephant cow, 3,508 kg | 241 turnover; 218 cool, 278 warm | [R] same |

- The elephant figures are turnover, not trough water. Drinking is lower because food water and metabolic water are included; the paper does not give the split. [R] — [Pontzer et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC7735349/)
- Measured at sea: 87 cattle shipments on 17 ships averaged 34.1 L/head/day. Ships with troughs used 20% more than ships with bowls. The older standard of 12% of body weight per day was not enough on 7 of 87 shipments. [S] Best real shipboard data found — [MLA LIVE.205](https://mla.com.au/contentassets/0bdfed3c33b5482c816b2e57e0cfc583/live.205_final_report.pdf)
- Poultry water use can rise 50% above normal once air passes 30 C. [R] — [Ontario factsheet](https://files.ontario.ca/omafra-water-requirements-livestock-23-023-en-2023-04-25.pdf)

**Rules**
- Australian Marine Order 43 daily allowance: cattle 36 L per m2 of pen; sheep, pigs and goats 6 L/head. Livestock must be watered at least every 24 hours. [R] Law, but the text read is the 2018 as-made version; later amendments were not checked — [Marine Order 43 (2018)](https://www.legislation.gov.au/F2018L00875/asmade/2018-06-25/text/original/pdf)
- Emergency reserve under the same Order: capacity for **7 days** of livestock drinking water for ships built or converted after 1 July 2018, or on voyages over 13 days; 3 days for older ships and voyages under 14 days. Desalination may count only if it runs from both main and secondary power and still works after a fire in the main machinery space. At least 2 dedicated livestock water pumps, one outside the main power space. [R] — [Marine Order 43](https://www.legislation.gov.au/F2018L00875/asmade/2018-06-25/text/original/pdf)
- ASEL 3.3, in effect from 30 November 2023, is the version the search showed as current; extended long-haul plans carry at least 7 days of reserve feed and water. [S] The department site refused access — [ASEL 3.3](https://www.agriculture.gov.au/sites/default/files/documents/ASEL-version-3.3.pdf)

**Crew**
- Cruise lines: Carnival reports 51 US gal (about 193 L) per person per day. [S] — [Carnival](https://www.carnivalcorp.com/impact/sustainability/every-drop-counts/). Wartsila gives 200 L average and up to 400 L on luxury ships. [S] — [Wartsila](https://wartsila.com/insights/article/water-matters-keep-clean-to-keep-customers). Trade press plans production at about 300 L per person. [S] — [Riviera](https://www.rivieramm.com/news-content-hub/operators-leverage-freshwater-generation-for-energy-efficiency-55699)
- US Navy design figure 50 US gal (189 L) per person per day; 2 gal minimum under severe restriction. [S] Weak: study cards quoting the Navy manual P-5010 — [flashcards](https://www.brainscape.com/flashcards/6506045/packs/9776443)

**Washing**
- AMSA recommends washing cattle decks at intervals of no more than 4 days. Washdown rates are not set by regulation. [S] — [AMSA deck washing guidance](https://www.amsa.gov.au/vessels-operators/cargoes-and-dangerous-goods/deck-washing-guidance-livestock-vessels-carrying)
- Trade practice: decks washed every 3-5 days on voyages over 10 days; a full wash can take 3 days on a large ship; sheep and goat pens are often washed only on the empty return leg. [R] Trade journalism — [Maritime Executive](https://www.maritime-executive.com/features/live-export-following-the-effluent-trail)

### Inferences
- [C] Applying the equations to the project's own species list, one pair each: mammals turn over about 9.8 t/day and drink about 7.9 t/day; birds drink about 0.35 t/day. With reptiles and spillage, **about 10-12 t/day in cool conditions**.
- [C] The old regulatory rule of 12% of body weight gives **20 t/day** for 170 t. Use this as the design figure; it also covers heat.
- [C] Crew of 240: 29 t/day at a frugal 120 L; 46 t/day at 190 L; 60 t/day at 250 L. **People use more fresh water than the animals.** Vacuum toilets and salt-water flushing are the easiest savings.
- [C] A 7-day animal reserve at 20 t/day is 140 t. Adding 7 days at a restricted 50 L per person (84 t) gives about 225 t. The 200 t buffer is close to minimum; 300-400 t is safer. For comparison a 135 m livestock carrier carries 2,646 m3 (section 2).

### Gaps
- No sourced volume of wash water per m2 per wash. It must be a stated assumption (for example 5-10 L/m2 per wash).
- No verified equations for reptile or amphibian drinking; the mammal equation would overestimate.

## 2. How big is the desalination plant?

### Takeaway
Easy to solve. Two or three 100-150 m3/day marine units take about 1.1-1.3 t and roughly 10-25 kW each when running. Livestock carriers of this length already fit 2 x 100 m3/day.

### Cited Findings
- Marine reverse-osmosis units, weight without membranes: 105 m3/day = 1,103 kg; 145 = 1,262 kg; 175 = 1,400 kg; 200 = 1,442 kg. Output may vary +/-20%. [R] Maker's sheet, 2023 — [Parker Sea Recovery North Sea](https://www.insatechmarine.com/media/wmwb50mk/gs-sea-recovery-north-sea-watermakers-parker.pdf)
- Energy for small seawater units: 2.2-3.5 kWh/m3 **with** energy recovery; 6.3-10.8 kWh/m3 **without** (4.8-22 m3/day models, 35,000 ppm, 25 C). [R] Maker's sheet — [Lenntech SWM](https://www.lenntech.com/Data-sheets/EN-LennRO-SWM-rev01.pdf)
- Larger seawater units: under 5 kWh/m3 with energy recovery at 25 C; container formats 10-40 ft. [R] Maker's indicative range — [Lenntech](https://www.lenntech.com/systems/reverse-osmosis/ro/rosmosis.htm)
- One containerised maker covers 40-240 m3/day in a 20 ft or 40 ft box. [S] — [Metito](https://www.metito.com/wp-content/uploads/2020/09/Containerized-Brackish-and-Seawater-Reverse-Osmosis-Systems.pdf)

**Real livestock ships, all from owner's or designer's sheets, [R]**

| Ship | Size | Fresh water stored | Fresh water made |
|---|---|---|---|
| [Girolando Express](https://vroon.nl/Files/VesselParticulars/GIROLANDO%20EXPRESS.pdf) | 134.8 x 19.6 m | 2,646 m3 | 2 x 100 m3/day |
| [Friesian Express](https://vroon.nl/uploads/vessels/Vessel-particulars/Livestock-Express/2165_Friesian-Express_Mar-2025.pdf) | 83.9 x 15.9 m | 321 m3 | 100 m3/day |
| [LSC03 design, 4,792 cattle](https://www.meb.com.ua/skot/LSC03-e.html) | 122.8 x 19.4 m | 331 m3 | 120 m3/day |

### Inferences
- [C] Average power: 100 m3/day needs 10 kW at 2.5 kWh/m3, 17 kW at 4, 25 kW at 6.
- [C] Recommended: 3 x 100 m3/day, any one of which nearly meets the 70-100 t/day demand, about 15-20 kW average, under 10 t with pre-treatment and spares.
- Waste heat from the generators could also run an evaporator, a second independent method.

### Gaps
- Skid dimensions and motor ratings for the Parker units are not on the sheet. Allow a 20 ft container footprint per 100 m3/day unit including pre-treatment, as an assumption.

## 3. What happens to manure, effluent, carcasses and ammonia?

### Takeaway
The project's 8 t/day is realistic. But MARPOL treats animal drainage as sewage: untreated, it may go overboard only beyond 12 nautical miles, at a moderate rate, with the ship making **at least 4 knots**. A drifting ark cannot legally drop untreated manure.

### Cited Findings
**Quantity**
- Total manure as excreted (dung + urine) per 1,000 lb (454 kg) animal per day: confined beef cow 92 lb (41.7 kg, 9.2% of body weight); dry dairy cow 51 lb (23 kg, 5.1%); milking cow 111 lb (50 kg, 11.1%); horse 54.4 lb (24.7 kg, 5.4%); feeder lamb 100 lb: 4.1 lb (1.9 kg, 4.1%). Water content 75-92%. Individual cases vary by 30% or more. [R] Standard planning table — [MWPS-18 table](https://dcr.am.virginia.gov/soil-and-water/document/manure-characteristics-mwps-18-1.pdf)
- A 1,000-head cattle ship was modelled at 500-700 kg BOD5, 30-45 kg nitrogen and 35-40 kg phosphorus per day. [S] — [MLA LIVE.221](https://www.mla.com.au/contentassets/d230950420bb45d7821e79097860c736/live.221_final_report.pdf)

**Discharge rules**
- MARPOL Annex IV defines sewage to include "drainage from spaces containing living animals" and any water mixed with it. [R] — [German flag administration, Annex IV interpretation](https://www.deutsche-flagge.de/de/redaktion/dokumente/interpretationen/marpol/marpol-anlage-iv/marpol-iv-ui-1-2.pdf)
- Untreated sewage from holding tanks: more than 12 nm from land, ship en route at not less than 4 knots, at a moderate rate. [R] — [IMO Resolution MEPC.157(55)](https://wwwcdn.imo.org/localresources/en/KnowledgeCentre/IndexofIMOResolutions/MEPCDocuments/MEPC.157(55).pdf)
- Maximum rate: DR (m3/h) = 0.00926 x speed (knots) x draught (m) x breadth (m). The resolution names livestock carriers as ships likely to need this calculation. [R] — same source
- Comminuted and disinfected sewage from an approved system may go beyond 3 nm. [S] — [MARPOL Annex IV text search result](https://www.aph.gov.au/~/media/wopapub/house/committee/jsct/march2003/treaties/AnnexIV_text_pdf.ashx)

**Carcasses**
- Permitted only en route, outside special areas and Arctic waters, as far from land as possible; recommended **more than 100 nm** from land and in the deepest water. If the ship is rarely that far out and heat makes keeping carcasses a health threat, more than 12 nm is recommended. [R] Current text located: 2017 Guidelines — [MEPC.295(71)](https://www.deutsche-flagge.de/de/redaktion/dokumente/interpretationen/marpol/marpol-anlage-v/mepc-295-71-2017-guidelines-for-the-implementation-of-marpol-annex-v.pdf)
- Carcasses should be opened at chest and belly, or ground, so they sink. Each needs a Garbage Record Book entry with date, position, species and number. Short storage of treated carcasses is allowed. Fish carried as cargo that die are treated the same way. [R] — same source
- Deaths beyond normal operation (ventilation failure, heat, storm, disease) are **not** "garbage" under Annex V and fall outside this permission. [R] — same source

**Ammonia and bedding**
- Industry limit 25 ppm. On two voyages from Australia to the Middle East, 4 of 20 sites averaged above it and 16 were below 18 ppm. Hot spots: closed decks, the bow, and near the engine block. [S] — [Environmental study of two voyages](https://pubs.rsc.org/en/content/articlehtml/2011/em/c1em10425j)
- A livestock-ship trial tested 20, 35 and 52 air changes per hour. More air lowered ammonia in the air; bedding lowered ammonium in the pad but had no marked effect on airborne ammonia. [S] — [Animal Production Science 2024](https://www.publish.csiro.au/an/Fulltext/an23410)

**Drainage and stability**
- Marine Order 43 requires pen drainage with a pump or eductor, strainers on drains, and complete separation from drinking water. [R] — [Marine Order 43](https://www.legislation.gov.au/F2018L00875/asmade/2018-06-25/text/original/pdf)
- Danny F II (2009): water entered during heavy weather, manure may have blocked the scuppers on deck six, and free-surface water cut stability on every roll until capsize. [R] Reporting the official investigation — [Maritime Executive](https://maritime-executive.com/features/remembering-the-danny-f-ii). 44 of the 83 people aboard were lost. [S] Exact source page not confirmed; appeared in extracts alongside — [Lloyd's List coverage](https://www.lloydslist.com/LL1141219/Livestock-carrier-casualties-drive-push-for-reform)

### Inferences
- [C] 170 t of animals at 4-6% of body weight gives 7-10 t/day of dung plus urine. The model's 8 t/day holds, **if it is understood to include urine**.
- [C] At 4 knots, 5.5 m draught, 28 m beam the limit is 5.7 m3/h, or 137 m3/day. Manure plus wash water fits easily.
- Two compliant options: (a) hold effluent in a tank of about 100-200 m3 and make a 4-knot run every few days; (b) an approved treatment plant. Option (a) also provides ship motion for the propulsion plant. This changes the "drop overboard" step in the current model.
- [C] Free surface: one undivided flooded deck strip 100 x 28 m reduces GM by about 10 m, more than the ark's whole 9.33 m, **whatever the depth of water** once it covers the deck. A 14 m wide strip costs 1.25 m. Wash one bay at a time, fit coamings, and give drains screens that cannot be blocked by bedding.

### Gaps
- No verified bedding consumption rate (kg/m2) for ships; ASEL tables were blocked.
- Whether Annex IV was amended in 2025-26 was not confirmed.

## 4. How badly is power underestimated?

### Takeaway
Badly, by roughly 3-5 times. The 290 t of fuel supports only about 470 kW averaged over 122 days. Comparable ships carry 3-4 MW of electrical plant. A realistic average is 1.0-1.6 MW on a cool route, needing about 600-1,000 t of fuel.

### Cited Findings
**Real ships**
- Greyman Express, livestock, 134.8 x 19.6 m, about 4,000 cattle on 4,600 m2 of pens: 3 x 1,100 kW auxiliary engines + 1,050 kW shaft generator + 465 kW second source; main engine 6,090 kW; ventilation 90 air changes/hour, "200 PAT". [R] Owner's sheet; **best single comparison ship** — [Vroon/Beef Central](https://www.beefcentral.com/wp-content/uploads/2016/03/GREYMAN-EXPRESS-Cosco-Guangdong-China20160315015128.pdf)
- Friesian Express, livestock, 83.9 m, 2,435 m2 of pens: 480 kW auxiliary + 220 kW second source. [R] The sheet does not say whether 480 kW is per engine or total — [Vroon](https://vroon.nl/uploads/vessels/Vessel-particulars/Livestock-Express/2165_Friesian-Express_Mar-2025.pdf)
- 120 m, 2,600 m3-pen livestock carrier, student design: 4,200 kW electrical. [R] Illustrative only — [Webb Institute](https://www.webb.edu/wp-content/uploads/2021/05/Handouts-Livestock-Carrier-02.pdf)
- Expedition cruise ship, 139.4 x 20.5 m, 300 passengers: about 4 x 2,760 kW installed, including propulsion at 18 knots. [R] — [Knud E. Hansen](https://www.knudehansen.com/wp-content/uploads/2017/10/300-Pax-Expedition-Cruise-Vessel-1588.05.pdf)
- All-electric cruise ship study, 160 x 26.5 m: hotel and auxiliary load **3,000 kW**, from the load balances of similar ships. [R] Academic design study — [University of Trieste](https://arts.units.it/retrieve/2b3179b2-4cd4-467d-978b-197c1b7c6775/Impact_of_Fuel_Switch_to_Methanol_on_the_Design_of_an_all_Electric_Cruise_Ship-Post_print.pdf)

**Fuel use**
- 196.6 g/kWh at 71.5% load, marine gas oil, including 5% tolerance. [R] — [same study](https://arts.units.it/retrieve/2b3179b2-4cd4-467d-978b-197c1b7c6775/Impact_of_Fuel_Switch_to_Methanol_on_the_Design_of_an_all_Electric_Cruise_Ship-Post_print.pdf)
- Wartsila 20 generator set: 190.3 g/kWh at ISO conditions. [R] Maker's best case — [Wartsila](https://www.wartsila.com/marine/products/engines-and-generating-sets/generating-sets/wartsila-gensets)

**Ventilation law and fan power**
- Complete air change every 2 minutes where headroom is 1.8 m or less, every 3 minutes at 2.3 m or more; at least 0.5 m/s across the pen; **minimal recirculation of exhaust air**; ventilators open in all weathers. Fans must run from two power sources; secondary source must carry livestock services for at least 3 days; spares for each fan type; alarm on the bridge. [R] — [Marine Order 43](https://www.legislation.gov.au/F2018L00875/asmade/2018-06-25/text/original/pdf)
- Fan power = flow x pressure rise / efficiency. [S] Textbook — [Engineering ToolBox](https://www.google.no/amp/s/www.engineeringtoolbox.com/amp/fans-efficiency-power-consumption-d_197.html)

**Lighting, aquaria, cold stores**
- Minimum light for livestock spaces 20 lux; working light 110 lux; emergency 8 lux. [R] — [Marine Order 43](https://www.legislation.gov.au/F2018L00875/asmade/2018-06-25/text/original/pdf)
- Public aquariums, 25 sites: average 203 kBtu/sq ft/yr, 156 of it electricity (about 490 kWh/m2 floor per year). [S] — [Aquarium benchmarking, Maryland](https://mde.maryland.gov/programs/regulations/air/Documents/BEPS/D%20-%202023%20ACP%20Emissions%20Benchmarking%20FINAL%20(12-5-2023).pdf). At one aquarium pumps took about 67% of energy use and the main chiller about 29% of life-support energy. [S] — [Aquarium of the Bay study](https://bren.ucsb.edu/media/773)
- Recirculating fish farms: freshwater average 7.5 kWh per kg of fish produced. [S] A production measure, not directly transferable to holding fish — [review summary](https://aquahoy.com/?p=53498)
- Cold stores: a 2,830 m3 store used 124 kWh/m3/yr; frozen stores range 46-212. [S] — [LSBU review](https://openresearch.lsbu.ac.uk/download/88723f0bd36192e43f9d38a89ccbcb974cd0d271195eada9a8e36a38eaaea8b7/2684045/ENB_4676%20%2Bcomments.pdf)

### Inferences
- [C] **Fuel per kW for 122 days: 0.615 t** at 210 g/kWh (ISO figure plus real-world margin).

| Average load | Fuel for 122 days |
|---|---|
| 360 kW (current model) | 221 t |
| 472 kW | 290 t (what is carried) |
| 1,000 kW | 615 t |
| 1,500 kW | 922 t |
| 2,000 kW | 1,230 t |
| 3,000 kW | 1,845 t |

- [C] The fan figure is not the problem. 240 kW for 244 m3/s is 0.98 kW per m3/s, or 590 Pa at 60% efficiency. That is reasonable for short ducts. Filters or long ducts at 1,000 Pa need 407 kW; at 1,500 Pa, 611 kW.
- [C] "200 PAT" x 4,600 m2 of pens = 920,000 m3/h on Greyman Express, almost the same as the ark's 880,000 m3/h. (PAT is pen air turnover in m3 per hour per m2 of pen.) That ship installs over 4 MW. The airflow is well scaled; the electrical plant is not.
- **Suggested budget, cool route, average kW. My engineering estimate, not sourced line by line:**

| Item | kW | Basis |
|---|---|---|
| Ventilation | 240-400 | [C] above |
| Aquarium pumps and treatment, 1,720 t | 60-150 | [C] 1 turnover/hour at 8 m head and 60% = 62 kW; 2/hour = 125 kW |
| Aquarium heating and chilling | 50-150 | assumption; depends on species split |
| Animal lighting, UVB, basking heat | 100-250 | assumption: 27,000 m2 of deck at 4-9 W/m2, daytime weighted |
| Crew of 240: galley, laundry, cabins, air conditioning | 200-300 | assumption, about 1 kW per person |
| Desalination and water pumps | 20-40 | section 2 |
| Cold stores and freezers | 10-30 | [C] small volume; benchmarks above |
| Effluent, ballast, bilge, steering, navigation, workshops | 80-150 | assumption |
| Local cooling for cold-climate species | 50-150 | assumption |
| **Subtotal** | **810-1,620** | |
| Steerage at 4 knots or holding head to sea | 130-650 | section 6 |

- **Recommended planning point: 1.3 MW average including propulsion, about 800 t of fuel, plus 20% reserve = about 960 t.** Installed plant: 4 x 1,000-1,200 kW generators in two separated rooms plus a third small emergency set.
- 670 t of extra fuel is not a weight problem: the ship carries 6,700 t of ballast. As fuel burns, seawater must replace it, using separate or segregated tanks.
- Generator heat can warm tropical houses and aquaria free of charge.

### Gaps
- No verified kW per m3 for public-aquarium life support, or W/m2 for UVB lighting. Both lines need a bottom-up lamp and pump list.
- No published livestock-ship hourly load curve was found. Installed power is not average load.

## 5. Can the air be cooled, and what are the alternatives?

### Takeaway
Cooling all 880,000 m3/h in the 32 C, 85% case takes 6-12 MW of cooling and 1.4-3 MW of electricity, which is unrealistic as a permanent load. Choosing a cooler sea removes the need. Keep mechanical cooling for a refuge zone and cold-climate animals.

### Cited Findings
- Seawater-cooled marine chillers: full-load COP 4.4-4.7, part-load (IPLV) 6.0-6.3. [R] — [Carrier 90MPS](https://www.carrier.com/marine-offshore/en/worldwide/products/chillers/water-cooled-chillers/90mps/)
- Larger marine screw chillers: 0.69-0.75 kW per ton at full load (COP about 4.7-5.1), rated with 29.4 C water entering the condenser and 6.7 C chilled water. [R] — [Carrier 30HX](https://www.carrier.com/marine-offshore/en/worldwide/products/chillers/water-cooled-chillers/30hx/)
- Passenger-ship air conditioning can take up to about 30% of total ship energy. [S] Vendor claim — [ABB](https://library.e.abb.com/public/987b29acbea14d92aca1aeef525d3f7b/Detailed%20Description%20_%20Chiller%20Optimization%20-%20HVAC.pdf)
- Navy ships typically recirculate 50-80% of conditioned air and mix it with fresh air. [S] — [Student enthalpy-wheel study](https://vsgc.odu.edu/wp-content/uploads/sites/3/2018/11/2009Environmental_thirdplace.pdf)
- A heat exchanger combined with a biofilter on a broiler house removed up to 79% of ammonia and recovered up to 8.3 kW. [S] Pilot scale, maximum value — [ScienceDaily/NCSU](https://www.sciencedaily.com/releases/2012/01/120104115057.htm)

### Inferences
- **Method [C]:** cooling (kW) = dry-air mass flow (kg/s) x drop in enthalpy (kJ/kg); electricity = cooling / COP. Enthalpy = 1.006T + W(2501 + 1.86T), W in kg/kg. System COP taken as 4.0 to include pumps. All supply air leaves the coil at 95% humidity. Extra fan power for coils is not included.

| Outside air | Wet bulb | Supply air | Cooling | Electricity | Water condensed |
|---|---|---|---|---|---|
| 32 C, 85% | 29.8 C | 26 C | 5.6 MW | 1.4 MW | 5.5 t/h |
| 32 C, 85% | 29.8 C | 24 C | 7.8 MW | 1.9 MW | 7.8 t/h |
| 32 C, 85% | 29.8 C | 20 C | 11.6 MW | 2.9 MW | 11.6 t/h |
| 28.4 C, 84% (west Pacific mean) | 26.2 C | 24 C | 3.2 MW | 0.8 MW | 2.7 t/h |
| 24.1 C, 83% (SE Pacific, warm season) | 21.9 C | 22 C | 0.6 MW | 0.15 MW | 0 |

- Lowering humidity is most of the work: at 32 C and 85%, the air holds 25.8 g of water per kg.
- [C] An exhaust-to-intake enthalpy exchanger at 60% effectiveness would cut these figures by about 60% (for example 1.9 to 0.8 MW), if exhaust air is kept near supply condition. Manure dust, ammonia and salt fouling are serious risks, and no marine livestock example was found.
- Recirculation with filtration conflicts with Marine Order 43's "minimal recirculation" for livestock and with disease separation between species. It suits sealed small-animal rooms with their own filters, not the large-animal decks.
- **Practical design:** cool 10-15% of the airflow (a refuge deck, polar and mountain species, amphibian rooms, hospital). [C] 12% of 7.8 MW is about 0.9 MW cooling and 0.23 MW electricity in the worst case.
- Condensate from cooling is clean fresh water: several tonnes per hour in the worst case.
- Direct seawater cooling cannot help much where the sea is already as warm as the target air.

### Gaps
- No published example of a livestock carrier with full air cooling was found.

## 6. Propulsion: how much power to keep the bow to the waves?

### Takeaway
Calm-water steaming at 4 knots is cheap, about 130 kW. Holding the bow into a storm is not: IMO's test for ships under 200 m is 2 knots ahead in 4.5 m waves and 19 m/s wind, which I estimate at 1.0-1.5 MW delivered. Install about 2 x 1.5-2 MW. Do not rely on a sea anchor.

### Cited Findings
- IMO minimum-power guidelines: adverse conditions for ships **under 200 m: significant wave height 4.5 m, peak period 7-15 s, mean wind 19 m/s**. The ship must make 2.0 knots through the water with wind and waves from ahead to 30 degrees off the bow. [R] 2021 text — [MEPC.1/Circ.850/Rev.3](https://wwwcdn.imo.org/localresources/en/OurWork/Environment/Documents/Air%20pollution/MEPC.1-Circ.850-Rev.3.pdf)
- They apply to bulk carriers, tankers and combination carriers of 20,000 DWT and over, so not legally to the ark. Minimum installed power line for smaller bulk carriers: 0.0763 x DWT + 3,374 kW. [R] — same source
- Livestock ship of similar length: 6,090 kW main engine for 16.75 knots, 750 kW bow thruster. [R] — [Girolando Express](https://vroon.nl/Files/VesselParticulars/GIROLANDO%20EXPRESS.pdf)
- Patents describe parachute sea anchors for disabled large ships, to turn the bow to the weather and slow drift until a tug comes. No tested design for a ship of this size was found. One patent warns that a very large sea anchor can break the line, the attachment point or itself. [S] — [US patent 10,189,546](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/10189546), [EP 3472035](https://patentimages.storage.googleapis.com/ca/ae/02/fd62129d80eaf2/EP3472035B1.pdf)

### Inferences
- [C] Calm-water engine power, block coefficient 0.85, ITTC friction line with form factor 1.35, 55% overall efficiency: 2 kn 17 kW; 3 kn 55 kW; **4 kn 130 kW**; 5 kn 245 kW; 6 kn 415 kW; 8 kn about 1.3 MW; 10 kn about 3.3 MW. Expect +/-40%; a blunt hull is likely to be worse at 8-10 knots.
- [C] Holding 2 knots head to sea, two 3.5 m propellers, wind area 560 m2, mean wave-drift coefficient 0.15-0.30:

| Wind / wave height | Force | Engine power |
|---|---|---|
| 7 m/s, 2.2 m (trade-wind average) | 50-65 kN | 180-235 kW |
| 12 m/s, 3.5 m | 100-135 kN | 440-640 kW |
| 19 m/s, 4.5 m (IMO case) | 195-250 kN | 1,050-1,475 kW |
| 22.6 m/s, 6 m | 285-380 kN | 1,800-2,700 kW |

- The IMO bulk-carrier line would ask for about 4.0-4.3 MW installed at 8,000-12,000 DWT. A diesel-electric ship can share this with the hotel plant: **total installed about 5 MW**, two propellers or thrusters in separate spaces, plus a bow thruster of about 750 kW.
- [C] Four knots for 122 days covers 11,700 nm; 2 knots covers 5,900 nm. A slow triangle or racetrack inside one calm region is enough.
- [C] Propulsion fuel: 200 kW average = 123 t; 400 kW = 246 t.
- **Resonance warning:** the project's own roll period is 7.9 s. Trade-wind seas commonly have periods near that. Drifting beam-on in modest 2 m seas would roll the ship more than its size suggests, so heading control matters for animal welfare, not only in storms.

### Gaps
- No model-test or seakeeping data for this hull. The wave-drift coefficient is an assumption.

## 7. Which waters are cool enough and calm enough for four months?

### Takeaway
The best areas found are the South Atlantic trade-wind belt near 15 S, 10 W and the south-east Pacific near 15 S, 110 W. Over 2011-2020 daily wet bulb never passed 24.4 C at either point. In the South Atlantic from December to March, waves never passed 3.1 m. The equatorial west Pacific and Indian Ocean are calmer but too hot.

### Cited Findings
All rows [R] for the raw data and [C] for the statistics: ten years, 2011-2020. Wet bulb is the daily mean at 2 m from MERRA-2 via [NASA POWER](https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M,T2MWET,RH2M,WS10M&community=RE&longitude=-10&latitude=-15&start=20110101&end=20201231&format=JSON). Waves are hourly ERA5-Ocean significant height via [Open-Meteo Marine](https://marine-api.open-meteo.com/v1/marine?latitude=-15&longitude=-10&start_date=2011-01-01&end_date=2020-12-31&hourly=wave_height&models=era5_ocean).

**Whole year**

| Point | Wet bulb mean / 95% / max, C | Days over 25 C | Wave mean / 99% / max, m | Over 4 m | Over 6 m |
|---|---|---|---|---|---|
| S Atlantic 15 S, 10 W | 20.5 / 23.3 / 24.3 | 0% | 2.05 / 3.5 / 4.7 | 0.15% | 0% |
| S Atlantic 10 S, 15 W | 22.7 / 24.9 / 26.1 | 4% | 2.04 / 3.2 / 4.3 | 0.02% | 0% |
| S Atlantic 20 S, 10 W | 19.8 / 22.6 / 24.4 | 0% | 2.09 / 3.7 / 4.9 | 0.44% | 0% |
| S Atlantic 27 S, 10 W | 18.7 / 22.5 / 25.0 | 0% | 2.16 / 4.2 / 6.5 | 1.5% | 0.04% |
| SE Pacific 15 S, 110 W | 21.4 / 23.2 / 24.4 | 0% | 2.41 / 3.7 / 4.6 | 0.21% | 0% |
| SE Pacific 20 S, 105 W | 20.1 / 22.5 / 23.7 | 0% | 2.38 / 3.9 / 4.9 | 0.62% | 0% |
| S Pacific high 27 S, 100 W | 18.3 / 21.5 / 23.3 | 0% | 2.44 / 4.5 / 8.1 | 2.9% | 0.06% |
| Equator, 100 W | 22.5 / 25.4 / 27.1 | 11% | 1.90 / 2.8 / 3.6 | 0% | 0% |
| Equator, 140 W | 24.2 / 26.2 / 27.4 | 26% | 1.92 / 2.7 / 3.6 | 0% | 0% |
| Equatorial Atlantic, 20 W | 24.3 / 26.1 / 27.1 | 33% | 1.77 / 2.6 / 3.3 | 0% | 0% |
| W Pacific warm pool, 155 E | 26.4 / 27.2 / 28.1 | 100% | 1.43 / 2.4 / 3.0 | 0% | 0% |
| Equatorial Indian, 80 E | 26.1 / 27.1 / 27.9 | 97% | 1.87 / 3.1 / 4.4 | 0.01% | 0% |
| S Indian 15 S, 80 E | 24.3 / 26.5 / 27.8 | 35% | 2.67 / 4.5 / 6.4 | 3.7% | 0.01% |
| NE Pacific 20 N, 135 W | 20.7 / 23.6 / 26.3 | 1% | 2.23 / 3.9 / 5.9 | 0.7% | 0% |
| N Atlantic 22 N, 35 W | 21.6 / 24.4 / 25.7 | 1% | 2.08 / 3.8 / 6.1 | 0.64% | 0.01% |
| Sargasso 28 N, 55 W | 22.2 / 25.7 / 27.2 | 15% | 1.92 / 4.5 / 8.6 | 2.1% | 0.14% |
| Azores high 32 N, 35 W | 19.5 / 23.7 / 25.4 | 0% | 2.19 / 5.2 / 9.9 | 4.3% | 0.33% |
| SE Mediterranean 34 N, 28 E | 18.2 / 24.7 / 26.4 | 3% | 1.20 / 3.9 / 6.5 | 0.9% | 0.01% |
| Red Sea 20 N, 38.5 E | 26.2 / 29.6 / 30.6 | 65% | 0.88 / 2.3 / 3.5 | 0% | 0% |
| Arabian Sea 15 N, 65 E | 24.8 / 27.4 / 28.9 | 55% | 1.71 / 4.7 / 5.9 | 4.3% | 0% |

**Whole 122-day voyages, nine start years each**

| Area and start | Mean waves | Highest wave height in a voyage, median / worst | Worst daily wet bulb |
|---|---|---|---|
| **S Atlantic 15 S, 10 W, 1 December** | 1.79 m | 2.8 / 3.1 m | 24.3 C |
| S Atlantic 15 S, 10 W, 1 August | 2.19 m | 3.9 / 4.7 m | 20.9 C |
| SE Pacific 15 S, 110 W, 1 November | 2.12 m | 3.2 / 3.6 m | 23.9 C |
| Equator, 100 W, 1 August | 1.88 m | 3.0 / 3.1 m | 24.8 C |

- Published support: tropical forests and oceans generally see wet bulb no higher than 31-32 C at the extreme. [S] — [Wet-bulb study](https://pmc.ncbi.nlm.nih.gov/articles/PMC7209987). Cyclone areas of the tropical North Pacific see 4-6 m waves. [S] — [Tropical cyclone wave climatology](https://www.nature.com/articles/s41598-024-54691-9.pdf)
- The Australian industry has its own 2011-2020 ERA5 wet-bulb data for shipping routes. [S] Not opened — [MLA W.LIV.2025](https://www.mla.com.au/contentassets/f33df519b9974e029477387c09ca41c2/w.liv.2025-final-report-updating-shipping-route-data-for-the-heat-stress-assessment.pdf)

### Inferences
- **Yes, drifting in the warm tropics would be calm but hot.** The west Pacific warm pool has the smallest open-ocean waves in this set (mean 1.4 m, never above 3.0 m) but wet bulb is above 25 C every day.
- The equator east of about 110 W is an exception: the cold upwelling keeps it below 25 C from August to November with almost no waves over 3 m.
- The centres of the subtropical highs are cool but not calm. Swell from mid-latitude storms pushes waves over 4 m for 1.5-4.3% of the time. **The equatorward trade-wind side, 10-20 degrees latitude, is better.**
- **Recommended base case: South Atlantic, 12-18 S, 5-15 W, December to March.** Mean waves 1.8 m, worst 3.1 m, wet bulb mean 21.7 C and worst 24.3 C. Air inside the animal decks will be a few degrees warmer. In the model's normal case it reaches 23.8 C wet bulb, so expect roughly 24-26 C on the worst days. That is below the 30 C reached in the 32 C, 85% case.
- The 32 C, 85% humid case resembles the Red Sea or Gulf in summer, not a chosen open-ocean station. Keep it as an emergency test.
- The site is more than 100 nm from land if kept clear of St Helena and Ascension, so carcass and effluent rules can be met.
- The storm design case should stay. Ten years at one point does not prove a 6 m sea cannot occur, and the ship must also reach and leave the station.

### Gaps
- Daily means hide afternoon peaks. Gridded models can miss small squalls and underestimate cyclone waves.
- Swell period and direction were not extracted; they matter given the 7.9 s roll period.
- Drift speed and currents were not evaluated.

## 8. Is a timber ship of this size practical?

### Takeaway
No timber ship near this size has been built. The largest modern wooden warships are about 68 m and 1,300 t, one-fourteenth of the ark's displacement. Laminated timber keeps most of its strength when soaked, but it needs a full sheath against shipworm and heavy, redundant pumps.

### Cited Findings
- Avenger-class minehunters: 224 ft (68.3 m) long, 1,250 t full load, laminated from Douglas fir, white oak and Alaskan cedar, sheathed in glass-reinforced plastic; three 376 kW generators for 81 crew. [R] — [Maritime Reporter 1986](https://magazines.marinelink.com/Magazines/MaritimeReporter/198611/content/peterson-builders-minecountermeasure-201708). The Navy gives 1,312 tons full load. [S] — [US Navy](https://www.surfpac.navy.mil/Ships/By-Class/Mine-Countermeasures-Ships-MCM)
- Wyoming (1909): hull about 329-330 ft (100 m); 90 diagonal iron cross-braces each side; planking still opened in heavy seas and she relied on steam pumps; lost with all hands in 1924. [S] Secondary sources — [University of Houston](https://uh.edu/engines/epi2492.htm), [Wikipedia](https://en.wikipedia.org/wiki/Wyoming_(schooner))
- Bounty (2012): this wooden ship normally needed her bilges pumped about once every 4-hour watch. In the storm the electric pumps ran constantly and lost suction, debris blocked them, generator stops cut the pumps, backups failed or were untested, and near the end water rose 2 ft per hour. [R] Official report — [NTSB MAB-14/03](https://www.ntsb.gov/investigations/AccidentReports/Reports/MAB1403.pdf)
- Glued laminated beams soaked for 4 months lost 15% (Douglas fir) and 19% (southern pine) of load capacity, and 12% and 9% of stiffness. Section size swelled, partly offsetting the loss. [R] **Same length of time as this voyage** — [US Forest Products Laboratory FPL-307](https://research.fs.usda.gov/download/treesearch/24760.pdf)
- Shipworm in Rotterdam harbour: 1.5-1.8 mm/day growth in 2006; longest 36.8 cm after 4-5 months; 12.4% of fir test wood destroyed in 3-4 months; much less in oak. [R] Thesis chapter; water no warmer than 25 C — [Rotterdam shipworm study](https://www.vliz.be/imisdocs/publications/ocrd/258339.pdf)
- Shipworm grows and breeds best at 15-25 C; activity stops below 5 C ([S] for the 5 C limit). [R] — [same study](https://www.vliz.be/imisdocs/publications/ocrd/258339.pdf)

### Inferences
- The recommended route water is close to the shipworm's best temperature. An unsheathed softwood hull could lose more than a tenth of its outer wood in one voyage. Use a continuous glass-fibre and epoxy sheath, as on the Avengers.
- Use wet-service strength (at least 20% below dry) for the outer hull; recheck the bending stress in the hull model against that.
- Bilge pumps: no sourced rate for a hull this size. As a design assumption, fit at least three separated pump stations with strainers that can be cleared while running, on two power sources, one self-powered; manure and bedding must never reach the bilge.

### Gaps
- The often-repeated Wyoming pumping rate in gallons per hour and the hogging figure of several feet could not be traced to any source. Do not quote them.
- No long-term data were found on thick laminated ship hulls under repeated wave bending at this scale.

## 9. Changes to make in the design model

### Takeaway
Pick the South Atlantic trade-wind station, raise average power to about 1.3 MW and fuel to about 960 t, add about 5 MW of diesel-electric plant with real propulsion, and hold effluent for discharge at 4 knots.

### Cited Findings
- The supporting sources are given in sections 1-8. The two rule-based constraints are the 7-day water reserve — [Marine Order 43](https://www.legislation.gov.au/F2018L00875/asmade/2018-06-25/text/original/pdf) — and the 4-knot discharge rule — [MEPC.157(55)](https://wwwcdn.imo.org/localresources/en/KnowledgeCentre/IndexofIMOResolutions/MEPCDocuments/MEPC.157(55).pdf)

### Inferences

| Item | Now | Proposed | Confidence |
|---|---|---|---|
| Average electrical load | 360 kW | 1.0-1.2 MW, plus about 0.2 MW propulsion | Medium: based on comparison ships and a part-assumed budget |
| Fuel | 290 t | 800 t + 20% reserve = 960 t | Medium |
| Installed plant | not sized | about 5 MW in two separated rooms, plus emergency set | Medium |
| Propulsion | none | 2 x 1.5-2 MW electric, plus bow thruster | Medium |
| Fresh water made | implied | 3 x 100 m3/day | High |
| Fresh water stored | 200 t | 300-400 t | High (rule-based) |
| Manure | 8 t/day, dropped | 8 t/day (dung + urine), held then discharged at 4 knots or more, or treated | High |
| Cooling | none | 0.9 MW refuge and cold-species cooling (0.23 MW electric) | Medium |
| Route | none | S Atlantic 12-18 S, 5-15 W, Dec-Mar | High for climate; ten-year data |
| Hull | bare laminate | sheathed, wet-strength design | High |

### Gaps
- The model should be rerun with 24.3 C wet bulb outside as the route worst case, and with the added fuel, water and machinery weights.
