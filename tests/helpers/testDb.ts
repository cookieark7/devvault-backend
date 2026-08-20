import { prisma } from '../../src/config/database';

export { prisma };

/** Wipe every table between tests. TRUNCATE ... CASCADE handles FK order. */
export async function truncateAll(): Promise<void> {
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE
       resource_embeddings, project_docs, projects, comments, stars,
       snippet_tags, bookmark_tags, note_tags, command_tags, prompt_tags,
       snippets, bookmarks, notes, commands, prompts, tags, collections,
       api_keys, refresh_tokens, users
     RESTART IDENTITY CASCADE`,
  );
}
