// Shared knowledge-hub metadata helpers, used by BOTH the sync path (mirror an
// existing store) and the upload path (a user writing a doc through the API), so
// a ProjectDoc row is derived identically no matter how the content arrived.

import { createHash } from 'node:crypto';
import { ProjectDoc } from '@prisma/client';
import matter from 'gray-matter';
import { prisma } from '../../config/database';

const MERMAID_FENCE = /```mermaid/i;

export const slugify = (value: string): string =>
  value
    .toLowerCase()
    .trim()
    .replace(/\.(md|markdown)$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'untitled';

export const humanize = (name: string): string =>
  name
    .replace(/\.(md|markdown)$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const basename = (relPath: string): string => relPath.split('/').pop() ?? relPath;

const extractTitle = (raw: string, data: Record<string, unknown>, relPath: string): string => {
  if (typeof data.title === 'string' && data.title.trim()) return data.title.trim();
  const heading = raw.match(/^\s{0,3}#\s+(.+?)\s*$/m);
  if (heading) return heading[1].trim();
  return humanize(basename(relPath));
};

export interface ComputedDocMeta {
  title: string;
  hash: string;
  hasMermaid: boolean;
  docSlug: string;
}

/** Derive a doc's metadata (title, hash, mermaid flag, slug) from its content. */
export function computeDocMeta(content: string, relPath: string): ComputedDocMeta {
  const hash = createHash('sha256').update(content).digest('hex');
  const { data } = matter(content);
  return {
    title: extractTitle(content, data as Record<string, unknown>, relPath),
    hash,
    hasMermaid: MERMAID_FENCE.test(content),
    docSlug: slugify(relPath),
  };
}

/** Upsert the Project row for an owner. `projectPath` is the store-root path. */
export function upsertProject(ownerId: string, projectName: string, projectPath: string) {
  const slug = slugify(projectName);
  return prisma.project.upsert({
    where: { ownerId_slug: { ownerId, slug } },
    create: { ownerId, slug, name: humanize(projectName), rootPath: projectPath },
    update: { name: humanize(projectName), rootPath: projectPath },
  });
}

export type DocUpsertOutcome = 'added' | 'updated' | 'unchanged';

/** Create or update a single ProjectDoc row from its content. */
export async function upsertProjectDoc(
  projectId: string,
  relPath: string,
  content: string,
  byteSize: number,
  mtime: Date,
): Promise<{ doc: ProjectDoc; outcome: DocUpsertOutcome }> {
  const { title, hash, hasMermaid, docSlug } = computeDocMeta(content, relPath);

  const existing = await prisma.projectDoc.findUnique({
    where: { projectId_relPath: { projectId, relPath } },
  });

  if (!existing) {
    const doc = await prisma.projectDoc.create({
      data: {
        projectId,
        slug: docSlug,
        title,
        relPath,
        contentHash: hash,
        byteSize,
        hasMermaid,
        fileMtime: mtime,
      },
    });
    return { doc, outcome: 'added' };
  }

  if (existing.contentHash !== hash || existing.title !== title) {
    const doc = await prisma.projectDoc.update({
      where: { id: existing.id },
      data: { title, slug: docSlug, contentHash: hash, byteSize, hasMermaid, fileMtime: mtime },
    });
    return { doc, outcome: 'updated' };
  }

  return { doc: existing, outcome: 'unchanged' };
}

/** Recompute and persist a project's docCount. */
export async function refreshDocCount(projectId: string): Promise<number> {
  const docCount = await prisma.projectDoc.count({ where: { projectId } });
  await prisma.project.update({ where: { id: projectId }, data: { docCount } });
  return docCount;
}

/** Shared-scope owner resolution (KNOWLEDGE_OWNER_EMAIL → first admin → first user). */
export async function resolveSharedOwnerId(ownerEmail?: string): Promise<string> {
  if (ownerEmail) {
    const user = await prisma.user.findUnique({ where: { email: ownerEmail } });
    if (user) return user.id;
    console.warn(`[hub] KNOWLEDGE_OWNER_EMAIL "${ownerEmail}" not found; falling back.`);
  }
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, orderBy: { createdAt: 'asc' } });
  if (admin) return admin.id;
  const first = await prisma.user.findFirst({ orderBy: { createdAt: 'asc' } });
  if (!first) throw new Error('No users exist — create a user before syncing the knowledge hub.');
  return first.id;
}
