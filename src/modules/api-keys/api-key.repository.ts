import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database';

// Safe projection — never exposes key_hash.
const apiKeySafeSelect = {
  id: true,
  name: true,
  prefix: true,
  lastUsedAt: true,
  expiresAt: true,
  revokedAt: true,
  createdAt: true,
} satisfies Prisma.ApiKeySelect;

export const apiKeyRepository = {
  create(data: Prisma.ApiKeyCreateInput) {
    return prisma.apiKey.create({ data, select: apiKeySafeSelect });
  },

  findManyByUser(userId: string) {
    return prisma.apiKey.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: apiKeySafeSelect,
    });
  },

  // Ownership-aware lookup (includes userId + revokedAt) for revoke().
  findOwnedById(id: string) {
    return prisma.apiKey.findUnique({
      where: { id },
      select: { id: true, userId: true, revokedAt: true },
    });
  },

  // Auth-path lookup: an active (non-revoked, non-expired) key by its hash,
  // resolving the owning user's role for req.userRole.
  findActiveByHash(keyHash: string) {
    return prisma.apiKey.findFirst({
      where: {
        keyHash,
        revokedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      select: {
        id: true,
        userId: true,
        user: { select: { role: true } },
      },
    });
  },

  revokeById(id: string) {
    return prisma.apiKey.update({
      where: { id },
      data: { revokedAt: new Date() },
      select: apiKeySafeSelect,
    });
  },

  touchLastUsed(id: string) {
    return prisma.apiKey.update({
      where: { id },
      data: { lastUsedAt: new Date() },
      select: { id: true },
    });
  },
};
