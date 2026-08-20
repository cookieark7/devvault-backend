import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app';
import { truncateAll } from '../helpers/testDb';
import { authHeader, registerUser } from '../helpers/factories';

const app = createApp();

const firstDocId = (nodes: any[]): string | undefined => {
  for (const n of nodes) {
    if (n.type === 'doc') return n.doc.id;
    const found = firstDocId(n.children);
    if (found) return found;
  }
  return undefined;
};

describe('projects (knowledge hub)', () => {
  beforeEach(async () => {
    await truncateAll();
  });

  it('syncs the fixture knowledge dir, exposes a tree, and reads a doc from disk', async () => {
    // Owner must exist (KNOWLEDGE_OWNER_EMAIL=owner@test.local).
    const { tokens } = await registerUser(app, { email: 'owner@test.local', username: 'owner' });
    const h = authHeader(tokens);

    const sync = await request(app).post('/api/v1/projects/sync').set(h);
    expect(sync.status).toBe(200);
    expect(sync.body.data.ok).toBe(true);
    expect(sync.body.data.projects.length).toBeGreaterThan(0);

    const list = await request(app).get('/api/v1/projects').set(h);
    expect(list.body.data.length).toBeGreaterThan(0);
    const projectId = list.body.data[0].id;

    const tree = await request(app).get(`/api/v1/projects/${projectId}`).set(h);
    expect(tree.body.data.tree.length).toBeGreaterThan(0);

    const docId = firstDocId(tree.body.data.tree);
    expect(docId).toBeTruthy();

    const raw = await request(app).get(`/api/v1/projects/${projectId}/docs/${docId}/raw`).set(h);
    expect(raw.status).toBe(200);
    expect(raw.body.data.content).toContain('# Sample Doc');
    expect(raw.body.data.hasMermaid).toBe(true);
  });

  it('requires authentication to list projects', async () => {
    const res = await request(app).get('/api/v1/projects');
    expect(res.status).toBe(401);
  });
});
