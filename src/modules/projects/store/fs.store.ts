// Filesystem-backed knowledge store: reads markdown from KNOWLEDGE_ROOT. All
// paths are POSIX and relative to that root, so the sync service can compose
// <owner>/<project>/<doc> segments the same way it does for S3.

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { config } from '../../../config';
import {
  DocContent,
  KnowledgeStore,
  assertSafeRelPath,
  isVisibleMarkdown,
} from './knowledge.store';

export class FsKnowledgeStore implements KnowledgeStore {
  private readonly root = path.resolve(config.knowledgeRoot);

  get location(): string {
    return this.root;
  }

  async ensureAvailable(): Promise<void> {
    let stat;
    try {
      stat = await fs.stat(this.root);
    } catch {
      throw new Error(`KNOWLEDGE_ROOT not found: ${this.root}`);
    }
    if (!stat.isDirectory()) {
      throw new Error(`KNOWLEDGE_ROOT is not a directory: ${this.root}`);
    }
  }

  async listDirs(prefix: string): Promise<string[]> {
    const dir = prefix ? path.join(this.root, prefix) : this.root;
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return [];
    }
    return entries
      .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
      .map((e) => e.name);
  }

  async listMarkdown(prefix: string): Promise<string[]> {
    const base = prefix ? path.join(this.root, prefix) : this.root;
    const out: string[] = [];
    await this.walk(base, base, out);
    return out;
  }

  private async walk(dir: string, baseDir: string, out: string[]): Promise<void> {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await this.walk(full, baseDir, out);
      } else if (entry.isFile()) {
        const relPath = path.relative(baseDir, full).split(path.sep).join('/');
        if (isVisibleMarkdown(relPath)) out.push(relPath);
      }
    }
  }

  async readDoc(relPath: string): Promise<DocContent> {
    assertSafeRelPath(relPath);
    const target = path.resolve(this.root, relPath);

    // Defend against traversal / symlink escapes outside the root.
    const rel = path.relative(this.root, target);
    if (rel.startsWith('..') || path.isAbsolute(rel)) {
      throw new Error('Refusing to read a path outside KNOWLEDGE_ROOT.');
    }

    const [stat, buffer] = await Promise.all([fs.stat(target), fs.readFile(target)]);
    return {
      content: buffer.toString('utf8'),
      byteSize: stat.size,
      mtime: stat.mtime,
    };
  }

  private resolveInsideRoot(relPath: string): string {
    assertSafeRelPath(relPath);
    const target = path.resolve(this.root, relPath);
    const rel = path.relative(this.root, target);
    if (rel.startsWith('..') || path.isAbsolute(rel)) {
      throw new Error('Refusing to write a path outside KNOWLEDGE_ROOT.');
    }
    return target;
  }

  async writeDoc(relPath: string, content: string): Promise<void> {
    const target = this.resolveInsideRoot(relPath);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content, 'utf8');
  }

  async deleteDoc(relPath: string): Promise<void> {
    const target = this.resolveInsideRoot(relPath);
    await fs.rm(target, { force: true });
  }
}
