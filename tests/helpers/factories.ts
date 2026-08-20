import request from 'supertest';
import type { Express } from 'express';

let counter = 0;
export const uniqueEmail = (): string => `user_${Date.now()}_${counter++}@test.local`;

export interface RegisteredUser {
  res: request.Response;
  email: string;
  username: string;
  password: string;
  user: any;
  tokens: { accessToken: string; refreshToken: string };
}

export async function registerUser(
  app: Express,
  overrides: Partial<{ email: string; username: string; password: string; displayName: string }> = {},
): Promise<RegisteredUser> {
  const email = overrides.email ?? uniqueEmail();
  const username = overrides.username ?? email.split('@')[0].replace(/[^a-z0-9_]/gi, '');
  const password = overrides.password ?? 'password123';

  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ email, username, password, displayName: overrides.displayName });

  return {
    res,
    email,
    username,
    password,
    user: res.body?.data?.user,
    tokens: res.body?.data?.tokens,
  };
}

export const authHeader = (tokens: { accessToken: string }) => ({
  Authorization: `Bearer ${tokens.accessToken}`,
});
