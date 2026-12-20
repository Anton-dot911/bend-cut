# Local process-profile storage — V1

## Purpose

Store process profiles in the browser using IndexedDB. The storage layer is
separate from React and from the deterministic bend calculation modules.

## Repository operations

- `list()`: return all profiles sorted by name.
- `get(id)`: retrieve one profile by exact ID.
- `save(profile)`: validate and insert or replace the record by ID.
- `delete(id)`: delete a record by exact ID.

The IndexedDB object store uses the profile `id` as its key path. Saving an
existing ID replaces that record; callers should use unique stable IDs.

## Data integrity

The repository calls `validateProcessProfile` before writing. Invalid profiles
are rejected. It does not infer or modify engineering values. Records are copied
before storage so callers cannot mutate the stored object through a shared
reference.

## Storage scope and limitations

Data remains in the browser's local IndexedDB database on the current device
and browser profile. It is not synchronized across devices and is not a backup.
Browser data clearing, private browsing behavior, device loss, or browser storage
policies can make records unavailable. Export/import and backup are not part of
this version.

## Deliberate exclusions

No automatic profile selection, cloud storage, cross-device synchronization,
schema migration beyond initial database creation, or UI is included.
