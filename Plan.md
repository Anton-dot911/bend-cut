# Bend-Cut — Implementation Plan

**Purpose:** provide a practical, staged roadmap for a reliable sheet-metal bending and flat-pattern PWA.  
**Planning baseline:** 2026-12-20.

## Product direction

Start with a dependable engineering calculator and a traceable process-profile workflow. Do not attempt to become a general-purpose CAD system in the first iterations.

## Guiding constraints

1. Calculation logic remains deterministic, independently testable, and separate from React.
2. Never silently infer production parameters.
3. Profile selection must be explicit and visible to the user.
4. A profile's status and parameter source must remain visible: draft/provisional/validated and manual/reference/calibrated.
5. Local data must not be described as synchronized or backed up.
6. Every feature should have clear input conventions, validation, error states, and tests.
7. Do not claim build/test success unless the commands have actually been run and passed.

## Phase 1 — Process-profile workflow in the UI

**Priority: next implementation step**

Connect the existing IndexedDB process-profile repository to the React application.

### Scope

- Add a process-profile list screen or panel.
- Support create and edit using the existing `SheetMetalProcessProfile` model.
- Support deletion with an explicit confirmation step.
- Show material/grade, thickness, tooling, forming method, inside radius, K-factor, parameter source, and profile status.
- Allow the user to select a profile explicitly for the single-bend calculator.
- On explicit selection, load the profile's thickness, inside radius, and K-factor into the calculator.
- Keep manual input mode available when no profile is selected.
- Make the active mode and selected profile unmistakable.
- Surface IndexedDB unavailable/error states; do not silently switch to volatile in-memory storage.
- Provide a usable empty state and mobile-friendly forms.

### Validation

- Unit-test any new pure mapping/validation logic.
- Add IndexedDB integration tests using a suitable test implementation (for example, `fake-indexeddb`) or a reliable explicit mock.
- Verify create, list, read, update/upsert, delete, invalid-profile rejection, and storage error handling.
- Run `npm test` and `npm run build` in an available environment before reporting success.

## Phase 2 — Flat-pattern workflow in the UI

Connect existing calculation functions to a guided interface.

### Scope

- Offer a clear choice of dimension convention:
  - tangent-to-tangent straight segments; or
  - outside leg dimensions to theoretical sharp intersections.
- Collect bend data for each bend and corresponding segment/leg dimensions.
- Use an explicitly selected process profile as the source of thickness, radius, and K-factor where applicable.
- Show intermediate values (BA, OSSB, BD) and final flat length.
- Visualize the bend sequence and dimension convention in a simple 2D SVG schematic.
- Prevent mixing incompatible dimension conventions.
- Show validation errors next to the relevant inputs.

### Validation

- Test UI-to-core mapping and topology validation.
- Add representative multi-bend examples with independently checked expected results.
- Clearly label assumptions and unsupported geometry.

## Phase 3 — Calibration workflow

Make measured test-bend calibration usable without treating a single result as universal.

### Scope

- Capture measured test-piece dimensions and measured flat length.
- Calculate effective K-factor using the existing deterministic calibration function.
- Show the result as specific to the tested material, thickness, tooling, and forming method.
- Require explicit user review before updating a process profile.
- Preserve calibration date, sample count, and notes.
- Do not automatically overwrite validated profiles or change existing production data.

### Validation

- Cover invalid measurements, zero denominator, K-factor bounds, and multiple-bend cases.
- Explain limitations when one shared K-factor is assumed.

## Phase 4 — Data portability and resilience

- Export and import process profiles in a documented JSON format.
- Validate imported data before saving.
- Provide a backup workflow and clear overwrite/duplicate handling.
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
- Changes are proposed through a PR for user review. Never merge without the user's explicit approval.
