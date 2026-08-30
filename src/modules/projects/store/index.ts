import { config } from '../../../config';
import { FsKnowledgeStore } from './fs.store';
import { KnowledgeStore } from './knowledge.store';
import { S3KnowledgeStore } from './s3.store';

export * from './knowledge.store';

let cached: KnowledgeStore | null = null;

/** The active knowledge store, selected by KNOWLEDGE_BACKEND (fs | s3). */
export function getKnowledgeStore(): KnowledgeStore {
  if (!cached) {
    cached = config.knowledgeBackend === 's3' ? new S3KnowledgeStore() : new FsKnowledgeStore();
  }
  return cached;
}
