# Bend-Cut — Project State / Handoff

**Last updated:** 2026-12-20  
**Repository:** `Anton-dot911/bend-cut`  
**Default branch:** `main`

## 1. Verified repository state

PR #7 — **merged**  
Title: `feat: add local IndexedDB storage for process profiles`  
Merge commit: `e7f657949c71c50a5c40ed41454462f81d9c1d52`  
Merged: 2026-12-20.

PR #7 added:

- `src/storage/process-profile-repository.ts`
- `src/storage/process-profile-repository.test.ts`
- `docs/process-profile-storage.md`

The repository exposes `list()`, `get(id)`, `save(profile)`, and `delete(id)`. It validates profiles before saving and stores records in browser-local IndexedDB. It does not provide cloud sync or backup.

**Validation caveat:** PR #7 states that tests were authored but not executed in that environment. Do not assume the test suite or production build has passed.

## 2. Implemented functionality

### Calculation core

- Single-bend calculation: bend allowance (BA).
- Bend geometry: outside setback (OSSB) and bend deduction (BD).
- Multi-bend flat pattern from tangent-to-tangent straight segments.
- Flat pattern from outside leg dimensions to theoretical sharp intersections.
- Effective K-factor calibration from measured test-bend flat length.
- Process-profile data model and validation.

Relevant source/docs:

- `src/core/bend.ts`
- `src/core/flat-pattern.ts`
- `src/core/outside-dimensions.ts`
- `src/core/k-factor-calibration.ts`
- `src/core/process-profile.ts`
- `src/storage/process-profile-repository.ts`
- `docs/bend-calculation-model.md`
- `docs/flat-pattern-model.md`
- `docs/outside-dimension-model.md`
- `docs/k-factor-calibration.md`
- `docs/process-profiles.md`
- `docs/process-profile-storage.md`

### Current UI

`src/App.tsx` is still a basic single-bend BA calculator. It has manually entered:

- thickness (default 1.2 mm);
- inside radius (default 1.5 mm);
- bend angle (default 90°);
- K-factor (default 0.35).

It displays BA and a schematic SVG. It warns that K-factor and radius must match the actual process and that 0.35 is an assumption.

The UI does **not** yet include:

- process-profile list/create/edit/delete;
- IndexedDB integration;
- explicit process-profile selection;
- multi-bend flat-pattern workflow;
- outside-dimension flat-pattern workflow;
- calibration form;
- export/import;
- verified PWA installation/offline behavior.

### Stack and scripts

- React 18
- TypeScript
- Vite
- SVG
- IndexedDB
- Vitest

Scripts in `package.json`:

- `npm run dev`
- `npm test`
- `npm run build`

No successful execution of these scripts is confirmed in this handoff.

## 3. Engineering conventions

- `angleDeg` is the material rotation angle through the bend, not the final included angle.
- `BA = angleRad × (insideRadius + K × thickness)`.
- `OSSB = (insideRadius + thickness) × tan(angleRad / 2)`.
- Symmetric `BD = 2 × OSSB - BA`.
- Tangent-to-tangent flat pattern: sum of straight tangent segments + sum of BA.
- Outside-dimension flat pattern: sum of outside leg dimensions to theoretical sharp intersections − sum of BD.
- For tangent-segment input, number of straight segments = number of bends + 1.
- For outside-leg input, number of leg dimensions = number of bends + 1.

Do not mix the two dimension conventions.

## 4. Critical manufacturing caveats

Actual bend behavior depends on material/grade, thickness, punch and die geometry, die opening, forming method, machine, and process conditions.

- K-factor and inside radius are not universal constants.
- A calibrated effective K-factor applies to the tested process context; it must not be generalized automatically.
- Profile status is a user-managed declaration, not an automatically verified quality score.
- A mathematically valid calculation is not proof of production accuracy.
- Test bends and measured production feedback are required before treating parameters as production-validated.

## 5. Next implementation task

**Build the process-profile UI and connect it to IndexedDB.**

Recommended implementation sequence:

1. Inspect current `main` and existing process-profile types/validation before editing.
2. Add a mobile-friendly profile list and empty state.
3. Add create/edit form based on the existing profile model.
4. Add delete confirmation.
5. Add explicit profile selection for the BA calculator.
6. Load thickness, inside radius, and K-factor only after user selection.
7. Preserve manual mode when no profile is selected.
8. Show profile source/status and handle IndexedDB errors visibly.
9. Add meaningful repository integration tests.
10. Run tests/build if an execution environment is available and report actual results.

After that, implement the flat-pattern UI (Plan.md, Phase 2).

## 6. Workflow rules for the next chat

- Work incrementally; prefer the smallest reliable implementation.
- User operates primarily from an iPhone, so keep review/approval instructions short and mobile-friendly.
- Create a feature branch and PR for each coherent increment.
- User reviews and merges PRs manually.
- **Do not merge a PR without explicit user approval.**
- Do not claim tests/build/CI passed unless verified.
- Do not set up automated monitoring or recurring notifications unless requested.
- Continue when the user says “Продовжуйте” or confirms a PR merge.

## 7. Suggested opening instruction for the next chat

Continue development of the Bend-Cut project using README.md, Plan.md, and State.md as the handoff baseline. First verify the current GitHub `main` state and PR #7 merge, then implement Phase 1: process-profile UI integrated with the existing IndexedDB repository. Work in a feature branch and open a PR; do not merge it. Keep the implementation mobile-friendly, preserve manual calculator mode, and do not claim tests/build passed unless actually run and verified.
