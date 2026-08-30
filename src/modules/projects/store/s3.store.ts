// S3-backed knowledge store. All paths are POSIX and relative to the bucket's
// configured prefix, so the sync service composes <owner>/<project>/<doc> the
// same way for both fs and s3 backends.
//
//   s3://<bucket>/<prefix>/<owner>/<project>/<...>/<doc>.md   (per-user scope)
//   s3://<bucket>/<prefix>/<project>/<...>/<doc>.md           (shared scope)
//
// Region + credentials resolve from the environment or the EC2 instance role;
// never hard-code keys. Keep the bucket private — content is served through the
// authenticated API, not public S3 URLs.

import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { config } from '../../../config';
import {
  DocContent,
  KnowledgeStore,
  assertSafeRelPath,
  isVisibleMarkdown,
} from './knowledge.store';

// Normalize a prefix to either '' or 'something/'.
const asFolder = (raw: string): string => {
  const trimmed = raw.replace(/^\/+/, '').replace(/\/+$/, '');
  return trimmed ? `${trimmed}/` : '';
};

export class S3KnowledgeStore implements KnowledgeStore {
  private readonly bucket: string;
  private readonly base: string;
  private readonly client: S3Client;

  constructor() {
    if (!config.knowledgeS3Bucket) {
      throw new Error('KNOWLEDGE_S3_BUCKET is not set but KNOWLEDGE_BACKEND=s3.');
    }
    this.bucket = config.knowledgeS3Bucket;
    this.base = asFolder(config.knowledgeS3Prefix);
    // Region omitted → the SDK resolves it from AWS_REGION or instance metadata.
    this.client = new S3Client(config.awsRegion ? { region: config.awsRegion } : {});
  }

  get location(): string {
    return `s3://${this.bucket}/${this.base}`;
  }

  private key(relPath: string): string {
    return `${this.base}${relPath}`;
  }

  async ensureAvailable(): Promise<void> {
    try {
      await this.client.send(
        new ListObjectsV2Command({ Bucket: this.bucket, Prefix: this.base, MaxKeys: 1 }),
      );
    } catch (err) {
      throw new Error(
        `Cannot access ${this.location}: ${(err as Error).message}. ` +
          'Check the bucket name, region (AWS_REGION), and that credentials / the ' +
          'EC2 instance role grant s3:ListBucket + s3:GetObject.',
      );
    }
  }

  async listDirs(prefix: string): Promise<string[]> {
    const listPrefix = this.key(asFolder(prefix));
    const dirs: string[] = [];
    let token: string | undefined;

    do {
      const res = await this.client.send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          Prefix: listPrefix,
          Delimiter: '/',
          ContinuationToken: token,
        }),
      );
      for (const cp of res.CommonPrefixes ?? []) {
        if (!cp.Prefix) continue;
        const name = cp.Prefix.slice(listPrefix.length).replace(/\/$/, '');
        if (name && !name.startsWith('.')) dirs.push(name);
      }
      token = res.IsTruncated ? res.NextContinuationToken : undefined;
    } while (token);

    return dirs;
  }

  async listMarkdown(prefix: string): Promise<string[]> {
    const base = this.key(asFolder(prefix));
    const out: string[] = [];
    let token: string | undefined;

    do {
      const res = await this.client.send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          Prefix: base,
          ContinuationToken: token,
        }),
      );
      for (const obj of res.Contents ?? []) {
        const key = obj.Key;
        if (!key || key.endsWith('/')) continue; // skip folder markers
        const relPath = key.slice(base.length);
        if (relPath && isVisibleMarkdown(relPath)) out.push(relPath);
      }
      token = res.IsTruncated ? res.NextContinuationToken : undefined;
    } while (token);

    return out;
  }

  async readDoc(relPath: string): Promise<DocContent> {
    assertSafeRelPath(relPath);
    const key = this.key(relPath);

    const res = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    if (!res.Body) {
      throw new Error(`Empty response body for s3://${this.bucket}/${key}`);
    }

    const content = await res.Body.transformToString('utf-8');
    return {
      content,
      byteSize: res.ContentLength ?? Buffer.byteLength(content, 'utf8'),
      mtime: res.LastModified ?? new Date(),
    };
  }

  async writeDoc(relPath: string, content: string): Promise<void> {
    assertSafeRelPath(relPath);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: this.key(relPath),
        Body: content,
        ContentType: 'text/markdown; charset=utf-8',
      }),
    );
  }

  async deleteDoc(relPath: string): Promise<void> {
    assertSafeRelPath(relPath);
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: this.key(relPath) }),
    );
  }
}
