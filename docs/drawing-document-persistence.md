# Drawing Document Persistence

## Scope
Drawing Document Persistence V1 stores canonical `DrawingDocument` records in browser-local IndexedDB, independently from process-profile and tooling databases.

- Database: `bend-cut-drawing-documents`
- Object store: `drawing-documents`
- Key: document `id`
- IndexedDB database version: 1

## Repository contract
`createIndexedDbDrawingDocumentRepository()` provides:
- `save(document)`: validate, clone, and write (upsert by ID).
- `get(id)`: read and validate; return `undefined` if absent.
- `list()`: validate all records and return them sorted by ID.
- `delete(id)`: delete by ID.

Values are cloned at the repository boundary. Caller mutations after save or read do not mutate stored records.

## Validation and schema policy
Documents are validated before writes and after reads. Unsupported `DrawingDocument.schemaVersion` values and malformed records are rejected. V1 does not silently repair, coerce, or migrate document content.

The IndexedDB database version is separate from the document schema version. Future structural database changes require an explicit IndexedDB upgrade. Future document schema changes require deliberate migration logic and tests.

## Isolation and limitations
The drawing database is separate from existing process-profile and tooling databases. Records remain on this browser/device. This feature does not provide cloud sync, cross-device transfer, or backup. No user-facing document manager is included yet.

## Tests
The repository validation boundary is tested with an in-memory adapter for CRUD, invalid writes, corrupted persisted records, unsupported schema versions, and clone isolation. The production adapter uses native IndexedDB transactions.
