import crypto from 'crypto';
import { Role } from '@prisma/client';
import jwt, { JwtPayload, SignOptions } from 'jsonwebtoken';
import { config } from '../../config';

type AccessPayload = {
  sub: string;
  role: Role;
};

type RefreshPayload = {
  sub: string;
  jti?: string;
};

const parseDurationToMs = (value: string): number => {
  const matched = value.match(/^(\d+)([smhd])$/);
  if (!matched) {
    throw new Error('Invalid token duration format. Use formats like 15m, 7d, 12h.');
  }

  const count = Number(matched[1]);
  const unit = matched[2];

  if (unit === 's') {
    return count * 1000;
  }

  if (unit === 'm') {
    return count * 60 * 1000;
  }

  if (unit === 'h') {
    return count * 60 * 60 * 1000;
  }

  return count * 24 * 60 * 60 * 1000;
};

const verifyPayload = <T extends JwtPayload>(token: string, secret: string): T => {
  const payload = jwt.verify(token, secret);
  if (typeof payload === 'string' || !payload.sub) {
    throw new Error('Invalid token payload.');
  }

  return payload as T;
};

export const tokenUtils = {
  signAccessToken(userId: string, role: Role): string {
    const payload: AccessPayload = { sub: userId, role };
    const options: SignOptions = { expiresIn: config.jwtAccessTtl as SignOptions['expiresIn'] };
    return jwt.sign(payload, config.jwtAccessSecret, options);
  },

  signRefreshToken(userId: string): string {
    // jti is a random nonce so two tokens issued to the same user within the
    // same second are never byte-identical (the token column is UNIQUE).
    const payload: RefreshPayload = { sub: userId, jti: crypto.randomUUID() };
    const options: SignOptions = { expiresIn: config.jwtRefreshTtl as SignOptions['expiresIn'] };
    return jwt.sign(payload, config.jwtRefreshSecret, options);
  },

  verifyAccessToken(token: string): AccessPayload {
    const payload = verifyPayload<JwtPayload & { role?: Role }>(token, config.jwtAccessSecret);
    if (!payload.role) {
      throw new Error('Token role is missing.');
    }

    return {
      sub: payload.sub as string,
      role: payload.role,
    };
  },

  verifyRefreshToken(token: string): RefreshPayload {
    const payload = verifyPayload<JwtPayload>(token, config.jwtRefreshSecret);
    return { sub: payload.sub as string };
  },

  hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  },

  getRefreshTokenExpiryDate(): Date {
    const ttlMs = parseDurationToMs(config.jwtRefreshTtl);
    return new Date(Date.now() + ttlMs);
  },
};
