import { describe, expect, it } from 'vitest';
import { passwordUtils } from '../../../../src/common/utils/password';

describe('passwordUtils', () => {
  it('hashes a password to something other than the plaintext', async () => {
    const hash = await passwordUtils.hashPassword('password123');
    expect(hash).not.toBe('password123');
    expect(hash.length).toBeGreaterThan(20);
  });

  it('verifies a correct password and rejects a wrong one', async () => {
    const hash = await passwordUtils.hashPassword('password123');
    expect(await passwordUtils.comparePassword('password123', hash)).toBe(true);
    expect(await passwordUtils.comparePassword('wrong-password', hash)).toBe(false);
  });
});
