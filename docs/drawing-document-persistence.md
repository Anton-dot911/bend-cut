# Drawing Document Persistence

## Scope
The repository stores canonical DrawingDocument V1 and V2 records in browser-local IndexedDB.

- Database: `bend-cut-drawing-documents`
- Object store: `drawing-documents`
- Key: document `id`
- IndexedDB database version: 1 (unchanged; V2 is a document-schema addition, not a store-layout change)

## Repository contract
`createIndexedDbDrawingDocumentRepository()` provides:
- `save(document)`: validate, clone, and write (upsert by ID).
- `get(id)`: read and validate; return `undefined` if absent.
- `list()`: validate all records and return them sorted by ID.
- `delete(id)`: delete by ID.

V1 and V2 records share the existing object store. The repository returns a discriminated union based on `schemaVersion`; callers must handle V2 circular entities explicitly.

## Validation and schema policy
Documents are validated before writes and after reads. V1 records remain unchanged. V2 records preserve circles as exact center/radius data and exact cutting-layer entities. Unsupported schema versions and malformed records are rejected. There is no automatic V1-to-V2 migration.

The IndexedDB database version is independent of the document schema version. No database upgrade is required because the object-store key and storage layout remain unchanged.

## Isolation and limitations
Values are cloned at the repository boundary. Records remain on this browser/device. This feature does not provide cloud sync, cross-device transfer, or backup.
