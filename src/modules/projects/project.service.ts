import { BadRequestError, NotFoundError } from '../../common/errors';
import { config } from '../../config';
import {
  refreshDocCount,
  resolveSharedOwnerId,
  upsertProject,
  upsertProjectDoc,
} from './hub.metadata';
import { projectRepository } from './project.repository';
import { getKnowledgeStore, joinPath } from './store';
import {
  DocMeta,
  DocRawResponse,
  ProjectSummary,
  ProjectTreeResponse,
  TreeNode,
} from './project.types';

type ProjectRow = Awaited<ReturnType<typeof projectRepository.findProjectById>>;
type DocRow = Awaited<ReturnType<typeof projectRepository.listDocs>>[number];

const toProjectSummary = (p: NonNullable<ProjectRow>): ProjectSummary => ({
  id: p.id,
  slug: p.slug,
  name: p.name,
  description: p.description,
  docCount: p.docCount,
  updatedAt: p.updatedAt,
});

const toDocMeta = (d: DocRow): DocMeta => ({
  id: d.id,
  slug: d.slug,
  title: d.title,
  relPath: d.relPath,
  byteSize: d.byteSize,
  hasMermaid: d.hasMermaid,
  fileMtime: d.fileMtime,
  updatedAt: d.updatedAt,
});

// Build a nested dir/doc tree from flat relPaths (e.g. "guides/deploy.md").
const buildTree = (docs: DocRow[]): TreeNode[] => {
  const root: Extract<TreeNode, { type: 'dir' }> = { type: 'dir', name: '', path: '', children: [] };
  const dirs = new Map<string, Extract<TreeNode, { type: 'dir' }>>([['', root]]);

  const ensureDir = (dirPath: string): Extract<TreeNode, { type: 'dir' }> => {
    const existing = dirs.get(dirPath);
    if (existing) return existing;
    const parts = dirPath.split('/');
    const name = parts[parts.length - 1];
    const parent = ensureDir(parts.slice(0, -1).join('/'));
    const node: Extract<TreeNode, { type: 'dir' }> = { type: 'dir', name, path: dirPath, children: [] };
    parent.children.push(node);
    dirs.set(dirPath, node);
    return node;
  };

  for (const doc of docs) {
    const parts = doc.relPath.split('/');
    const parent = ensureDir(parts.slice(0, -1).join('/'));
    parent.children.push({ type: 'doc', name: parts[parts.length - 1], path: doc.relPath, doc: toDocMeta(doc) });
  }

  const rank = (node: TreeNode): number => {
    if (node.type === 'dir') return 0;
    return /^(index|readme)\.(md|markdown)$/i.test(node.name) ? 1 : 2;
  };

  const sortNodes = (nodes: TreeNode[]): void => {
    nodes.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
    for (const node of nodes) if (node.type === 'dir') sortNodes(node.children);
  };

  sortNodes(root.children);
  return root.children;
};

const MAX_DOC_BYTES = 1_000_000; // 1 MB per markdown doc

// Validate a user-supplied project name (a single path segment).
const cleanProjectName = (name: unknown): string => {
  const n = typeof name === 'string' ? name.trim() : '';
  if (!n) throw new BadRequestError('project is required.');
  if (n.includes('/') || n.includes('..') || n.startsWith('.')) {
    throw new BadRequestError('Invalid project name.');
  }
  return n;
};

// Validate a user-supplied doc path (POSIX, must be a markdown file).
const cleanRelPath = (relPath: unknown): string => {
  const p = (typeof relPath === 'string' ? relPath.trim() : '').replace(/^\/+/, '');
  if (!p) throw new BadRequestError('relPath is required.');
  if (p.split('/').some((s) => s === '..' || s === '' || s.startsWith('.'))) {
    throw new BadRequestError('Invalid document path.');
  }
  const lower = p.toLowerCase();
  if (!lower.endsWith('.md') && !lower.endsWith('.markdown')) {
    throw new BadRequestError('Only .md or .markdown files are allowed.');
  }
  return p;
};

