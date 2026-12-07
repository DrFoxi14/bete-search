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
