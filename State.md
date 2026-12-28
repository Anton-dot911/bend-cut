# Bend-Cut — Project State / Handoff

**Last updated:** 2026-12-28  
**Repository:** `Anton-dot911/bend-cut`  
**Default branch:** `main`  
**Production URL:** https://bend-cut.vercel.app/

## 1. Product purpose and current priority

Bend-Cut is a mobile-first sheet-metal engineering assistant. The immediate goal is to create technical drawings, flat patterns, and cutting DXF files. The workflow should support work on iPhone/tablet with local saving and later continuation on a desktop.

**Current priority:** drawing and cutting workflow, not a full technological bend-operation model.

Target workflow:

`Part geometry → Flat pattern → Technical drawing → Cutting DXF → AutoCAD / CAM`

Manufacturing correctness and predictable geometry take priority over broad feature coverage.

## 2. Verified repository state before this documentation update

- PRs #1–#34 were merged into `main`.
- PR #34 documentation handoff update merged as commit `ed758e597af0a24c42903ea92a796d8a137ae69e`; Vercel combined status was recorded as `success`.
- PR #33 merge commit: `2c2049d120e94334c4f72e7fb3af8d99ff4444b0`; Vercel combined status was recorded as `success`.
- The repository was checked before this documentation update; there were no open pull requests at that time.

This section records the state before the current documentation-only PR. Update it after that PR is merged and the next verified checks are available.

## 3. Implemented capabilities

### Calculation and process workflow
- Single-bend BA, OSSB, and BD.
- Multi-bend flat-pattern length using tangent-to-tangent or outside-dimension conventions.
- Effective K-factor calculation from measured test-bend data.
- Local process profiles with explicit selection and calibration confirmation.
- Local punch/die catalogs and versioned JSON backup/restore.

### PWA and offline
- Mobile-first React/Vite PWA with IndexedDB and service-worker asset caching.
- User verified the installed iPhone PWA works in airplane mode for calculations and local process-profile access/create/save.
- Cross-browser/device and service-worker update behavior remain unverified.

### Geometry
- Geometry Core V1: deterministic developed reference path and semantic bend stations.
- Rectangular blank boundary with explicit width and square ends.
- Layered drawing data: `CUT_OUTER`, `BEND_ZONE`, and provisional `BEND_AXIS`.
- Geometry Engine V2 polygon contours: one outer contour and zero or more inner contours, straight edges, implicit closure, mm coordinates.
- Cutting-only geometry with `CUT_OUTER` and `CUT_INNER` paths.
- Canonical `PartDrawing` composition with explicitly supplied bend axes and provenance.
- Source identity, topology checks, deep-copy isolation, and defensive runtime validation.

These are foundations. They do not yet constitute a complete production flat-pattern drawing or DXF exporter.

## 4. Not implemented / do not claim

- General production flat-pattern generation with supported edge treatments, reliefs, holes, and cutouts.
- Complete canonical technical drawing document and editor workflow.
- Full drawing dimensions, notes, and editing tools.
- Cutting DXF export and AutoCAD/CAM validation.
- Finished/bent-part drawing.
- Manufacturing feasibility, springback compensation, bend sequencing, collision analysis, or CNC toolpaths.

Polygon topology validation does not establish manufacturing feasibility. The BA-zone midpoint bend-axis convention remains provisional and must not be treated as a production-calibrated coordinate.

## 5. Immediate next development sequence

1. **Audit current source and tests.** Establish the actual implementation boundary across contour model, cutting geometry, part drawing, calculator integration, persistence, and rendering.
2. **Define the minimal canonical drawing document.** Separate validated cutting contours from drawing-only entities (dimensions, notes, explicitly entered bend lines).
3. **Connect flat-pattern geometry.** Define a small supported geometry scope and map calculation results to deterministic coordinates.
4. **Build the 2D drawing editor.** Mobile pan/zoom, selection, numeric editing, explicit bend-line/dimension annotations, undo/redo, local persistence.
5. **Implement cutting-only DXF export.** Include only validated outer/inner cutting contours and holes/cutouts.
6. **Validate DXF externally.** Open representative files in the user's AutoCAD/CAM workflow and verify scale, units, closure, and absence of non-cutting entities.
7. **Add finished-part drawing** after the flat-pattern/drawing foundation is reliable.

Do not choose the next code change until the source audit confirms which parts of this sequence are already partially implemented. Keep increments small and testable.

## 6. Minimal bend-line policy

For the immediate technical-drawing scope:
- Bend lines may be entered or adjusted explicitly by the user.
- Treat them as drawing-only entities, separate from cutting contours.
- Preserve coordinates, units, and provenance.
- Do not infer bend lines from contour edges/vertices or the provisional BA-zone midpoint.
- Do not implement technological bend operations, process association, stale operation lifecycle, press-brake feasibility, sequence, or tooling-derived geometry now.
- Bend lines and annotations must never enter cutting DXF.

This is enough to document bend locations on a drawing without implementing the deferred manufacturing-operation model.

## 7. Deferred bend-feature association design

`docs/bend-feature-association.md` remains a future design proposal. It describes a first-class bend operation, explicit finite axis segment in local part coordinates, contour-revision fingerprint, parameter provenance, process/calibration references, and stale-state handling.

**Status: deferred; no runtime implementation is required for the current drawing/DXF milestone.** Revisit only when a concrete production need justifies operation-level bend data or automatic bend-line derivation/validation.

## 8. Cutting DXF invariant

Cutting DXF is exclusively for metal cutting. It must contain only validated cutting vectors:
- outer contour;
- inner contours, holes, and cutouts.

Exclude bend axes/lines/zones, dimensions, text, annotations, centerlines, and construction geometry. DXF is not CNC G-code; CAM handles toolpaths, kerf compensation, lead-ins, nesting, and machine-specific output.

## 9. Engineering conventions

- Bend angle is material rotation through the bend, not final included angle.
- `BA = angleRad × (insideRadius + K × thickness)`.
- `OSSB = (insideRadius + thickness) × tan(angleRad / 2)`.
- Symmetric `BD = 2 × OSSB - BA`.
- Tangent-to-tangent flat length = straight tangent segments + bend allowances.
- Outside-dimension flat length = outside leg dimensions to theoretical sharp intersections − bend deductions.
- Never mix the two dimension conventions.
- Material grade, thickness, tooling, die opening, forming method, machine, and process conditions affect actual bend behavior.
- A mathematically valid result is not proof of production accuracy.

## 10. Data and storage

- Process profiles and tooling catalogs are stored locally in the browser/device.
- No cloud synchronization is implemented.
- PWA asset caching does not back up IndexedDB.
- Browser storage may be cleared or evicted; retain exported JSON backups separately.
- Do not silently rewrite profile IDs, tooling references, geometry, or process settings.

## 11. Working rules

- Continue from actual `main`; re-check PR and commit state before work.
- Keep changes small, coherent, and testable.
- Preserve deterministic calculations and existing IndexedDB formats.
- Do not introduce AI-generated engineering numbers.
- Use feature branches and PRs.
- User reviews and merges PRs manually. Never merge without explicit approval.
- Do not claim tests/builds/deployments passed unless verified.
- Do not set up recurring monitoring unless explicitly requested.
