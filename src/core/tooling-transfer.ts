import { validateToolingItem, type ToolingItem } from "./tooling-item";

export const TOOLING_TRANSFER_FORMAT = "bend-cut-tooling";
export const TOOLING_TRANSFER_VERSION = 1;

export interface ToolingExport {
  format: typeof TOOLING_TRANSFER_FORMAT;
  version: typeof TOOLING_TRANSFER_VERSION;
  exportedAt: string;
  items: ToolingItem[];
}

export function createToolingExport(items: ToolingItem[], exportedAt = new Date().toISOString()): ToolingExport {
  const ids = new Set<string>();
  for (const item of items) {
    const validation = validateToolingItem(item);
    if (!validation.valid) throw new Error(`Cannot export invalid tooling "${item.id}": ${validation.errors.join("; ")}`);
    if (ids.has(item.id)) throw new Error(`Duplicate tooling ID "${item.id}" in export data`);
    ids.add(item.id);
  }
  if (!Number.isFinite(Date.parse(exportedAt))) throw new Error("Export date must be valid");
  return { format: TOOLING_TRANSFER_FORMAT, version: TOOLING_TRANSFER_VERSION, exportedAt, items: items.map(item => structuredClone(item)) };
}

/** Parse and validate every item before any storage write is attempted. */
export function parseToolingImport(json: string): { items: ToolingItem[]; exportedAt: string } {
  let value: unknown;
  try { value = JSON.parse(json); } catch { throw new Error("File is not valid JSON"); }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Import file must contain a JSON object");
  const data = value as Record<string, unknown>;
  if (data.format !== TOOLING_TRANSFER_FORMAT) throw new Error("This is not a Bend-Cut tooling export");
  if (data.version !== TOOLING_TRANSFER_VERSION) throw new Error(`Unsupported tooling export version: ${String(data.version)}`);
  if (typeof data.exportedAt !== "string" || !Number.isFinite(Date.parse(data.exportedAt))) throw new Error("Export date is missing or invalid");
  if (!Array.isArray(data.items)) throw new Error("Export file must contain an items array");
  const ids = new Set<string>();
  const items: ToolingItem[] = [];
  for (const [index, value] of data.items.entries()) {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`Tooling item at index ${index} must be an object`);
    const item = value as ToolingItem;
    const validation = validateToolingItem(item);
    if (!validation.valid) throw new Error(`Tooling item at index ${index} is invalid: ${validation.errors.join("; ")}`);
    if (ids.has(item.id)) throw new Error(`Duplicate tooling ID "${item.id}" in import file`);
    ids.add(item.id);
    items.push(structuredClone(item));
  }
  return { items, exportedAt: data.exportedAt };
}
