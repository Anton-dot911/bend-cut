import type { ToolingItem, ToolingKind } from "./tooling-item";

export const TOOLING_CATALOG_UPDATED_EVENT = "bend-cut:tooling-catalog-updated";

export type ToolingReferenceResolution =
  | { status: "empty" }
  | { status: "missing" }
  | { status: "wrong-kind"; item: ToolingItem }
  | { status: "found"; item: ToolingItem };

/** Resolves a profile reference without changing its stored identifier. */
export function resolveToolingReference(id: string, expectedKind: ToolingKind, catalog: ToolingItem[]): ToolingReferenceResolution {
  if (!id.trim()) return { status: "empty" };
  const item = catalog.find(candidate => candidate.id === id);
  if (!item) return { status: "missing" };
  if (item.kind !== expectedKind) return { status: "wrong-kind", item };
  return { status: "found", item };
}
