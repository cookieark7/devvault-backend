import crypto from 'crypto';
import { tokenUtils } from './token';

// Personal access keys for the CLI. Format: `dv_live_<43 url-safe chars>`.
// Only the sha256 hash is ever stored; the plaintext is shown to the user once.
export const API_KEY_PREFIX = 'dv_live_';

const SECRET_BYTES = 32;
// Length of the human-visible identifier stored for display, e.g. "dv_live_AbC1".
const DISPLAY_PREFIX_LENGTH = 12;

export type GeneratedApiKey = {
  fullKey: string; // shown to the user exactly once
  prefix: string; // stored + displayed, e.g. "dv_live_AbC1"
  keyHash: string; // sha256(fullKey), stored at rest
};

export const apiKeyUtils = {
  /** True if a bearer token looks like a DevVault API key (vs a JWT). */
  isApiKey(token: string): boolean {
    return token.startsWith(API_KEY_PREFIX);
  },

  /** Generate a new key: the plaintext, its display prefix, and its hash. */
  generate(): GeneratedApiKey {
    const secret = crypto.randomBytes(SECRET_BYTES).toString('base64url');
    const fullKey = `${API_KEY_PREFIX}${secret}`;

    return {
      fullKey,
      prefix: fullKey.slice(0, DISPLAY_PREFIX_LENGTH),
      keyHash: tokenUtils.hashToken(fullKey),
    };
  },

  /** Hash a full key for lookup/verification. */
  hash(fullKey: string): string {
    return tokenUtils.hashToken(fullKey);
  },
};
