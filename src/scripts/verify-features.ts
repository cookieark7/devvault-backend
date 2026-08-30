// End-to-end verification for Phase 1 (semantic search) and Phase 2 (hub).
import 'dotenv/config';
import { prisma } from '../config/database';
import { embeddingService } from '../modules/embeddings/embedding.service';
import { projectService } from '../modules/projects/project.service';
import { syncService } from '../modules/projects/sync.service';
import type { TreeNode } from '../modules/projects/project.types';

const firstDocId = (nodes: TreeNode[]): string | undefined => {
  for (const n of nodes) {
    if (n.type === 'doc') return n.doc.id;
    const found = firstDocId(n.children);
    if (found) return found;
  }
  return undefined;
};

const firstMermaidDocId = async (projectId: string, nodes: TreeNode[]): Promise<string | undefined> => {
  const walk = (ns: TreeNode[]): string | undefined => {
    for (const n of ns) {
      if (n.type === 'doc' && n.doc.hasMermaid) return n.doc.id;
      if (n.type === 'dir') {
        const f = walk(n.children);
        if (f) return f;
      }
    }
    return undefined;
  };
  return walk(nodes);
};

async function main() {
  // ---- Phase 1: semantic search (use the user with the most embeddings) ----
  const top = await prisma.$queryRawUnsafe<{ user_id: string; c: number }[]>(
    `SELECT user_id, count(*)::int AS c FROM resource_embeddings GROUP BY user_id ORDER BY c DESC LIMIT 1`,
  );
  const searchUserId = top[0]?.user_id;
  console.log(`\n=== SEMANTIC SEARCH (user ${searchUserId}, ${top[0]?.c} embeddings) ===`);

  for (const q of ['how to refresh an authentication token', 'react component state', 'docker container setup']) {
    const res = await embeddingService.semanticSearch(searchUserId, q, 5);
    console.log(`\nquery: "${q}" -> ${res.results.length} hits`);
    for (const r of res.results) {
      console.log(`  ${(r.similarity * 100).toFixed(1)}%  [${r.type}] ${r.title}`);
    }
  }

  // ---- Phase 2: knowledge hub sync + read ----
  console.log('\n=== KNOWLEDGE HUB SYNC ===');
  const summary = await syncService.sync();
  console.log(JSON.stringify(summary, null, 2));

  const projects = await projectService.listProjects(searchUserId);
  console.log(`\nprojects: ${projects.map((p) => `${p.name}(${p.docCount})`).join(', ')}`);

  if (projects.length > 0) {
    const { tree } = await projectService.getProjectTree(projects[0].id, searchUserId);
    const docId = (await firstMermaidDocId(projects[0].id, tree)) ?? firstDocId(tree);
    if (docId) {
      const raw = await projectService.getDocRaw(projects[0].id, docId, searchUserId);
      console.log(`\nread doc: "${raw.title}" (${raw.relPath})  mermaid=${raw.hasMermaid}  ${raw.content.length} chars`);
      console.log('--- first 240 chars ---');
      console.log(raw.content.slice(0, 240));
    }
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
