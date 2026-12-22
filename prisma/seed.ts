import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { books } from '../src/books/books.data.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL must be set before seeding books');
}

const prisma = new PrismaClient({
  adapter: new PrismaMariaDb(databaseUrl),
});

try {
  await prisma.book.createMany({
    data: books,
    skipDuplicates: true,
  });
  console.log(`Seeded ${books.length} book records`);
} finally {
  await prisma.$disconnect();
}
