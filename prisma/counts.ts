import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const db = process.env.DATABASE_URL;
if (!db) {
  throw new Error('DATABASE_URL is missing');
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: db }) });

const run = async () => {
  const [
    users,
    collections,
    tags,
    snippets,
    bookmarks,
    notes,
    comments,
    stars,
    snippetTags,
    bookmarkTags,
    noteTags,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.collection.count(),
    prisma.tag.count(),
    prisma.snippet.count(),
    prisma.bookmark.count(),
    prisma.note.count(),
    prisma.comment.count(),
    prisma.star.count(),
    prisma.snippetTag.count(),
    prisma.bookmarkTag.count(),
    prisma.noteTag.count(),
  ]);

  console.log(
    JSON.stringify(
      { users, collections, tags, snippets, bookmarks, notes, comments, stars, snippetTags, bookmarkTags, noteTags },
      null,
      2,
    ),
  );
};

run()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
