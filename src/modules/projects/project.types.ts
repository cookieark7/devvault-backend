export interface DocMeta {
  id: string;
  slug: string;
  title: string;
  relPath: string;
  byteSize: number;
  hasMermaid: boolean;
  fileMtime: Date;
  updatedAt: Date;
}

export interface ProjectSummary {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  docCount: number;
  updatedAt: Date;
}

export type TreeNode =
  | { type: 'dir'; name: string; path: string; children: TreeNode[] }
  | { type: 'doc'; name: string; path: string; doc: DocMeta };

export interface ProjectTreeResponse {
  project: ProjectSummary;
  tree: TreeNode[];
}

export interface DocRawResponse {
  id: string;
  title: string;
  relPath: string;
  hash: string;
  hasMermaid: boolean;
  content: string;
}

export interface SyncProjectResult {
  slug: string;
  name: string;
  added: number;
  updated: number;
  removed: number;
  docCount: number;
}

export interface SyncSummary {
  ok: boolean;
  message?: string;
  root?: string;
  ownerId?: string;
  projects: SyncProjectResult[];
  removedProjects: number;
}
