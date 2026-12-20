# Bend-Cut — Implementation Plan

**Planning baseline:** 2026-12-20.

## Product direction

Build a dependable engineering calculator and traceable process-profile workflow. Do not attempt to become a general-purpose CAD system in the first iterations.

## Guiding constraints

1. Calculation logic remains deterministic, independently testable, and separate from React.
2. Never silently infer production parameters.
3. Profile selection must be explicit and visible to the user.
4. A profile's status and parameter source must remain visible: draft/provisional/validated and manual/reference/calibrated.
5. Local data must not be described as synchronized or backed up.
6. Every feature should have clear input conventions, validation, error states, and tests.
7. Do not claim build/test success unless the commands have actually been run and passed.

## Phase 1 — Process-profile workflow in the UI

**Status: implemented in PR #9 (merged).**

- Process-profile list, empty state, create/edit form, and delete confirmation.
- Material/grade, thickness, tooling, forming method, radius, K-factor, source, and status are visible.
- Explicit profile selection loads thickness, radius, and K-factor into the single-bend calculator.
- Manual calculator mode remains available.
- IndexedDB errors are surfaced; there is no silent volatile-storage fallback.
- Profile records remain local to the browser/device.

**Validation caveat:** the repository's integration coverage and actual browser behavior still require execution in CI and on target devices. Do not infer test/build success from code presence.

## Phase 2 — Flat-pattern workflow in the UI

**Status: implemented in PR #10 (merged).**

### Scope

- Explicit choice of dimension convention:
  - tangent-to-tangent straight segments; or
  - outside leg dimensions to theoretical sharp intersections.
- Dynamic linear-chain inputs: one straight segment/leg more than the number of bends.
- Individual bend angles with shared thickness, inside radius, and K-factor from the current calculator/profile inputs.
- Intermediate BA or BD values and final flat length.
- Simple SVG sequence schematic.
- Validation errors from deterministic calculation functions.
- Responsive mobile layout.

### Remaining validation

- Run `npm test` and `npm run build`.
- Review the UI on a mobile browser.
- Independently verify representative multi-bend examples.
- Clearly communicate that the schematic is illustrative, not a scale drawing or collision check.

## Phase 3 — Calibration workflow

Make measured test-bend calibration usable without treating a single result as universal.

- Capture measured test-piece outside-leg dimensions, bend angles, and measured flat length.\n- Show the selected profile context and require explicit confirmation before applying a result.\n- Protect profiles with validated status from direct overwrite.
- Calculate effective K-factor using the existing deterministic calibration function.
- Show the result as specific to the tested material, thickness, tooling, and forming method.
- Require explicit user review before updating a process profile.
- Preserve calibration date, sample count, and notes.
- Do not automatically overwrite validated profiles or change existing production data.

## Phase 4 — Data portability and resilience

- Export and import process profiles in a documented JSON format.
- Validate imported data before saving.
- Provide backup workflow and clear overwrite/duplicate handling.
- Consider schema versioning and safe IndexedDB migrations.
- Explain that local browser storage can be lost.

## Phase 5 — PWA and offline readiness

- Add and verify the web app manifest and service worker.
- Confirm installability on supported mobile browsers.
- Cache the application shell and required static assets.
- Keep calculations available offline.
- Test update behavior and storage persistence.
- Do not claim PWA/offline support until verified on target devices.

## Phase 6 — Manufacturing readiness and controlled expansion

Only after the core workflow is stable:

- Add tolerances and manufacturing notes with explicit models.
- Evaluate bend reliefs, asymmetric geometry, springback, bend sequence constraints, and collision checks as separate features.
- Add drawing/export formats only with defined geometry and dimension semantics.
- Consider additional material-processing operations through modular boundaries.

## Out of scope for the initial release

- Full CAD replacement.
- Automatic discovery of real production K-factor/radius.
- AI-generated numerical engineering parameters.
- Cloud synchronization and multi-user collaboration.
- Automatic modification of process profiles based on unreviewed measurements.

## Definition of done for each increment

- Scope is small and documented.
- Calculation behavior is deterministic.
- Inputs and units are validated.
- Relevant tests are added.
- Error and empty states are handled.
- Engineering assumptions and limitations are visible.
- Build and tests are actually run where possible; otherwise the limitation is stated.
- Changes are proposed through a PR for user review. Never merge without explicit user approval.
