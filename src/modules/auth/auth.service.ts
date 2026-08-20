import { Prisma, User } from '@prisma/client';
import { AppError, BadRequestError } from '../../common/errors';
import { passwordUtils } from '../../common/utils/password';
import { tokenUtils } from '../../common/utils/token';
import { authRepository } from './auth.repository';
import { AuthResponse, AuthUser, LoginInput, LogoutInput, RefreshInput, RegisterInput } from './auth.types';

const sanitizeUser = (user: Pick<
  User,
  'id' | 'email' | 'username' | 'displayName' | 'bio' | 'avatarUrl' | 'website' | 'role' | 'isVerified' | 'createdAt' | 'updatedAt'
>): AuthUser => ({
  id: user.id,
  email: user.email,
  username: user.username,
  displayName: user.displayName,
  bio: user.bio,
  avatarUrl: user.avatarUrl,
  website: user.website,
  role: user.role,
  isVerified: user.isVerified,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const createSession = async (user: Pick<User, 'id' | 'role'>) => {
  await authRepository.deleteExpiredRefreshTokensForUser(user.id);

  const accessToken = tokenUtils.signAccessToken(user.id, user.role);
  const refreshToken = tokenUtils.signRefreshToken(user.id);
  const refreshTokenHash = tokenUtils.hashToken(refreshToken);

  await authRepository.createRefreshToken(user.id, refreshTokenHash, tokenUtils.getRefreshTokenExpiryDate());

  return { accessToken, refreshToken };
};

const validateRegisterInput = (input: RegisterInput): void => {
  if (!input.email?.trim()) {
    throw new BadRequestError('email is required.');
  }

  if (!input.username?.trim()) {
    throw new BadRequestError('username is required.');
  }

  if (!input.password?.trim() || input.password.length < 8) {
    throw new BadRequestError('password must be at least 8 characters long.');
  }
};

const validateLoginInput = (input: LoginInput & { email?: string }): void => {
  if (!input.identifier?.trim() && !input.email?.trim()) {
    throw new BadRequestError('identifier or email is required.');
  }

  if (!input.password?.trim()) {
    throw new BadRequestError('password is required.');
  }
};

export const authService = {
  async register(input: RegisterInput): Promise<AuthResponse> {
    validateRegisterInput(input);

    const email = input.email.trim().toLowerCase();
    const username = input.username.trim().toLowerCase();

    const [existingByEmail, existingByUsername] = await Promise.all([
      authRepository.findUserByEmail(email),
      authRepository.findUserByUsername(username),
    ]);

    if (existingByEmail) {
      throw new AppError('Email already in use.', 409);
    }

    if (existingByUsername) {
      throw new AppError('Username already in use.', 409);
    }

    const passwordHash = await passwordUtils.hashPassword(input.password);

    const payload: Prisma.UserCreateInput = {
      email,
      username,
      passwordHash,
      displayName: input.displayName?.trim() || null,
    };

    const user = await authRepository.createUser(payload);
    const tokens = await createSession(user);

    return {
      user: sanitizeUser(user),
      tokens,
    };
  },

  async login(input: LoginInput & { email?: string }): Promise<AuthResponse> {
    validateLoginInput(input);

    const identifier = (input.identifier || input.email!).trim().toLowerCase();
    const user = identifier.includes('@')
      ? await authRepository.findUserByEmail(identifier)
      : await authRepository.findUserByUsername(identifier);

    if (!user) {
      throw new AppError('Invalid credentials.', 401);
    }

    const isValidPassword = await passwordUtils.comparePassword(input.password, user.passwordHash);
    if (!isValidPassword) {
      throw new AppError('Invalid credentials.', 401);
    }

    const tokens = await createSession(user);
    return {
      user: sanitizeUser(user),
      tokens,
    };
  },

  async refresh(input: RefreshInput): Promise<AuthResponse> {
    if (!input.refreshToken?.trim()) {
      throw new BadRequestError('refreshToken is required.');
    }

    let payload: { sub: string };
    try {
      payload = tokenUtils.verifyRefreshToken(input.refreshToken);
    } catch {
      throw new AppError('Invalid or expired refresh token.', 401);
    }

    const tokenHash = tokenUtils.hashToken(input.refreshToken);
    const refreshTokenRecord = await authRepository.findRefreshTokenByHash(tokenHash);

    if (!refreshTokenRecord || refreshTokenRecord.userId !== payload.sub) {
      // Replay/reuse hardening: if an unknown but valid refresh token appears,
      // revoke all active refresh tokens for this user.
      await authRepository.deleteRefreshTokensByUserId(payload.sub);
      throw new AppError('Refresh token is not recognized.', 401);
    }

    if (refreshTokenRecord.expiresAt.getTime() <= Date.now()) {
      await authRepository.deleteRefreshTokenById(refreshTokenRecord.id);
      throw new AppError('Refresh token expired. Please login again.', 401);
    }

    const user = await authRepository.findUserById(payload.sub);
    if (!user) {
      throw new AppError('User not found for token.', 401);
    }

    await authRepository.deleteRefreshTokenById(refreshTokenRecord.id);
    const tokens = await createSession(user);

    return {
      user: sanitizeUser(user),
      tokens,
    };
  },

  async logout(input: LogoutInput): Promise<void> {
    if (!input.refreshToken?.trim()) {
      throw new BadRequestError('refreshToken is required.');
    }

    try {
      tokenUtils.verifyRefreshToken(input.refreshToken);
    } catch {
      throw new AppError('Invalid or expired refresh token.', 401);
    }

    const tokenHash = tokenUtils.hashToken(input.refreshToken);
    const refreshTokenRecord = await authRepository.findRefreshTokenByHash(tokenHash);
    if (!refreshTokenRecord) {
      return;
    }

    await authRepository.deleteRefreshTokenById(refreshTokenRecord.id);
  },

  async me(userId: string): Promise<AuthUser> {
    if (!userId) {
      throw new AppError('Unauthorized.', 401);
    }

    const user = await authRepository.findUserById(userId);
    if (!user) {
      throw new AppError('User not found.', 404);
    }

    return sanitizeUser(user);
  },
};
