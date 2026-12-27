# Bend-Cut

**Bend-Cut** is a mobile-first engineering assistant for sheet-metal bend calculations and the creation of accurate flat-pattern drawings.

Its primary purpose is to let the user perform useful engineering work on an iPhone or tablet, save the work locally, and continue it later on a desktop workstation. The central workflow is:

`Input parameters → Engineering calculations → Flat-pattern geometry → Drawing → DXF → AutoCAD / CAM`

Bend-Cut is not intended to become a general-purpose CAD replacement. Its focus is the calculation and preparation of sheet-metal flat patterns and their associated drawings.

## Product priorities

1. Calculate the parameters required to develop sheet-metal parts.
2. Generate accurate, consistent flat-pattern geometry from those calculations.
3. Create finished drawings of the flat pattern, including dimensions and bend information.
4. Export DXF files suitable for review and further preparation in AutoCAD/CAM.
5. Keep the workflow usable on mobile devices and available offline.

## Current capabilities

### Calculation core

- Single-bend bend allowance (BA).
- Outside setback (OSSB) and bend deduction (BD).
- Multi-bend flat-pattern length from tangent-to-tangent straight segments.
- Flat-pattern length from outside leg dimensions measured to theoretical sharp intersections.
- Effective K-factor calculation from measured test-bend data.
- Explicit calculation conventions, input validation, and documented limitations.

### Geometry core

- Framework-independent TypeScript geometry model for the tangent-to-tangent flat-pattern calculation.
- Deterministic collinear developed reference path built from straight tangent lengths and calculated bend allowances.
- Explicit bend-allowance intervals and semantic bend stations.
- Structural validation for coordinates, lengths, topology, continuity, and entity IDs.
- Separate rectangular blank boundary and layered drawing-data model with `CUT_OUTER`, `BEND_ZONE`, and `BEND_AXIS` layers.
- Bend zones map developed bend-allowance intervals across the declared blank width. Under the current explicit assumption, each `BEND_AXIS` line is placed at the midpoint of its bend zone and spans the blank width.
- Initial closed blank contour model for constant-width rectangular blanks with explicitly square ends; kept separate from the developed reference path.
- The calculator integration displays this reference geometry for the tangent-to-tangent mode; outside-dimension coordinate mapping remains deferred.
- General polygon contour model: one outer contour and zero or more inner contours, in millimetres.
- Cutting-only vector geometry with separate `CUT_OUTER` and `CUT_INNER` paths.
- Canonical `PartDrawing` composition with independently supplied `BEND_AXIS` features and explicit provenance.
- Runtime validators reject malformed object/array structures and return structured validation errors; builders remain strict.

The rectangular blank model provides a closed outer contour only for a declared width and square ends. The drawing-data model separates `CUT_OUTER`, `BEND_ZONE`, and the assumed `BEND_AXIS`. The axis position is a provisional convention (BA-zone midpoint), not a tooling-calibrated production coordinate. Reliefs, holes, dimensions, and non-square edge treatments are not yet generated; this is not a complete production drawing.

### Process profiles

- Create, edit, select, and delete local process profiles.
- Store material/grade, thickness, tooling references, forming method, inside radius, K-factor, parameter source, status, and optional calibration record.
- Load thickness, inside radius, and K-factor only after explicit profile selection.
- Apply a calibrated K-factor only after explicit user confirmation.
- Preserve manual calculator mode.

### Tooling catalog

- Separate local catalogs for punches and dies.
- Store stable workshop identifiers and optional descriptive geometry.
- Select catalog items in process profiles while retaining manual ID entry.
- Detect missing and wrong-kind references without rewriting stored IDs.
- Versioned JSON export/import with validation and duplicate-ID protection.

**Important:** tooling geometry is currently descriptive only. It does not affect calculation results.

### Mobile and offline operation

- React/Vite PWA designed for mobile screens.
- Browser-local persistence through IndexedDB.
- Service-worker precaching of production application assets.
- User-verified iPhone scenario: installed PWA launches in airplane mode, calculations work, existing profiles remain accessible, and new profiles can be created and saved offline.

The offline test confirms that scenario only. Cross-browser/device behavior and service-worker update behavior still require broader verification.

### Local backup

Process profiles and tooling records can be exported/imported as versioned JSON files. Data is not synchronized to the cloud. Browser-local data can be cleared or evicted, so exported files should be stored separately.

## Not implemented yet

The following are planned, not current capabilities:

- Complete manufacturing flat-pattern geometry integrated with all edge treatments, bend associations, holes, slots, and reliefs.
- Automatic generation of a complete flat-pattern drawing.
- A mobile 2D drawing editor for reviewing and adjusting geometry.
- Drawing dimensions, bend direction annotations, and complete production drawing metadata.
- DXF export.
- DXF geometry validation for cutting workflows.
- A finished/bent-part drawing generated from the same canonical part model.

Do not describe the current schematic as a production drawing. The developed reference path is generated from tangent-mode calculation results, but it is not a complete manufacturing drawing. The separate formed-profile schematic remains illustrative.

