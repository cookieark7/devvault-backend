import bcrypt from 'bcryptjs';
import { config } from '../../config';

export const passwordUtils = {
  hashPassword(plainPassword: string): Promise<string> {
    return bcrypt.hash(plainPassword, config.bcryptSaltRounds);
  },

  comparePassword(plainPassword: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plainPassword, hash);
  },
};
