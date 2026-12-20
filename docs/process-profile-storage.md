# Local process-profile storage — V1

## Purpose
Store process profiles in the browser using IndexedDB. The storage layer is separate from React and from deterministic bend calculation modules.

## Repository operations
- `list()`: return all profiles sorted by name.
- `get(id)`: retrieve one profile by exact ID.
- `save(profile)`: validate and insert or replace the record by ID.
- `saveMany(profiles)`: validate a batch and add all records in one read-write transaction; duplicate keys abort the transaction.
- `delete(id)`: delete a record by exact ID.

The IndexedDB object store uses profile `id` as its key path. Saving one existing ID replaces that record; batch import uses add-only semantics and rejects existing IDs.

## Data integrity
The repository calls `validateProcessProfile` before writing. Invalid profiles are rejected. It does not infer or modify engineering values. Records are copied before storage so callers cannot mutate stored objects through shared references.

## Storage scope and limitations
Data remains in the browser's local IndexedDB database on the current device and browser profile. It is not synchronized across devices. Browser data clearing, private browsing behavior, device loss or browser storage policies can make records unavailable.

Versioned JSON export/import is provided by the application. The user must export files to a location outside browser storage to create a backup. Import validates all profiles before writing, rejects IDs that already exist and does not overwrite existing records.

## Deliberate exclusions
No automatic profile selection, cloud storage, cross-device synchronization or schema migration beyond initial database creation.
