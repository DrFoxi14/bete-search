# IDSR — Identical Digital Score Reconstruction

This project is **IDSR**, a deterministic score reconstruction system — NOT classical/probabilistic OMR.
Never silently guess or hallucinate musical content. If physical ink is missing or structurally contradictory, expose the exact contradiction instead of inventing a plausible output.

## 1. Core Axiom: Topology Over Metrics
Musical identity lives in topological relationships (connectivity, incidence, containment, relative ordering, branching, adjacency), never in typographic cosmetics.

## 2. The Pen Test (Mandatory Invariant Filter)
Every detector, rule, filter, or classifier MUST pass the Pen Test:
> "If a human drew this symbol hastily with a pen, could this property be violated without destroying the symbol's musical identity?"
If YES, the property is a typographic/metric accident and is FORBIDDEN as an identity criterion.

## 3. Hard Prohibitions (Zero OMR Crutches)
- NO verticality, horizontality, perpendicularity, or parallelism assumptions.
- NO fixed aspect ratios, rigid proportional ratios, or hard-coded pixel-width / stroke-thickness thresholds.
- NO heuristic fallback patches or magic numbers tuned to force specific test images to pass.
- NO absolute OR relative stroke-thickness assumptions (Single-Pen Corollary): assume every stroke (staff lines, stems, beams, barlines, slurs) can be drawn with the exact same pen width. Never identify a beam by being thicker than a stem or a staff line — a beam is defined strictly by its topological connectivity between stem ends.

### §3 Explicit exception: Layer 3 stem candidates (approved 2026-12-10, D-SF-1 / D-SF-2, pilot P-SF1)
Only for stem candidates in Layer 3 (`noteCore`, `port/cpp17/src/relations/notes.cpp`), and only in the frame θ of the detected staff (its direction `d0` and normal `n0`, any rotation; never an absolute vertical):
- **(T) transversal:** the stroke's end-to-end chord is closer to the staff normal than to the staff direction, |Δ·n0| > |Δ·d0| (≤ 45° from the normal).
- **(P) changes step:** its two ends lie on different steps of its staff, |Δpos| ≥ ½ (staff positions in S: 1 = one space = two steps, so ½ = one step). Dimensionless, no pixels and no typical stem length: a stem may be drawn as short or as long as the writer likes once it leaves its step. This one-step threshold is a different quantity from the two-step bound (|Δpos| < 1) of the ledger-line arm rule in `build()`.
Neither condition may be used as an identity criterion for any other symbol.

## 4. Strict Layer Isolation
- **Ink / Primitive Layer (`lines.js`, `inspect.js`):** Extracts raw ink/geometric primitives only. Zero musical interpretation.
- **Topological Relations Layer (`relations.js`):** Builds structural connectivity and graph relations using Pen-Test-valid invariants only. Zero rhythmic/pitch guessing.
- **Mathematical / Musical Layer (`brain.js`, `dialog.js`):** Solves deterministic constraints on top of the graph and explicitly flags unresolvable measures.
- Never leak musical assumptions downward or pixel/metric thresholds upward.

## 5. Mandatory Pre-Code Check
Before writing or editing ANY detection, relation, or classification logic, you MUST stop and state:
1. The exact topological invariant being used.
2. Why it passes the Pen Test.
3. Which layer owns the logic (confirming zero layer leakage).

## 6. Code Conventions
- Use **tab indentation** in all source files.
- Keep logic deterministic, minimal, and transparent.

## 7. Sprint mandate (branch `idsr/muscima-sprint` only, user decision 2026-12-11)
On this branch the user unbound the architecture for MUSCIMA++. This section overrides §3 and §4 where they conflict, and only here.
- **Still forbidden:** fixed absolute pixel / centimetre thresholds; rigid stem length or height windows (a stem can be drawn as short or as long as the writer likes); any assumption of page horizontal / vertical (everything relative to the frame θ, S of the page / staff, rotation invariant); neural networks / ML black boxes (100% deterministic, inspectable C++17, tab indentation); Layer 4 lies (`test/corpus-l4.js --mutate` and V1 with the D-L6 meter stay at 0 lies; `test/pentest.js` keeps `m.onest` 86/86).
- **Allowed:** the real image (ink pixels, contours, connected components) in Layers 1–3, not only the 1-px skeleton; quantities auto-calibrated per page / per staff (median pen and staff-line thickness of the current page, local ink density, curvature, component aspect ratio, projections on θ and on the normal θ + 90°, ink profiles along lines and at stem ends); dedicated modules for staves and symbols (clefs, key signatures, accidentals, rests, time-signature digits, text / dynamics) that combine relative geometry, topology and position / order context on the staff.
- **Rebaselines:** `corpus-l4` and `pentest` may be rebaselined on this branch only when a block brings real gains with no lie and no honesty regression; every difference is documented.
- **Data:** only V1 MUSCIMA++ (15 pages), `corpus-l4`, `pentest`, `brain-cpp`, `idsr-format`, `app-e2e`, `relations-cpp` and the stress pages. V2 and Holdout are never read, run or inspected.
- The §5 pre-code statement stays mandatory; it now names the auto-calibrated quantity used, if any.
