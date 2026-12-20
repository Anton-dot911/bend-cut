# Sheet-metal process profiles — V1

## Purpose
A process profile stores bend parameters for a specific material, thickness, tooling and forming method. The model is used by the local IndexedDB repository and process-profile UI.

## Stored information
- Profile ID and name.
- Material name and optional grade.
- Sheet thickness.
- Punch and die identifiers.
- Forming method: air bending, bottoming, coining or other.
- Inside radius and effective K-factor.
- Parameter source: manual, reference or calibrated.
- Status: draft, provisional or validated.
- Optional calibration date, measured flat length, sample count and notes.

All linear values must use one consistent unit, normally millimetres.

## Validation
Thickness and inside radius must be positive finite values. K-factor must be in [0, 1]. Required identifiers and material name cannot be empty. A calibrated source requires calibration metadata; sample count must be a positive integer. Validation does not certify physical correctness.

## Explicit selection
Profiles are selected by exact ID. No automatic or approximate matching by material, thickness or tooling is performed. The application must not silently choose a profile.

## Status and provenance
Draft, provisional and validated are user-managed declarations, not automatically assigned quality scores. Calibration is specific to the tested material, thickness, tooling and forming method. The calibration solver assumes one shared effective K-factor across bends in a test sample. Calibration metadata does not prove repeatability or production accuracy.

## Data portability
Profiles can be exported/imported using a versioned JSON envelope. Import validates all records before persistence and rejects duplicate IDs; existing records are never silently overwritten. Calibration metadata is preserved.

## Excluded from V1
Automatic matching, parameter inference, profile history, uncertainty analysis and automatic status promotion.
