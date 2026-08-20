import { AppError, BadRequestError, NotFoundError } from '../../common/errors';
import { apiKeyUtils } from '../../common/utils/apiKey';
import { apiKeyRepository } from './api-key.repository';
import {
  ApiKeyResponse,
  CreateApiKeyInput,
  CreatedApiKeyResponse,
  VerifiedApiKey,
} from './api-key.types';

const MAX_NAME_LENGTH = 100;

const parseExpiresAt = (value?: string | null): Date | null => {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestError('expiresAt must be a valid date.');
  }
  if (date.getTime() <= Date.now()) {
    throw new BadRequestError('expiresAt must be in the future.');
  }

  return date;
};

export const apiKeyService = {
  async create(input: CreateApiKeyInput, actorUserId: string): Promise<CreatedApiKeyResponse> {
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    const name = input.name?.trim();
    if (!name) {
      throw new BadRequestError('name is required.');
    }
    if (name.length > MAX_NAME_LENGTH) {
      throw new BadRequestError(`name must be at most ${MAX_NAME_LENGTH} characters.`);
    }

    const expiresAt = parseExpiresAt(input.expiresAt);
    const generated = apiKeyUtils.generate();

    const created = await apiKeyRepository.create({
      name,
      keyHash: generated.keyHash,
      prefix: generated.prefix,
      expiresAt,
      user: { connect: { id: actorUserId } },
    });

    return {
      id: created.id,
      name: created.name,
      prefix: created.prefix,
      key: generated.fullKey, // plaintext — returned once, never stored
      expiresAt: created.expiresAt,
      createdAt: created.createdAt,
    };
  },

  async list(actorUserId: string): Promise<ApiKeyResponse[]> {
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    return apiKeyRepository.findManyByUser(actorUserId);
  },

  async revoke(id: string, actorUserId: string): Promise<void> {
    if (!id) {
      throw new BadRequestError('id is required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    const existing = await apiKeyRepository.findOwnedById(id);
    if (!existing) {
      throw new NotFoundError('API key not found.');
    }
    if (existing.userId !== actorUserId) {
      throw new AppError('Forbidden: you cannot revoke this API key.', 403);
    }
    if (existing.revokedAt) {
      return; // already revoked — idempotent
    }

    await apiKeyRepository.revokeById(id);
  },

  // Used by the auth middleware. Returns the owner + role for a valid key,
  // or null if the key is unknown, revoked, or expired.
  async verify(fullKey: string): Promise<VerifiedApiKey | null> {
    const keyHash = apiKeyUtils.hash(fullKey);
    const row = await apiKeyRepository.findActiveByHash(keyHash);
    if (!row) {
      return null;
    }

    // Best-effort "last used" bump — never block or fail the request on it.
    void apiKeyRepository.touchLastUsed(row.id).catch(() => undefined);

    return { userId: row.userId, role: row.user.role };
  },
};
