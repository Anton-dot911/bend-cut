# Bend-Cut — Project State / Handoff

**Last updated:** 2026-12-21  
**Repository:** `Anton-dot911/bend-cut`  
**Default branch:** `main`  
**Production URL:** https://bend-cut.vercel.app/

## 1. Verified repository state

- PR #7 — merged: local IndexedDB storage for process profiles.
- PR #9 — merged: process-profile management UI.
- PR #10 — merged: multi-bend flat-pattern workflow and profile-form state fix.
- PR #11 — merged: measured K-factor calibration workflow.
- PR #12 — merged: versioned JSON process-profile export/import with validation and atomic batch persistence.
- PR #13 — merged: PWA manifest, app icon, production service-worker registration, and initial offline app-shell caching.
- PR #14 — merged: documentation synchronization after the PWA implementation.
- PR #15 — merged: TypeScript syntax and Vite environment type fixes.
- PR #16 — merged: build-specific service worker precaches production assets for offline launch.
- PR #17 — merged: tooling reference model and separate IndexedDB repository for punches and dies.
- PR #18 — merged: mobile-friendly local tooling catalog management UI.
- PR #19 — merged: profile-form selection from the punch/die catalog with manual ID fallback.
- PR #20 — proposed: versioned JSON export/import for the tooling catalog with validation, duplicate-ID rejection, and atomic batch persistence.

The user verified on iPhone that the installed PWA launches in airplane mode, calculations work, saved process profiles remain accessible, and new profiles can be created and saved offline. Service-worker update behavior and cross-browser/device coverage remain unverified.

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
- Data remains local to the browser/device; export the JSON file to a separate location for backup.

## 3. PWA and offline status

### Current main (before PR #16)

- Manifest and SVG app icon are present.
- Service worker is registered in production.
- The existing service worker precaches the app entry point and icon, then caches built assets only when fetched.
- Offline navigation falls back to cached index.html.
- This does not guarantee that every JavaScript/CSS bundle asset is available after a first visit.

### PR #16 proposal

- Vite build generates a service worker containing the actual production bundle asset list.
- Service worker installation precaches JavaScript, CSS, fonts, bundled images, app entry point, manifest and icon.
- Navigation uses network-first with cached app-shell fallback.
- App assets use cache-first behavior; successful same-origin asset misses are cached.
- Cache names are build-specific; older Bend-Cut precache caches are removed on activation.
- Service worker scope is limited to same-origin GET requests. IndexedDB and API/private data are not cached.
- Browser-managed update lifecycle is retained; no forced skipWaiting() or clients.claim().

**Device verification completed by user on iPhone (2026-12-21):** installed PWA launches in airplane mode, calculations work, saved process profiles are accessible, and creating/saving a profile works offline. Service-worker update behavior and cross-browser/device coverage remain unverified.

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

## 6. Current development increment

**PR #20 — open, not merged:** versioned JSON export/import for the separate punch/die tooling catalog.

- Export format: `bend-cut-tooling`, version 1.
- Import validates the envelope and every item before writing.
- Duplicate IDs inside the import file and IDs already in the catalog are rejected.
- Batch persistence uses one IndexedDB readwrite transaction and `add()`, so existing records are not overwritten.
- Tooling geometry remains descriptive and does not affect calculations.
- The first Vercel Preview build failed because literal escaped newline sequences were written into `ToolingCatalog.tsx` and documentation files.
- Those escaped sequences have been replaced with actual line breaks in `ToolingCatalog.tsx`, `Plan.md`, `README.md`, and `State.md`.
- The corrected source was re-fetched from the PR branch and the affected functions now have valid line structure. A new Vercel build is still required to verify the fix.

## 7. Next actions

1. Wait for the new Vercel Preview deployment and confirm that `npm run build` succeeds.
2. Review CI/test results. Do not merge while checks are failing or pending.
3. After successful checks, user reviews and merges PR #20 manually.
4. Next increment: make missing punch/die references visible in process profiles without changing legacy IDs or calculation behavior.

## 8. Workflow rules

- Work incrementally; prefer the smallest reliable implementation.
- User operates primarily from an iPhone, so keep review/approval instructions short.
- Create a feature branch and PR for each coherent increment.
- User reviews and merges PRs manually.
- **Do not merge a PR without explicit user approval.**
- Do not claim tests/build/CI passed unless verified.
- Do not set up automated monitoring or recurring notifications unless requested.
