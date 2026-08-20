import { promises as fs } from 'node:fs';
import path from 'node:path';
import { AppError, NotFoundError } from '../../common/errors';
import { config } from '../../config';
import { projectRepository } from './project.repository';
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

// Resolve a doc's absolute path, guaranteeing it stays inside KNOWLEDGE_ROOT
// (defends against traversal / symlink escapes).
const resolveDocPath = async (project: NonNullable<ProjectRow>, doc: DocRow): Promise<string> => {
  const root = path.resolve(config.knowledgeRoot);
  const target = path.resolve(root, project.rootPath, doc.relPath);

  const rel = path.relative(root, target);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new AppError('Refusing to read a path outside KNOWLEDGE_ROOT.', 403);
  }

  const [realTarget, realRoot] = await Promise.all([
    fs.realpath(target).catch(() => {
      throw new NotFoundError('Document file not found on disk.');
    }),
    fs.realpath(root),
  ]);
  if (realTarget !== realRoot && !realTarget.startsWith(realRoot + path.sep)) {
    throw new AppError('Refusing to read a path outside KNOWLEDGE_ROOT.', 403);
  }
  return realTarget;
};

const getProjectOr404 = async (projectId: string): Promise<NonNullable<ProjectRow>> => {
  const project = await projectRepository.findProjectById(projectId);
  if (!project) throw new NotFoundError('Project not found.');
  return project;
};

export const projectService = {
  async listProjects(): Promise<ProjectSummary[]> {
    const projects = await projectRepository.listProjects();
    return projects.map(toProjectSummary);
  },

  async getProjectTree(projectId: string): Promise<ProjectTreeResponse> {
    const project = await getProjectOr404(projectId);
    const docs = await projectRepository.listDocs(projectId);
    return { project: toProjectSummary(project), tree: buildTree(docs) };
  },

  async getDoc(projectId: string, docId: string): Promise<DocMeta> {
    await getProjectOr404(projectId);
    const doc = await projectRepository.findDoc(projectId, docId);
    if (!doc) throw new NotFoundError('Document not found.');
    return toDocMeta(doc);
  },

  async getDocRaw(projectId: string, docId: string): Promise<DocRawResponse> {
    const project = await getProjectOr404(projectId);
    const doc = await projectRepository.findDoc(projectId, docId);
    if (!doc) throw new NotFoundError('Document not found.');

    const abs = await resolveDocPath(project, doc);
    const content = await fs.readFile(abs, 'utf8');

    return {
      id: doc.id,
      title: doc.title,
      relPath: doc.relPath,
      hash: doc.contentHash,
      hasMermaid: doc.hasMermaid,
      content,
    };
  },
};
