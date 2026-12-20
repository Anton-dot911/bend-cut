# Bend-Cut — Project State / Handoff

**Last updated:** 2026-12-21  
**Repository:** `Anton-dot911/bend-cut`  
**Default branch:** `main`

## 1. Verified repository state

- PR #7 — merged: local IndexedDB storage for process profiles.
- PR #9 — merged: process-profile management UI.
- PR #10 — merged: multi-bend flat-pattern workflow and profile-form state fix.
- PR #11 — merged: measured K-factor calibration workflow.
- PR #12 — merged: versioned JSON process-profile export/import with validation and atomic batch persistence.
- PR #13 — merged: PWA manifest, app icon, production service-worker registration, and offline application-shell caching.
- Current documentation branch: `docs/sync-pwa-merged-state` (PR pending).

**Validation caveat:** no verified successful `npm test` or `npm run build` result is available for the current main revision. Do not assume CI passed without checking PR checks.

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
- JSON export/import controls for process profiles; imports reject duplicate IDs and do not overwrite existing records.

### Local storage

- Process profiles are stored in browser IndexedDB.
- Export envelope is versioned and includes calibration metadata.
- Import validates records, rejects duplicate IDs and uses an atomic IndexedDB batch transaction.
- Existing records are not overwritten by import.
- Data remains local to the browser/device; export the JSON file to a separate location for backup.

## 3. PWA implementation on main

- Added `public/manifest.webmanifest` with app name, display mode, theme and icon metadata.
- Added SVG app icon at `public/icons/icon.svg`.
- Added `public/sw.js`: precaches the app entry point and icon, caches Vite static assets when fetched, and provides a cached app-shell fallback for offline navigation.
- Service worker registration is limited to production builds.
- Service worker handles only same-origin GET requests. It does not cache IndexedDB records or API/private data.
- No forced `skipWaiting()` or `clients.claim()`; browser-managed update lifecycle is retained.
- Assumes deployment at the origin root (`/`); non-root hosting requires matching Vite base, manifest URLs, and service-worker scope.

**Not yet verified:** target-device installation, first-visit cache population, offline relaunch, calculations while offline, IndexedDB behavior offline, and service-worker update behavior.

## 4. Engineering conventions

- `angleDeg` is the material rotation angle through the bend, not the final included angle.
- `BA = angleRad × (insideRadius + K × thickness)`.
- `OSSB = (insideRadius + thickness) × tan(angleRad / 2)`.
- Symmetric `BD = 2 × OSSB - BA`.
- Tangent-to-tangent flat pattern: sum of straight tangent segments + sum of BA.
- Outside-dimension flat pattern: sum of outside leg dimensions to theoretical sharp intersections − sum of BD.
- Number of straight segments/legs = number of bends + 1.
- Do not mix dimension conventions.

## 5. Manufacturing and storage caveats

- Actual bend behavior depends on material/grade, thickness, punch and die geometry, die opening, forming method, machine and process conditions.
- K-factor and inside radius are not universal constants.
- A calibrated effective K-factor applies to the tested process context; it must not be generalized automatically.
- Profile status is a user-managed declaration, not an automatically verified quality score.
- A mathematically valid calculation is not proof of production accuracy.
- The current linear-chain model does not include reliefs, trimming, springback compensation, collisions, bend sequencing or manufacturing tolerances.
- Offline application caching does not back up IndexedDB. Browser data can be cleared or evicted; keep JSON exports separately.

## 6. Next actions

1. Verify installability on the production HTTPS origin using the target mobile browser.
2. Open the app online, reload once after service-worker registration, then test relaunch in airplane mode.
3. Verify calculations and process-profile CRUD/export/import while offline.
4. Test an app update and confirm the open session is not interrupted.
5. Run `npm test` and `npm run build` in CI or a local environment.
6. Independently validate representative bend and calibration calculations.
7. Confirm the production hosting origin is root-based; adjust paths if deployment uses a subpath.

## 7. Workflow rules

- Work incrementally; prefer the smallest reliable implementation.
- User operates primarily from an iPhone, so keep review/approval instructions short.
- Create a feature branch and PR for each coherent increment.
- User reviews and merges PRs manually.
- **Do not merge a PR without explicit user approval.**
- Do not claim tests/build/CI passed unless verified.
- Do not set up automated monitoring or recurring notifications unless requested.