## Target drawing outputs

The intended outputs are generated from one canonical geometry model so that calculations, drawings, and cutting contours remain consistent:

| Output | Purpose |
|---|---|
| Finished Part drawing | Drawing/reference of the formed part |
| Bending Drawing | Flat pattern with bend lines, directions, dimensions, and notes |
| Cutting DXF | Validated cutting vectors only: outer/inner contours and holes; no bend lines, dimensions, text, or annotations |

DXF export is exclusively for metal cutting. It must contain only validated cutting vectors: outer contours, inner contours, and holes. Bend axes/zones, dimensions, text, annotations, and construction geometry are excluded. Final DXF version and cutting-layer semantics must be specified and tested before implementation is considered complete.

DXF contains drawing geometry; it is not machine-specific CNC G-code. CAM software remains responsible for toolpaths, kerf compensation, lead-ins, nesting, and machine-specific output.

## Engineering principles

- **Deterministic calculations are the numerical source of truth.** AI must not invent or silently change engineering values.
- Keep user inputs, calculated values, reference values, assumptions, and empirically calibrated values distinguishable.
- Never present a universal K-factor or inside bend radius as production truth.
- Material grade, thickness, tooling, die opening, forming method, machine, and process conditions affect actual bend behavior.
- Do not mix tangent-to-tangent dimensions with outside dimensions to theoretical sharp intersections.
- One canonical geometry model should drive all drawing views and exports.
- Keep geometry data independent from screen rendering and DXF serialization. SVG may be used for display, but SVG strings must not become the canonical geometry source.
- A cutting DXF must contain only validated cutting geometry unless the user explicitly selects another output purpose.
- Do not silently alter stored IDs, geometry, process settings, or user data.
- Prefer small, testable increments and explicit PR review.

## Calculation conventions

- Bend angle is the material rotation angle through the bend, not the final included angle.
- Bend allowance: `BA = angleRad × (insideRadius + K × thickness)`.
- Outside setback: `OSSB = (insideRadius + thickness) × tan(angleRad / 2)`.
- Symmetric bend deduction: `BD = 2 × OSSB - BA`.
- Tangent-segment flat length: sum of straight tangent-to-tangent segments plus bend allowances.
- Outside-dimension flat length: sum of outside leg dimensions minus bend deductions.
- For either linear-chain convention, the number of straight segments/legs must equal the number of bends plus one.

A mathematically valid result is not automatically a validated manufacturing result. The current linear-chain model does not include bend reliefs, trim allowances, springback compensation, collisions, bend sequencing constraints, or manufacturing tolerances.

## Technology

- React 18 + TypeScript
- Vite
- SVG for current schematic visualization
- Vitest
- IndexedDB for browser-local process-profile and tooling storage
- Web App Manifest and Service Worker APIs

## Development

```bash
npm install
npm run dev
npm test
npm run build
```

These are project scripts, not a claim that tests or build have passed on the current revision. Verify CI and execute the relevant checks before manufacturing use.

## Project documents

- [Plan](./Plan.md) — product roadmap and implementation priorities.
- [State](./State.md) — verified repository state and handoff for the next development session.
- [Calculation model](./docs/bend-calculation-model.md)
- [Flat-pattern model](./docs/flat-pattern-model.md)
- [Canonical geometry model V1](./docs/geometry-model.md) — collinear developed path and semantic bend stations
- [Outside-dimension model](./docs/outside-dimension-model.md)
- [K-factor calibration](./docs/k-factor-calibration.md)
- [Process profiles](./docs/process-profiles.md)
- [Local process-profile storage](./docs/process-profile-storage.md)
- [Contour model](./docs/contour-model.md)
- [Cutting geometry](./docs/cutting-geometry.md)
- [Part drawing model](./docs/part-drawing-model.md)
- [Bend-feature association specification](./docs/bend-feature-association.md) — proposed design contract, not implemented functionality

## Geometry Engine V2 — polygon contours and part drawing

The framework-independent polygon contour model represents one outer perimeter and zero or more inner openings using ordered 2D vertices in millimetres. Ring closure is implicit. Validation covers finite coordinates, zero-length edges, area, self-intersections, strict hole containment, hole overlap/touching, and unique IDs.

Cutting geometry contains only outer/inner cutting paths. The canonical `PartDrawing` composes these with independently supplied `BEND_AXIS` features carrying explicit provenance. Bend-axis coordinates are never inferred from perimeter edges or vertices.

Runtime validation hardening (PR #33) extends defensive checks across contour, cutting, and part-drawing validators. Malformed runtime structures return structured validation errors rather than uncaught exceptions. Builders remain strict. This is defensive data validation, not manufacturing-feasibility validation or DXF readiness.


## Bend-feature association design

A proposed domain model and validation contract is documented in [Bend-feature association](./docs/bend-feature-association.md). It recommends explicit bend-axis coordinates tied to a specific contour geometry revision, source/provenance tracking, and stale-state detection. This is a design proposal only; the current application does not yet implement this association model.
