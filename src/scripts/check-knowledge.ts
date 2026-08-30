// Quick local check of the active knowledge store (fs or s3) — no database
// needed. Verifies connectivity, lists the top-level folders, and reads one doc.
// Great for testing S3 credentials + bucket layout before deploying.
//
//   npm run knowledge:check
//
// For S3, set in .env (or inline):
//   KNOWLEDGE_BACKEND=s3
//   KNOWLEDGE_S3_BUCKET=my-bucket
//   KNOWLEDGE_S3_PREFIX=knowledge        # optional
//   KNOWLEDGE_SCOPE=user                 # or "shared"
//   AWS_REGION=ap-south-1
//   # plus credentials via `aws configure`, env vars, or an EC2 role
//
// Layout:
//   shared scope → <prefix>/<project>/<doc>.md
//   user scope   → <prefix>/<owner>/<project>/<doc>.md   (owner = user id or email)

import 'dotenv/config';
import { config } from '../config';
import { getKnowledgeStore, joinPath } from '../modules/projects/store';

async function main(): Promise<void> {
  const store = getKnowledgeStore();
  const perUser = config.knowledgeScope === 'user';

  console.log('─── Knowledge store check ───');
  console.log(`  backend  : ${config.knowledgeBackend}`);
  console.log(`  scope    : ${config.knowledgeScope}`);
  console.log(`  location : ${store.location}`);
  console.log('');

  process.stdout.write('  reachable... ');
  await store.ensureAvailable();
  console.log('✔');

  const topLevel = await store.listDirs('');
  console.log(`  ${perUser ? 'owners' : 'projects'} (${topLevel.length}): ${topLevel.join(', ') || '(none)'}`);

  if (topLevel.length === 0) {
    const example = perUser
      ? '<prefix>/<owner>/<project>/<file>.md'
      : '<prefix>/<project>/<file>.md';
    console.log(`\n⚠ Nothing found. Upload markdown as ${example} and retry.`);
    return;
  }

  const first = topLevel[0];
  const docs = await store.listMarkdown(first);
  console.log(`  "${first}" markdown (${docs.length}): ${docs.slice(0, 10).join(', ')}${docs.length > 10 ? ', …' : ''}`);

  if (docs.length > 0) {
    const { content, byteSize, mtime } = await store.readDoc(joinPath(first, docs[0]));
    console.log(`\n  read "${joinPath(first, docs[0])}": ${byteSize} bytes, mtime ${mtime.toISOString()}`);
    console.log(`  preview: ${content.slice(0, 120).replace(/\s+/g, ' ')}…`);
  }

  console.log('\n✔ Knowledge store is reachable and readable.');
}

main().catch((err) => {
  console.error(`\n✖ ${(err as Error).message}`);
  process.exit(1);
});
