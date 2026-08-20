import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma, truncateAll } from '../helpers/testDb';
import { authHeader, registerUser } from '../helpers/factories';

const app = createApp();

describe('snippets', () => {
  beforeEach(async () => {
    await truncateAll();
  });

  it('supports the full CRUD lifecycle for the owner', async () => {
    const { tokens, user } = await registerUser(app);
    const h = authHeader(tokens);

    const create = await request(app)
      .post('/api/v1/snippets')
      .set(h)
      .send({ title: 'Hello', code: 'console.log(1)', language: 'javascript' });
    expect(create.status).toBe(201);
    const id = create.body.data.id;

    const list = await request(app).get('/api/v1/snippets').set(h).query({ userId: user.id });
    expect(list.status).toBe(200);
    expect(list.body.data.items.length).toBe(1);

    const get = await request(app).get(`/api/v1/snippets/${id}`).set(h);
    expect(get.body.data.title).toBe('Hello');

    const update = await request(app).patch(`/api/v1/snippets/${id}`).set(h).send({ title: 'Updated' });
    expect(update.body.data.title).toBe('Updated');

    const del = await request(app).delete(`/api/v1/snippets/${id}`).set(h);
    expect(del.status).toBe(204);
  });

  it('creates a resource embedding when a snippet is created (needs Ollama)', async () => {
    const { tokens } = await registerUser(app);
    const create = await request(app)
      .post('/api/v1/snippets')
      .set(authHeader(tokens))
      .send({ title: 'Vector me', code: 'const answer = 42', language: 'typescript' });
    const id = create.body.data.id;

    const rows = await prisma.$queryRawUnsafe<{ c: number }[]>(
      `SELECT count(*)::int AS c FROM resource_embeddings WHERE resource_type='SNIPPET' AND resource_id=$1`,
      id,
    );
    expect(rows[0].c).toBe(1);
  });

  it("forbids deleting another user's snippet", async () => {
    const a = await registerUser(app);
    const create = await request(app)
      .post('/api/v1/snippets')
      .set(authHeader(a.tokens))
      .send({ title: 'A', code: 'x', language: 'js' });
    const id = create.body.data.id;

    const b = await registerUser(app);
    const del = await request(app).delete(`/api/v1/snippets/${id}`).set(authHeader(b.tokens));
    expect(del.status).toBe(403);
  });
});
