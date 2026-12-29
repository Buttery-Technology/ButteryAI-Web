export const LIST_PAGE_SIZE = 50;

export function mergeByID<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  const seen = new Set(current.map((item) => item.id));
  const out = [...current];
  for (const item of incoming) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

export function removeByID<T extends { id: string }>(items: T[], id: string): T[] {
  return items.filter((item) => item.id !== id);
}

export function replaceByID<T extends { id: string }>(items: T[], next: T): T[] {
  return items.map((item) => (item.id === next.id ? next : item));
}

export function hasMore(loaded: number, total: number): boolean {
  return total > loaded;
}

export function reloadLimit(loaded: number, pageSize: number = LIST_PAGE_SIZE, max: number = 200): number {
  return Math.min(max, Math.max(pageSize, loaded));
}