// Where this user's uploads live + who owns the resulting rows.
const ownerContext = async (userId: string): Promise<{ ownerId: string; ownerFolder: string }> => {
  if (config.knowledgeScope === 'user') {
    // Canonical per-user folder is the (stable) user id. The server always
    // prepends this — a user can never write into another user's prefix.
    return { ownerId: userId, ownerFolder: userId };
  }
  return { ownerId: await resolveSharedOwnerId(config.knowledgeOwnerEmail), ownerFolder: '' };
};

const getProjectOr404 = async (
  projectId: string,
  userId: string,
): Promise<NonNullable<ProjectRow>> => {
  const project = await projectRepository.findProjectById(projectId);
  if (!project) throw new NotFoundError('Project not found.');
  // In 'user' scope, a project the user doesn't own is treated as not found
  // (don't leak that it exists). In 'shared' scope the hub is visible to all.
  if (config.knowledgeScope === 'user' && project.ownerId !== userId) {
    throw new NotFoundError('Project not found.');
  }
  return project;
};

export const projectService = {
  async listProjects(userId: string): Promise<ProjectSummary[]> {
    // 'user' scope → only the caller's projects; 'shared' scope → the whole hub.
    const projects =
      config.knowledgeScope === 'user'
        ? await projectRepository.listProjects(userId)
        : await projectRepository.listAllProjects();
    return projects.map(toProjectSummary);
  },

  async getProjectTree(projectId: string, userId: string): Promise<ProjectTreeResponse> {
    const project = await getProjectOr404(projectId, userId);
    const docs = await projectRepository.listDocs(projectId);
    return { project: toProjectSummary(project), tree: buildTree(docs) };
  },

  async getDoc(projectId: string, docId: string, userId: string): Promise<DocMeta> {
    await getProjectOr404(projectId, userId);
    const doc = await projectRepository.findDoc(projectId, docId);
    if (!doc) throw new NotFoundError('Document not found.');
    return toDocMeta(doc);
  },

  async getDocRaw(projectId: string, docId: string, userId: string): Promise<DocRawResponse> {
    const project = await getProjectOr404(projectId, userId);
    const doc = await projectRepository.findDoc(projectId, docId);
    if (!doc) throw new NotFoundError('Document not found.');

    let content: string;
    try {
      ({ content } = await getKnowledgeStore().readDoc(joinPath(project.rootPath, doc.relPath)));
    } catch {
      throw new NotFoundError('Document content could not be read from the knowledge store.');
    }

    return {
      id: doc.id,
      title: doc.title,
      relPath: doc.relPath,
      hash: doc.contentHash,
      hasMermaid: doc.hasMermaid,
      content,
    };
  },

  // Create or overwrite a markdown doc for the user: write to the store under
  // the user's own prefix, then upsert its metadata so it's instantly visible.
  async uploadDoc(
    userId: string,
    input: { project: unknown; relPath: unknown; content: unknown },
  ): Promise<DocMeta> {
    const project = cleanProjectName(input.project);
    const relPath = cleanRelPath(input.relPath);
    if (typeof input.content !== 'string') {
      throw new BadRequestError('content must be a string.');
    }
    const content = input.content;
    const byteSize = Buffer.byteLength(content, 'utf8');
    if (byteSize > MAX_DOC_BYTES) {
      throw new BadRequestError(`Document too large (max ${MAX_DOC_BYTES} bytes).`);
    }

    const { ownerId, ownerFolder } = await ownerContext(userId);
    const projectPath = joinPath(ownerFolder, project);
    const storePath = joinPath(projectPath, relPath);

    // Write content to the store (S3/fs) first, then mirror the metadata.
    await getKnowledgeStore().writeDoc(storePath, content);

    const projectRow = await upsertProject(ownerId, project, projectPath);
    const { doc } = await upsertProjectDoc(projectRow.id, relPath, content, byteSize, new Date());
    await refreshDocCount(projectRow.id);

    return toDocMeta(doc);
  },

  // Delete a user's doc from the store and prune its metadata row.
  async deleteDoc(projectId: string, docId: string, userId: string): Promise<void> {
    const project = await getProjectOr404(projectId, userId);
    const doc = await projectRepository.findDoc(projectId, docId);
    if (!doc) throw new NotFoundError('Document not found.');

    await getKnowledgeStore().deleteDoc(joinPath(project.rootPath, doc.relPath));
    await projectRepository.deleteDoc(doc.id);
    await refreshDocCount(projectId);
  },
};
