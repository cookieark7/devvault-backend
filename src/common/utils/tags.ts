import { prisma } from '../../config/database';
import { BadRequestError } from '../errors';

/** Flat tag shape returned to clients on every resource response. */
export type TagSummary = {
  id: string;
  name: string;
  color: string | null;
};

type TagJoinRow = { tag: TagSummary };
type WithTagJoins = { tags?: TagJoinRow[] | null };

/**
 * Prisma select fragment for a resource's `tags` join relation. Spread into a
 * resource's `select` as `tags: tagRelationSelect` to hydrate the linked tags.
 * The resulting rows are shaped `{ tag: TagSummary }[]`; flatten them with
 * {@link flattenTags} before returning to clients.
 */
export const tagRelationSelect = {
  select: { tag: { select: { id: true, name: true, color: true } } },
} as const;

/** Flatten a resource's `tags: [{ tag }]` join rows into a flat `TagSummary[]`. */
export function flattenTags<T extends WithTagJoins>(
  row: T,
): Omit<T, 'tags'> & { tags: TagSummary[] } {
  const { tags, ...rest } = row;
  return { ...(rest as Omit<T, 'tags'>), tags: (tags ?? []).map((t) => t.tag) };
}

/** Flatten a list of resources' tag join rows. See {@link flattenTags}. */
export function flattenTagsList<T extends WithTagJoins>(rows: T[]) {
  return rows.map((row) => flattenTags(row));
}

/**
 * Validate that every provided tag id belongs to the acting user, then build
 * the nested Prisma `create` payload that links those tags to a resource.
 *
 * Connecting by client-supplied id is only safe once ownership is verified —
 * otherwise a user could attach another user's tag. Throws BadRequestError if
 * any id is unknown or not owned by the user. Duplicates and blanks are ignored.
 */
export async function buildTagLinks(
  tagIds: string[] | undefined,
  actorUserId: string,
): Promise<{ tag: { connect: { id: string } } }[]> {
  const ids = Array.from(
    new Set((tagIds ?? []).map((id) => id.trim()).filter(Boolean)),
  );
  if (ids.length === 0) return [];

  const owned = await prisma.tag.findMany({
    where: { id: { in: ids }, userId: actorUserId },
    select: { id: true },
  });

  if (owned.length !== ids.length) {
    const ownedSet = new Set(owned.map((t) => t.id));
    const invalid = ids.filter((id) => !ownedSet.has(id));
    throw new BadRequestError(`Unknown or unauthorized tag id(s): ${invalid.join(', ')}`);
  }

  return ids.map((id) => ({ tag: { connect: { id } } }));
}
