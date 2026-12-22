# Bend-Cut

Bend-Cut is an engineering PWA for sheet-metal bend calculations and flat-pattern preparation. The initial product focuses on a reliable, traceable calculation workflow rather than full CAD functionality.

## Engineering principles

- **Deterministic calculations are the numerical source of truth.** AI, if introduced later, may assist with explanations or workflow but must not invent or silently change engineering values.
- Keep user inputs, calculated values, reference values, assumptions, and empirically calibrated values distinguishable.
- Never present a universal K-factor or inside bend radius as production truth.
- Make calculation conventions, units, assumptions, and limitations explicit.
- Prefer small, testable increments over broad feature expansion.

## Current capabilities

### Calculation core

- Single-bend geometry and bend allowance (BA).
- Outside setback (OSSB) and bend deduction (BD).
- Multi-bend flat pattern from tangent-to-tangent straight segments.
- Flat pattern conversion from outside leg dimensions measured to theoretical sharp intersections.
- Effective K-factor calculation from measured test-bend data.
- UI workflow to calculate and explicitly apply a calibrated K-factor to a selected process profile.
- Explicit process profiles with material, thickness, tooling, forming method, inside radius, K-factor, parameter source, status, and optional calibration record.
- Versioned JSON export/import with validation, duplicate-ID rejection, and atomic batch writes.

### User interface

- Single-bend BA calculator with manual parameters.
- Process-profile list, create, edit, delete, and explicit selection.
- Selected profile loads thickness, inside radius, and K-factor into the calculator.
- Multi-bend flat-pattern calculator with two explicit dimension conventions:
  - tangent-to-tangent straight segment lengths;
  - outside leg dimensions to theoretical sharp intersections.
- Intermediate BA/BD values and total developed length.
- Simple sequence schematic for the linear chain.
- Responsive layout for mobile screens.
- Calibration panel using outside-leg dimensions and measured test blank length, with explicit confirmation before profile update.
- Process-profile JSON backup and restore controls; imports never overwrite existing IDs.

### Reusable tooling catalog

A separate local catalog stores punch and die references. Each item uses a stable workshop ID and may include descriptive geometry such as punch nose radius, included angle, die opening width, and shoulder radius. These values are reference metadata only in this increment; they do not change calculation results. The catalog supports local create, edit, list and delete operations. Process-profile forms now offer catalog selection by tooling type, with manual ID entry retained as a fallback. The tooling catalog also supports versioned JSON export/import; imports validate the full file, reject duplicate IDs, and use one atomic IndexedDB transaction without overwriting existing records. Process profiles show whether each tooling ID resolves to the expected catalog item; missing and wrong-kind references remain visible without being rewritten.

### Local storage and backup

Process profiles are stored in IndexedDB on the current browser/device. There is no cloud sync. Export profiles to a JSON file and store it outside browser storage; browser data can be lost.

### PWA and offline behavior

- The web app manifest describes the standalone app and its theme.
- The production build generates a service worker with a precache manifest containing the built JavaScript, CSS, fonts, image assets, app entry point, manifest, and app icon.
- The service worker precaches the complete application shell during installation. Installation does not complete until those resources are cached successfully.
- Navigation requests use network-first behavior with a cached index.html fallback.
- App assets use cache-first behavior; a same-origin asset missed by the precache is cached after a successful network response.
- Cache names are build-specific. On activation, older Bend-Cut precache caches are removed.
- The service worker only handles same-origin GET requests. It does not cache API traffic, profile records, or IndexedDB contents.
- Service-worker updates retain the browser-managed lifecycle; the app does not force skipWaiting() or clients.claim().

For a first offline launch, open the production app online and allow the service worker to install and finish precaching. Then close and reopen the installed app once before testing airplane mode. PWA installation requires HTTPS (or localhost during development) and browser support. Installation, offline launch, and update behavior still require verification on target devices; do not treat this implementation as production-validated until that testing is completed.

IndexedDB remains browser-local. Offline caching does not back up or synchronize process profiles. Browser storage can be cleared or evicted; keep exported JSON backups separately.

## Calculation conventions

- Bend angle is the material rotation angle through the bend, not the final included angle.
- Bend allowance: BA = angleRad × (insideRadius + K × thickness).
- Outside setback: OSSB = (insideRadius + thickness) × tan(angleRad / 2).
- Symmetric bend deduction: BD = 2 × OSSB - BA.
- Tangent-segment flat length: sum of straight tangent-to-tangent segments plus bend allowances.
- Outside-dimension flat length: sum of outside leg dimensions minus bend deductions.
- For either linear-chain convention, the number of straight segments/legs must equal the number of bends plus one.

Do not mix tangent-to-tangent dimensions with outside dimensions to theoretical sharp intersections.

## Technology

- React 18 + TypeScript
- Vite
- SVG for 2D schematic visualization
- Vitest for tests
- IndexedDB for browser-local process-profile storage
- Native Web App Manifest and Service Worker APIs

## Development

```bash
npm install
npm run dev
npm test
npm run build
```

These are the project scripts, not a claim that tests or build have passed on the current revision. Check CI and execute locally before manufacturing use.

## Project documents

- [Plan](./Plan.md) — implementation roadmap and priorities.
- [State](./State.md) — verified project state and handoff notes.
- [Calculation model](./docs/bend-calculation-model.md)
- [Flat-pattern model](./docs/flat-pattern-model.md)
- [Outside-dimension model](./docs/outside-dimension-model.md)
- [K-factor calibration](./docs/k-factor-calibration.md)
- [Process profiles](./docs/process-profiles.md)
- [Local process-profile storage](./docs/process-profile-storage.md)

## Important production limitation

A mathematically valid result is not automatically a validated manufacturing result. Actual bend allowance depends on material and grade, thickness, punch and die geometry, die opening, forming method, machine, and process conditions. Validate process parameters with representative test bends and retain the calibration context. The current flat-pattern UI supports a one-dimensional chain only; it does not calculate reliefs, trim allowances, springback compensation, collisions, bend sequencing constraints, or manufacturing tolerances. Do not use provisional assumptions as confirmed production settings.
