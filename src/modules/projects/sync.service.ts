// Filesystem sync: walk KNOWLEDGE_ROOT and mirror project/doc metadata into the
// DB. The .md files remain the source of truth; content is never stored here.

import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { config } from '../../config';
import { prisma } from '../../config/database';
import { SyncProjectResult, SyncSummary } from './project.types';

const MD_EXTENSIONS = new Set(['.md', '.markdown']);
const MERMAID_FENCE = /```mermaid/i;

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .trim()
    .replace(/\.(md|markdown)$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'untitled';

const humanize = (name: string): string =>
  name
    .replace(/\.(md|markdown)$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const extractTitle = (raw: string, data: Record<string, unknown>, relPath: string): string => {
  if (typeof data.title === 'string' && data.title.trim()) return data.title.trim();
  const heading = raw.match(/^\s{0,3}#\s+(.+?)\s*$/m);
  if (heading) return heading[1].trim();
  return humanize(path.basename(relPath));
};

// Resolve which user owns synced projects.
const resolveOwnerId = async (): Promise<string> => {
  if (config.knowledgeOwnerEmail) {
    const user = await prisma.user.findUnique({ where: { email: config.knowledgeOwnerEmail } });
    if (user) return user.id;
    console.warn(`[hub] KNOWLEDGE_OWNER_EMAIL "${config.knowledgeOwnerEmail}" not found; falling back.`);
  }
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, orderBy: { createdAt: 'asc' } });
  if (admin) return admin.id;
  const first = await prisma.user.findFirst({ orderBy: { createdAt: 'asc' } });
  if (!first) throw new Error('No users exist — create a user before syncing the knowledge hub.');
  return first.id;
};

// Recursively collect markdown file paths (relative to baseDir, POSIX-separated).
const walkMarkdown = async (dir: string, baseDir: string, out: string[]): Promise<void> => {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walkMarkdown(full, baseDir, out);
    } else if (entry.isFile() && MD_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      out.push(path.relative(baseDir, full).split(path.sep).join('/'));
    }
  }
};

let syncing = false;

const syncProject = async (
  ownerId: string,
  projectDirName: string,
  projectAbs: string,
): Promise<SyncProjectResult> => {
  const slug = slugify(projectDirName);
  const name = humanize(projectDirName);

  const project = await prisma.project.upsert({
    where: { ownerId_slug: { ownerId, slug } },
    create: { ownerId, slug, name, rootPath: projectDirName },
    update: { name, rootPath: projectDirName },
  });

  const relPaths: string[] = [];
  await walkMarkdown(projectAbs, projectAbs, relPaths);

  let added = 0;
  let updated = 0;
  const seen = new Set<string>();

  for (const relPath of relPaths) {
    seen.add(relPath);
    const abs = path.join(projectAbs, relPath);
    const [stat, buffer] = await Promise.all([fs.stat(abs), fs.readFile(abs)]);
    const raw = buffer.toString('utf8');
    const hash = createHash('sha256').update(buffer).digest('hex');
    const { data } = matter(raw);
    const title = extractTitle(raw, data as Record<string, unknown>, relPath);
    const hasMermaid = MERMAID_FENCE.test(raw);
    const docSlug = slugify(relPath);

    const existing = await prisma.projectDoc.findUnique({
      where: { projectId_relPath: { projectId: project.id, relPath } },
    });

    if (!existing) {
      await prisma.projectDoc.create({
        data: {
          projectId: project.id,
          slug: docSlug,
          title,
          relPath,
          contentHash: hash,
          byteSize: stat.size,
          hasMermaid,
          fileMtime: stat.mtime,
        },
      });
      added += 1;
    } else if (existing.contentHash !== hash || existing.title !== title) {
      await prisma.projectDoc.update({
        where: { id: existing.id },
        data: { title, slug: docSlug, contentHash: hash, byteSize: stat.size, hasMermaid, fileMtime: stat.mtime },
      });
      updated += 1;
    }
  }

  // Prune docs whose files are gone.
  const removed = await prisma.projectDoc.deleteMany({
    where: { projectId: project.id, relPath: { notIn: [...seen] } },
  });

  const docCount = await prisma.projectDoc.count({ where: { projectId: project.id } });
  await prisma.project.update({ where: { id: project.id }, data: { docCount } });

  return { slug, name, added, updated, removed: removed.count, docCount };
};

export const syncService = {
  async sync(): Promise<SyncSummary> {
    if (syncing) {
      return { ok: false, message: 'A sync is already in progress.', projects: [], removedProjects: 0 };
    }
    syncing = true;
    try {
      const root = path.resolve(config.knowledgeRoot);

      let rootStat;
      try {
        rootStat = await fs.stat(root);
      } catch {
        return { ok: false, message: `KNOWLEDGE_ROOT not found: ${root}`, projects: [], removedProjects: 0 };
      }
      if (!rootStat.isDirectory()) {
        return { ok: false, message: `KNOWLEDGE_ROOT is not a directory: ${root}`, projects: [], removedProjects: 0 };
      }

      const ownerId = await resolveOwnerId();

      const topEntries = await fs.readdir(root, { withFileTypes: true });
      const projectDirs = topEntries.filter((e) => e.isDirectory() && !e.name.startsWith('.'));

      const seenSlugs = new Set<string>();
      const projects: SyncProjectResult[] = [];
      for (const dirent of projectDirs) {
        const result = await syncProject(ownerId, dirent.name, path.join(root, dirent.name));
        seenSlugs.add(result.slug);
        projects.push(result);
      }

      // Prune projects whose directories disappeared.
      const removedProjects = await prisma.project.deleteMany({
        where: { ownerId, slug: { notIn: [...seenSlugs] } },
      });

      return { ok: true, root, ownerId, projects, removedProjects: removedProjects.count };
    } finally {
      syncing = false;
    }
  },
};
