import { Prisma, RefreshToken, User } from '@prisma/client';
import { prisma } from '../../config/database';

const authUserSelect = {
  id: true,
  email: true,
  username: true,
  passwordHash: true,
  displayName: true,
  bio: true,
  avatarUrl: true,
  website: true,
  role: true,
  isVerified: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export const authRepository = {
  findUserByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      select: authUserSelect,
    });
  },

  findUserByUsername(username: string) {
    return prisma.user.findUnique({
      where: { username },
      select: authUserSelect,
    });
  },

  findUserById(id: string) {
    return prisma.user.findUnique({
      where: { id },
      select: authUserSelect,
    });
  },

  createUser(data: Prisma.UserCreateInput) {
    return prisma.user.create({
      data,
      select: authUserSelect,
    });
  },

  createRefreshToken(userId: string, token: string, expiresAt: Date): Promise<RefreshToken> {
    return prisma.refreshToken.create({
      data: { userId, token, expiresAt },
    });
  },

  findRefreshTokenByHash(tokenHash: string): Promise<RefreshToken | null> {
    return prisma.refreshToken.findUnique({
      where: { token: tokenHash },
    });
  },

  deleteRefreshTokenById(id: string): Promise<RefreshToken> {
    return prisma.refreshToken.delete({
      where: { id },
    });
  },

  deleteRefreshTokensByUserId(userId: string) {
    return prisma.refreshToken.deleteMany({
      where: { userId },
    });
  },

  deleteExpiredRefreshTokensForUser(userId: string) {
    return prisma.refreshToken.deleteMany({
      where: {
        userId,
        expiresAt: {
          lte: new Date(),
        },
      },
    });
  },
};
