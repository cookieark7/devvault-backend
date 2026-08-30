// Knowledge storage abstraction. The knowledge hub mirrors *metadata* into the
// DB but reads markdown *content* from a backing store on demand. That store is
// either the local filesystem ('fs') or an S3 bucket ('s3'), chosen by
// KNOWLEDGE_BACKEND. Both sync and getDocRaw go through this interface.

/** A doc's content plus the metadata sync records (size + last-modified). */
export interface DocContent {
  content: string; // utf-8 text
  byteSize: number;
  mtime: Date;
}

export interface KnowledgeStore {
  /** Human-readable location, e.g. an absolute path or `s3://bucket/prefix`. */
  readonly location: string;

  /**
   * Verify the store is configured and reachable. Throws with an actionable
   * message otherwise (so sync can report it instead of crashing).
   */
  ensureAvailable(): Promise<void>;

  /**
   * Immediate child "directories" under `prefix` (POSIX, relative to the store
   * root). Pass '' for the top level. Excludes dot-prefixed names.
   */
  listDirs(prefix: string): Promise<string[]>;

  /** Markdown files under `prefix` (recursive), POSIX-relative to `prefix`. */
  listMarkdown(prefix: string): Promise<string[]>;

  /** Read a single doc's content + metadata by path relative to the store root. */
  readDoc(relPath: string): Promise<DocContent>;

  /** Create or overwrite a doc at `relPath` (relative to the store root). */
  writeDoc(relPath: string, content: string): Promise<void>;

  /** Delete a doc at `relPath`. No-op if it doesn't exist. */
  deleteDoc(relPath: string): Promise<void>;
}

/** Join POSIX path segments, dropping empties (so '' means the root). */
export function joinPath(...parts: string[]): string {
  return parts.filter((p) => p !== '').join('/');
}

export const MD_EXTENSIONS = new Set(['.md', '.markdown']);

/** True if a POSIX relPath is a markdown file with no dot-prefixed segment. */
export function isVisibleMarkdown(relPath: string): boolean {
  const segments = relPath.split('/');
  if (segments.some((s) => s.startsWith('.'))) return false;
  const name = segments[segments.length - 1] ?? '';
  const dot = name.lastIndexOf('.');
  const ext = dot >= 0 ? name.slice(dot).toLowerCase() : '';
  return MD_EXTENSIONS.has(ext);
}

/** Reject relative paths that try to escape their project root. */
export function assertSafeRelPath(relPath: string): void {
  if (relPath.split('/').some((s) => s === '..') || relPath.startsWith('/')) {
    throw new Error(`Unsafe document path: ${relPath}`);
  }
}
