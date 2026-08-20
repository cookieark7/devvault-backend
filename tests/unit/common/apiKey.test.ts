import crypto from 'crypto';
import { describe, expect, it } from 'vitest';
import { API_KEY_PREFIX, apiKeyUtils } from '../../../src/common/utils/apiKey';

describe('apiKeyUtils', () => {
  it('generates a dv_live_ key with a matching prefix and hash', () => {
    const generated = apiKeyUtils.generate();

    expect(generated.fullKey.startsWith(API_KEY_PREFIX)).toBe(true);
    expect(generated.prefix).toBe(generated.fullKey.slice(0, 12));
    expect(generated.keyHash).toBe(
      crypto.createHash('sha256').update(generated.fullKey).digest('hex'),
    );
  });

  it('produces unique keys and hashes', () => {
    const a = apiKeyUtils.generate();
    const b = apiKeyUtils.generate();

    expect(a.fullKey).not.toBe(b.fullKey);
    expect(a.keyHash).not.toBe(b.keyHash);
  });

  it('distinguishes API keys from JWTs', () => {
    expect(apiKeyUtils.isApiKey('dv_live_abc123')).toBe(true);
    expect(apiKeyUtils.isApiKey('eyJhbGciOiJIUzI1NiIsIn.payload.signature')).toBe(false);
  });

  it('hashes a full key stably', () => {
    const generated = apiKeyUtils.generate();
    expect(apiKeyUtils.hash(generated.fullKey)).toBe(generated.keyHash);
  });
});
