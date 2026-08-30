// Knowledge sync: enumerate projects/docs from the configured store (filesystem
// or S3) and mirror their metadata into the DB. The .md files remain the source
// of truth; content is never stored here — only title, hash, size, mtime, etc.
//
// Two scopes (KNOWLEDGE_SCOPE):
//   - 'shared': one hub visible to all users; layout <project>/<doc>.md.
//   - 'user':   each user's docs live under an <owner>/ folder (matched to a
//     user by id or email); layout <owner>/<project>/<doc>.md.

import { config } from '../../config';
import { prisma } from '../../config/database';
import {
  refreshDocCount,
  resolveSharedOwnerId,
  upsertProject,
  upsertProjectDoc,
} from './hub.metadata';
import { SyncProjectResult, SyncSummary } from './project.types';
import { KnowledgeStore, getKnowledgeStore, joinPath } from './store';

// Per-user scope: a top-level folder names a user by id or email.
const resolveUserByFolder = (folder: string) =>
  prisma.user.findFirst({ where: { OR: [{ id: folder }, { email: folder }] } });

let syncing = false;

// Sync one project directory. `projectPath` is the full path from the store
// root to the project (e.g. "<owner>/<project>" in user scope); `projectName`
// is the last segment, used for the display name/slug.
const syncProject = async (
  ownerId: string,
  projectPath: string,
  projectName: string,
  store: KnowledgeStore,
): Promise<SyncProjectResult> => {
  const project = await upsertProject(ownerId, projectName, projectPath);

  const relPaths = await store.listMarkdown(projectPath);

  let added = 0;
  let updated = 0;
  const seen = new Set<string>();

  for (const relPath of relPaths) {
    seen.add(relPath);
    const { content, byteSize, mtime } = await store.readDoc(joinPath(projectPath, relPath));
    const { outcome } = await upsertProjectDoc(project.id, relPath, content, byteSize, mtime);
    if (outcome === 'added') added += 1;
    else if (outcome === 'updated') updated += 1;
  }

  // Prune docs whose files are gone.
  const removed = await prisma.projectDoc.deleteMany({
    where: { projectId: project.id, relPath: { notIn: [...seen] } },
  });

  const docCount = await refreshDocCount(project.id);

  return { slug: project.slug, name: project.name, added, updated, removed: removed.count, docCount };
};

// Sync every project directly under `basePath` for a single owner, then prune
// that owner's projects whose directories disappeared.
const syncOwner = async (
  ownerId: string,
  basePath: string,
  store: KnowledgeStore,
): Promise<{ projects: SyncProjectResult[]; removedProjects: number }> => {
  const projectDirs = await store.listDirs(basePath);
  const seenSlugs = new Set<string>();
  const projects: SyncProjectResult[] = [];

  for (const projectName of projectDirs) {
    const result = await syncProject(ownerId, joinPath(basePath, projectName), projectName, store);
    seenSlugs.add(result.slug);
    projects.push(result);
  }

  const removed = await prisma.project.deleteMany({
    where: { ownerId, slug: { notIn: [...seenSlugs] } },
  });

  return { projects, removedProjects: removed.count };
};

export const syncService = {
  /**
   * @param options.ownerUserId  In 'user' scope, restrict the sync to this
   * user's folder (used when a user triggers their own sync). Omit to sync all
   * users (boot sync). Ignored in 'shared' scope.
   */
  async sync(options: { ownerUserId?: string } = {}): Promise<SyncSummary> {
    if (syncing) {
      return { ok: false, message: 'A sync is already in progress.', projects: [], removedProjects: 0 };
    }
    syncing = true;
    try {
      const store = getKnowledgeStore();

      try {
        await store.ensureAvailable();
      } catch (err) {
        return { ok: false, message: (err as Error).message, projects: [], removedProjects: 0 };
      }

      if (config.knowledgeScope === 'user') {
        return await this.syncPerUser(store, options.ownerUserId);
      }

      // Shared scope: one hub under the store root, owned by a single user.
      const ownerId = await resolveSharedOwnerId(config.knowledgeOwnerEmail);
      const { projects, removedProjects } = await syncOwner(ownerId, '', store);
      return { ok: true, root: store.location, ownerId, projects, removedProjects };
    } finally {
      syncing = false;
    }
  },

  async syncPerUser(store: KnowledgeStore, ownerUserId?: string): Promise<SyncSummary> {
    const folders = await store.listDirs('');
    const projects: SyncProjectResult[] = [];
    let removedProjects = 0;
    let matchedOwner = false;

    for (const folder of folders) {
      const user = await resolveUserByFolder(folder);
      if (!user) {
        console.warn(`[hub] S3 folder "${folder}" does not match any user (by id or email); skipping.`);
        continue;
      }
      // Scoped sync: only touch the requesting user's folder.
      if (ownerUserId && user.id !== ownerUserId) continue;

      matchedOwner = true;
      const result = await syncOwner(user.id, folder, store);
      projects.push(...result.projects);
      removedProjects += result.removedProjects;
    }

    if (ownerUserId && !matchedOwner) {
      // The user has no folder yet — do NOT prune their existing docs.
      return {
        ok: true,
        root: store.location,
        ownerId: ownerUserId,
        message: 'No knowledge folder found for this user; nothing to sync.',
        projects: [],
        removedProjects: 0,
      };
    }

    return { ok: true, root: store.location, ownerId: ownerUserId, projects, removedProjects };
  },
};
