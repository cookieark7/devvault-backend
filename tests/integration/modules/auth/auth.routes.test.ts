import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../../src/app';
import { truncateAll } from '../../../helpers/testDb';
import { authHeader, registerUser } from '../../../helpers/factories';

const app = createApp();

describe('auth routes', () => {
  beforeEach(async () => {
    await truncateAll();
  });

  it('registers a user and returns access + refresh tokens', async () => {
    const { res, user, tokens } = await registerUser(app);
    expect(res.status).toBe(201);
    expect(user.email).toContain('@test.local');
    expect(tokens.accessToken).toBeTruthy();
    expect(tokens.refreshToken).toBeTruthy();
  });

  it('logs in with identifier + password', async () => {
    const { email, password } = await registerUser(app);
    const res = await request(app).post('/api/v1/auth/login').send({ identifier: email, password });
    expect(res.status).toBe(200);
    expect(res.body.data.tokens.accessToken).toBeTruthy();
  });

  it('rejects login with a wrong password', async () => {
    const { email } = await registerUser(app);
    const res = await request(app).post('/api/v1/auth/login').send({ identifier: email, password: 'nope-nope' });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it('returns the current user from /me with a bearer token', async () => {
    const { tokens } = await registerUser(app);
    const res = await request(app).get('/api/v1/auth/me').set(authHeader(tokens));
    expect(res.status).toBe(200);
    expect(res.body.data.email).toContain('@test.local');
  });

  it('rejects /me without a token', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
  });
});
