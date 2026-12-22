# Bend-Cut — Implementation Plan

**Planning baseline:** 2026-12-21.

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

- Process-profile list, create/edit form, delete confirmation and explicit selection.
- Material/grade, thickness, tooling, forming method, radius, K-factor, source and status.
- IndexedDB persistence; no silent volatile-storage fallback.
- Manual calculator mode remains available.

## Phase 2 — Flat-pattern workflow in the UI

**Status: implemented in PR #10 (merged).**

- Explicit tangent-to-tangent or outside-dimension convention.
- Dynamic linear-chain inputs: one straight segment/leg more than the number of bends.
- Individual bend angles with shared thickness, radius and K-factor.
- Intermediate BA/BD values, final flat length and illustrative SVG schematic.
- Responsive layout.

## Phase 3 — Calibration workflow

**Status: implemented in PR #11 (merged).**

- Capture outside-leg dimensions, bend angles and measured flat length.
- Calculate effective K-factor with the deterministic calibration function.
- Show selected profile context and require explicit confirmation before applying.
- Protect profiles with validated status from direct overwrite.
- Preserve calibration date, sample count and notes.
- Calibration is process-specific; a single test is not proof of repeatability or production accuracy.

## Phase 4 — Data portability and resilience

**Status: implemented in PR #12 (merged).**

- Versioned JSON export/import for process profiles.
- Validate the complete import before persistence.
- Reject duplicate IDs; never silently overwrite existing profiles.
- Use one IndexedDB transaction for atomic batch import.
- Preserve calibration metadata and profile provenance.
- Make export the user-controlled backup path outside browser storage.
- Future: safe IndexedDB schema migrations when the data model requires them.

## Phase 5 — PWA and offline readiness

**Status: initial PWA in PR #13 (merged); offline precache hardening proposed in PR #16; device verification remains open.**

- Add a web app manifest and app icon.
- Register a native service worker in production builds.
- Generate a build-specific precache manifest from Vite's actual production bundle so JavaScript, CSS, fonts, and bundled image assets are available offline from first install.
- Precache the app entry point, manifest, and icon during service-worker installation.
- Use network-first navigation with a cached app-shell fallback and cache-first handling for app assets.
- Keep cache scope to same-origin GET requests; never cache IndexedDB or API/private data.
- Preserve browser-managed service-worker update lifecycle; do not force-reload an open application.
- Verify installation, offline launch, calculations, IndexedDB access, and update behavior on supported mobile browsers before claiming production readiness.
- Document HTTPS and browser storage limitations.

## Phase 6 — Reusable tooling catalog

**Status: PR #17–#20 merged (catalog model, UI, profile integration, and versioned backup/restore).**

- Store reusable punch and die references separately from process profiles.
- Use stable workshop identifiers; never infer geometry from an ID or tool name.
- Allow optional descriptive geometry (punch nose radius, included angle, die opening width, die shoulder radius).
- Keep tooling geometry informational in this increment; it does not alter bend calculations.
- Store locally in a separate IndexedDB database to avoid changing existing process-profile data.
- Mobile-friendly catalog management UI is implemented in PR #18.
- Profile forms offer kind-filtered catalog selection and retain manual ID entry; unknown/legacy IDs remain valid.
- Export/import the tooling catalog using a versioned JSON format; validate all records and import atomically without overwriting existing IDs.
- Detect missing or wrong-kind tooling references in process profiles. Preserve manual/legacy IDs and keep catalog metadata out of calculation inputs.

## Phase 7 — Manufacturing readiness and controlled expansion

Only after the core workflow is stable:

- Add tolerances and manufacturing notes with explicit models.
- Evaluate bend reliefs, asymmetric geometry, springback, bend sequence constraints and collision checks as separate features.
- Add drawing/export formats only with defined geometry and dimension semantics.
- Consider additional material-processing operations through modular boundaries.

## Out of scope for the initial release

- Full CAD replacement.
- Automatic discovery of real production K-factor/radius.
- AI-generated numerical engineering parameters.
- Cloud synchronization and multi-user collaboration.
- Automatic modification of process profiles based on unreviewed measurements.

## Definition of done

- Scope is small and documented.
- Calculation behavior is deterministic; inputs and units are validated.
- Relevant tests, error and empty states are handled.
- Engineering assumptions and limitations are visible.
- Build and tests are actually run where possible; otherwise the limitation is stated.
- Changes are proposed through a PR for user review. Never merge without explicit user approval.
