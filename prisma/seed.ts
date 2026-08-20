import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, ResourceType, Role, Visibility } from '@prisma/client';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL is required to run seed.');
}

const adapter = new PrismaPg({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });

const seed = async (): Promise<void> => {
  await prisma.comment.deleteMany();
  await prisma.star.deleteMany();
  await prisma.snippetTag.deleteMany();
  await prisma.bookmarkTag.deleteMany();
  await prisma.noteTag.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.snippet.deleteMany();
  await prisma.bookmark.deleteMany();
  await prisma.note.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.collection.deleteMany();
  await prisma.user.deleteMany();

  const alice = await prisma.user.create({
    data: {
      email: 'alice@devvault.local',
      username: 'alice',
      passwordHash: 'seeded-password-hash',
      displayName: 'Alice Doe',
      bio: 'TypeScript engineer and snippet collector',
      role: Role.USER,
      isVerified: true,
    },
  });

  const bob = await prisma.user.create({
    data: {
      email: 'bob@devvault.local',
      username: 'bob',
      passwordHash: 'seeded-password-hash',
      displayName: 'Bob Smith',
      bio: 'Node.js backend builder',
      role: Role.ADMIN,
      isVerified: true,
    },
  });

  const backendCollection = await prisma.collection.create({
    data: {
      userId: alice.id,
      name: 'Backend Recipes',
      description: 'Reusable APIs and helpers',
      color: '#0ea5e9',
      icon: 'api',
      isPinned: true,
    },
  });

  const ideasCollection = await prisma.collection.create({
    data: {
      userId: bob.id,
      name: 'Product Ideas',
      description: 'Experiments and notes',
      color: '#22c55e',
      icon: 'lightbulb',
    },
  });

  const tagTs = await prisma.tag.create({
    data: {
      userId: alice.id,
      name: 'typescript',
      color: '#3178c6',
    },
  });

  const tagExpress = await prisma.tag.create({
    data: {
      userId: alice.id,
      name: 'express',
      color: '#111827',
    },
  });

  const tagProductivity = await prisma.tag.create({
    data: {
      userId: bob.id,
      name: 'productivity',
      color: '#f97316',
    },
  });

  const snippet = await prisma.snippet.create({
    data: {
      userId: alice.id,
      collectionId: backendCollection.id,
      title: 'Express Async Handler',
      description: 'Reusable async wrapper for route handlers',
      code: "export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);",
      language: 'typescript',
      visibility: Visibility.PUBLIC,
      isPinned: true,
      viewCount: 12,
      copyCount: 4,
    },
  });

  await prisma.snippetTag.createMany({
    data: [
      { snippetId: snippet.id, tagId: tagTs.id },
      { snippetId: snippet.id, tagId: tagExpress.id },
    ],
  });

  const bookmark = await prisma.bookmark.create({
    data: {
      userId: alice.id,
      collectionId: backendCollection.id,
      title: 'Prisma Docs',
      url: 'https://www.prisma.io/docs',
      description: 'ORM docs and guides',
      visibility: Visibility.PUBLIC,
      isPinned: true,
    },
  });

  await prisma.bookmarkTag.create({
    data: {
      bookmarkId: bookmark.id,
      tagId: tagTs.id,
    },
  });

  const note = await prisma.note.create({
    data: {
      userId: bob.id,
      collectionId: ideasCollection.id,
      title: 'MVP Scope',
      content: 'Build CRUD for users and snippets first.',
      visibility: Visibility.PRIVATE,
    },
  });

  await prisma.noteTag.create({
    data: {
      noteId: note.id,
      tagId: tagProductivity.id,
    },
  });

  const comment = await prisma.comment.create({
    data: {
      userId: bob.id,
      snippetId: snippet.id,
      content: 'This helper keeps controllers clean.',
    },
  });

  await prisma.comment.create({
    data: {
      userId: alice.id,
      snippetId: snippet.id,
      parentId: comment.id,
      content: 'Thanks! It also centralizes error propagation.',
    },
  });

  await prisma.star.createMany({
    data: [
      {
        userId: bob.id,
        resourceType: ResourceType.SNIPPET,
        snippetId: snippet.id,
      },
      {
        userId: bob.id,
        resourceType: ResourceType.BOOKMARK,
        bookmarkId: bookmark.id,
      },
      {
        userId: alice.id,
        resourceType: ResourceType.NOTE,
        noteId: note.id,
      },
    ],
  });
};

seed()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error('Seed failed:', error);
    await prisma.$disconnect();
    process.exit(1);
  });
