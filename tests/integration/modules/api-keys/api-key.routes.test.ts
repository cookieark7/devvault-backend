import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../../src/app';
import { truncateAll } from '../../../helpers/testDb';
import { authHeader, registerUser } from '../../../helpers/factories';

const app = createApp();

const createKey = (
  tokens: { accessToken: string },
  body: Record<string, unknown> = { name: 'test-key' },
) => request(app).post('/api/v1/api-keys').set(authHeader(tokens)).send(body);

const keyHeader = (key: string) => ({ Authorization: `Bearer ${key}` });

describe('api-keys routes', () => {
  beforeEach(async () => {
    await truncateAll();
  });

  it('creates a key and returns the plaintext exactly once', async () => {
    const { tokens } = await registerUser(app);
    const res = await createKey(tokens, { name: 'laptop' });

    expect(res.status).toBe(201);
    expect(res.body.data.key).toMatch(/^dv_live_/);
    expect(res.body.data.prefix).toMatch(/^dv_live_/);
    expect(res.body.data.name).toBe('laptop');
    expect(res.body.data.id).toBeTruthy();
  });

  it('requires a name', async () => {
    const { tokens } = await registerUser(app);
    const res = await createKey(tokens, {});
    expect(res.status).toBe(400);
  });

  it('lists keys without exposing the secret or its hash', async () => {
    const { tokens } = await registerUser(app);
    await createKey(tokens, { name: 'k1' });

    const res = await request(app).get('/api/v1/api-keys').set(authHeader(tokens));

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    const item = res.body.data[0];
    expect(item.name).toBe('k1');
    expect(item.prefix).toMatch(/^dv_live_/);
    expect(item.key).toBeUndefined();
    expect(item.keyHash).toBeUndefined();
  });

  it('authenticates a protected route using the API key (dual-path)', async () => {
    const { tokens } = await registerUser(app);
    const created = await createKey(tokens, { name: 'cli' });
    const key = created.body.data.key;

    const res = await request(app).get('/api/v1/api-keys').set(keyHeader(key));

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('rejects a revoked key', async () => {
    const { tokens } = await registerUser(app);
    const created = await createKey(tokens, { name: 'temp' });
    const { key, id } = created.body.data;

    const before = await request(app).get('/api/v1/api-keys').set(keyHeader(key));
    expect(before.status).toBe(200);

    const del = await request(app).delete(`/api/v1/api-keys/${id}`).set(authHeader(tokens));
    expect(del.status).toBe(204);

    const after = await request(app).get('/api/v1/api-keys').set(keyHeader(key));
    expect(after.status).toBe(401);
  });

  it('rejects an unknown api key', async () => {
    const res = await request(app).get('/api/v1/api-keys').set(keyHeader('dv_live_notarealkey'));
    expect(res.status).toBe(401);
  });

  it("cannot revoke another user's key", async () => {
    const owner = await registerUser(app);
    const created = await createKey(owner.tokens, { name: 'owned' });

    const other = await registerUser(app);
    const res = await request(app)
      .delete(`/api/v1/api-keys/${created.body.data.id}`)
      .set(authHeader(other.tokens));

    expect(res.status).toBe(403);
  });
});
