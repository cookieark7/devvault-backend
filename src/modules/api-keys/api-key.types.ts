export type CreateApiKeyInput = {
  name: string;
  // Optional ISO date string. Null/absent = non-expiring (revocable).
  expiresAt?: string | null;
};

// Returned once, on creation only — includes the plaintext key.
export type CreatedApiKeyResponse = {
  id: string;
  name: string;
  prefix: string;
  key: string; // full plaintext, shown once and never again
  expiresAt: Date | null;
  createdAt: Date;
};

// Safe representation for listing — never includes the secret or its hash.
export type ApiKeyResponse = {
  id: string;
  name: string;
  prefix: string;
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
};

// Result of verifying a key in the auth middleware.
export type VerifiedApiKey = {
  userId: string;
  role: import('@prisma/client').Role;
};
