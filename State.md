# Bend-Cut — Project State / Handoff

**Last updated:** 2026-12-20  
**Repository:** `Anton-dot911/bend-cut`  
**Default branch:** `main`

## 1. Verified repository state

- PR #7 — merged: local IndexedDB storage for process profiles.
- PR #9 — merged: process-profile management UI.\n- PR #10 — merged: multi-bend flat-pattern workflow and profile-form state fix.
- PR #9 merge commit: `b7a8c24f409c4d1f4b14de63d961fa1342b19cb6`.

PR #9 added the process-profile UI, explicit profile selection, create/edit/delete, and connection to IndexedDB. It also corrected the model import paths. The profile data remains browser-local and is not synchronized or backed up.

**Validation caveat:** no verified successful `npm test` or `npm run build` result is available in this handoff. Do not assume CI passed without checking the PR checks.

## 2. Implemented functionality

### Calculation core

- Single-bend BA and bend geometry (OSSB, BD).
- Multi-bend flat pattern from tangent-to-tangent straight segments.
- Flat pattern from outside leg dimensions to theoretical sharp intersections.
- Effective K-factor calibration from measured test-bend data.
- Process-profile model and validation.

Relevant files:

- `src/core/bend.ts`
- `src/core/flat-pattern.ts`
- `src/core/outside-dimensions.ts`
- `src/core/k-factor-calibration.ts`
- `src/core/process-profile.ts`
- `src/storage/process-profile-repository.ts`

### UI on main after PR #11

- Single-bend BA calculator.
- Process-profile list/create/edit/delete.
- Explicit profile selection; selected profile loads thickness, inside radius, and K-factor.
- Manual input mode remains available.\n- Multi-bend flat-pattern UI with explicit tangent/outside dimension convention, dynamic legs/angles, intermediate BA/BD, and schematic.
- IndexedDB storage error handling.
- Profile source/status shown in the UI.

### Calibration workflow under implementation in the current feature branch

Branch: `feat/flat-pattern-workflow-ui`.

- Multi-bend UI with explicit tangent-to-tangent or outside-leg convention.
- Dynamic segment/leg and bend-angle fields.
- Uses deterministic calculation core; profile/current calculator values supply shared thickness, radius, and K-factor.
- Shows intermediate BA or BD values and final flat length.
- Simple SVG sequence schematic with explicit note that it is illustrative.
- Responsive styling.
- Fixes a form visibility defect in the profile UI: the form is now controlled by the explicit `formOpen` state.

The UI captures outside-leg dimensions, bend angles, measured blank length, and notes. It computes an effective K-factor with the deterministic solver and requires explicit confirmation before updating a selected non-validated profile. Validated profiles are protected from direct overwrite. Calibration is recorded against the selected profile.

## 3. Engineering conventions

- `angleDeg` is the material rotation angle through the bend, not the final included angle.
- `BA = angleRad × (insideRadius + K × thickness)`.
- `OSSB = (insideRadius + thickness) × tan(angleRad / 2)`.
- Symmetric `BD = 2 × OSSB - BA`.
- Tangent-to-tangent flat pattern: sum of straight tangent segments + sum of BA.
- Outside-dimension flat pattern: sum of outside leg dimensions to theoretical sharp intersections − sum of BD.
- For both linear-chain models, number of straight segments/legs = number of bends + 1.
- Do not mix the two dimension conventions.

## 4. Critical manufacturing caveats

Actual bend behavior depends on material/grade, thickness, punch and die geometry, die opening, forming method, machine, and process conditions.

- K-factor and inside radius are not universal constants.
- A calibrated effective K-factor applies to the tested process context; it must not be generalized automatically.
- Profile status is a user-managed declaration, not an automatically verified quality score.
- A mathematically valid calculation is not proof of production accuracy.
- The current linear-chain model does not include reliefs, trimming, springback compensation, collisions, bend sequencing, or manufacturing tolerances.
- Test bends and measured production feedback are required before treating parameters as production-validated.

## 5. Next actions

1. Review and merge the flat-pattern workflow PR only after checks and code review.
2. Run `npm test` and `npm run build` in CI or a local environment.
3. Verify the workflow on a mobile browser.
4. Independently validate representative multi-bend examples.
5. Next planned feature: Phase 3 — measured test-bend calibration workflow.

## 6. Workflow rules

- Work incrementally; prefer the smallest reliable implementation.
- User operates primarily from an iPhone, so keep review/approval instructions short.
- Create a feature branch and PR for each coherent increment.
- User reviews and merges PRs manually.
- **Do not merge a PR without explicit user approval.**
- Do not claim tests/build/CI passed unless verified.
- Do not set up automated monitoring or recurring notifications unless requested.
