# Bend-Cut — Project State / Handoff

**Last updated:** 2026-12-20  
**Repository:** `Anton-dot911/bend-cut`  
**Default branch:** `main`

## 1. Verified repository state
- PR #7 — merged: local IndexedDB storage for process profiles.
- PR #9 — merged: process-profile management UI.
- PR #10 — merged: multi-bend flat-pattern workflow and profile-form state fix.
- PR #11 — merged: measured K-factor calibration workflow.

**Validation caveat:** no verified successful `npm test` or `npm run build` result is available in this handoff. Do not assume CI passed without checking PR checks.

## 2. Implemented functionality

### Calculation core
- Single-bend BA, OSSB and BD.
- Multi-bend flat pattern from tangent-to-tangent straight segments.
- Flat pattern from outside leg dimensions to theoretical sharp intersections.
- Effective K-factor calibration from measured test-bend data.
- Process-profile model, validation and versioned transfer format.

### UI on main
- Single-bend BA calculator.
- Process-profile list/create/edit/delete and explicit selection.
- Selected profile loads thickness, inside radius and K-factor.
- Manual input mode remains available.
- Multi-bend flat-pattern UI with explicit dimension convention, dynamic legs/angles, intermediate BA/BD and schematic.
- Calibration panel: outside dimensions, bend angles, measured blank length and notes; explicit confirmation before applying the calculated K-factor.
- Validated profiles are protected from direct calibration overwrite.
- JSON export/import controls for process profiles (subject to PR #12 merge).

### Local storage
- Process profiles are stored in browser IndexedDB.
- Export envelope is versioned and includes calibration metadata.
- Import validates records, rejects duplicate IDs and uses an atomic IndexedDB batch transaction.
- Existing records are not overwritten by import.
- Data remains local to the browser/device; export the JSON file to a separate location for backup.

## 3. Engineering conventions
- `angleDeg` is the material rotation angle through the bend, not the final included angle.
- `BA = angleRad × (insideRadius + K × thickness)`.
- `OSSB = (insideRadius + thickness) × tan(angleRad / 2)`.
- Symmetric `BD = 2 × OSSB - BA`.
- Tangent-to-tangent flat pattern: sum of straight tangent segments + sum of BA.
- Outside-dimension flat pattern: sum of outside leg dimensions to theoretical sharp intersections − sum of BD.
- Number of straight segments/legs = number of bends + 1.
- Do not mix dimension conventions.

## 4. Manufacturing caveats
Actual bend behavior depends on material/grade, thickness, punch and die geometry, die opening, forming method, machine and process conditions.
- K-factor and inside radius are not universal constants.
- A calibrated effective K-factor applies to the tested process context; it must not be generalized automatically.
- Profile status is a user-managed declaration, not an automatically verified quality score.
- A mathematically valid calculation is not proof of production accuracy.
- The current linear-chain model does not include reliefs, trimming, springback compensation, collisions, bend sequencing or manufacturing tolerances.

## 5. Next actions
1. Review and merge PR #12 only after code review and checks.
2. Run `npm test` and `npm run build` in CI or a local environment.
3. Verify export/import, duplicate rejection and restoration on a mobile browser.
4. Independently validate representative bend and calibration calculations.

## 6. Workflow rules
- Work incrementally; prefer the smallest reliable implementation.
- User operates primarily from an iPhone, so keep review/approval instructions short.
- Create a feature branch and PR for each coherent increment.
- User reviews and merges PRs manually.
- **Do not merge a PR without explicit user approval.**
- Do not claim tests/build/CI passed unless verified.
- Do not set up automated monitoring or recurring notifications unless requested.
