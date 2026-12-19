# Bend-Cut

A practical, offline-first engineering PWA for sheet-metal bending calculations, flat patterns, and production-process calibration.

## Principles

- Deterministic calculation core; UI is not the source of numerical truth.
- Explicit separation of user inputs, calculated values, reference data, and experimentally calibrated production data.
- No universal bend coefficients presented as production truth.
- Every calculation must expose its assumptions, units, and applicable process model.

## Roadmap

1. V1: bending calculation core, reverse calculations, flat-pattern calculations, validation tests.
2. V1 UI: lightweight PWA, schematic 2D visualization, local projects and process profiles.
3. V2+: parametric parts, assemblies, export, and additional material-processing modules.

## Technology

React, TypeScript, Vite, SVG, IndexedDB, PWA.
