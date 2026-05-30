const CURSOR_PREFIX = "cursor_";

interface PaginationParams {
  cursor?: string;
  limit: number;
}

interface PaginationResult<T> {
  items: T[];
  cursor: string | null;
  hasMore: boolean;
}

export function parsePagination(query: { cursor?: string; limit?: string }): PaginationParams {
  return {
    cursor: query.cursor,
    limit: Math.min(Math.max(parseInt(query.limit || "20", 10), 1), 100),
  };
}

export function encodeCursor(id: string): string {
  return Buffer.from(`${CURSOR_PREFIX}${id}`).toString("base64url");
}

export function decodeCursor(cursor: string): string | null {
  try {
    const decoded = Buffer.from(cursor, "base64url").toString("utf-8");
    if (!decoded.startsWith(CURSOR_PREFIX)) return null;
    return decoded.slice(CURSOR_PREFIX.length);
  } catch {
    return null;
  }
}

export async function paginate<T>(
  fetchMore: (cursorId: string, limit: number) => Promise<T[]>,
  params: PaginationParams
): Promise<PaginationResult<T>> {
  const cursorId = params.cursor ? decodeCursor(params.cursor) : null;
  const items = await fetchMore(cursorId || "", params.limit + 1);
  const hasMore = items.length > params.limit;
  if (hasMore) items.pop();
  const nextCursor = hasMore && items.length > 0
    ? encodeCursor((items[items.length - 1] as any).id)
    : null;
  return { items, cursor: nextCursor, hasMore };
}
