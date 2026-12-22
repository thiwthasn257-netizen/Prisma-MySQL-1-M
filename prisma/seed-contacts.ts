import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../src/generated/prisma/client.js';

const CHUNK_SIZE = 100;
const contactSchema = z
  .object({
    tatPlaceId: z.string().min(1),
    line: z.string().nullable().optional(),
    instagram: z.string().nullable().optional(),
    tiktok: z.string().nullable().optional(),
    youtube: z.string().nullable().optional(),
  })
  .refine(
    (row) =>
      [row.line, row.instagram, row.tiktok, row.youtube].some(
        (value) => typeof value === 'string' && value.trim().length > 0,
      ),
    'Each row must contain at least one contact value',
  );

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL must be set before seeding restaurant contacts',
  );
}

const prisma = new PrismaClient({
  adapter: new PrismaMariaDb(databaseUrl),
});

function populatedContact(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

const file = new URL('./restaurants-contacts.json', import.meta.url);

try {
  const input: unknown = JSON.parse(await readFile(file, 'utf8'));
  const rows = z.array(contactSchema).parse(input);
  let updated = 0;
  const missingPlaceIds: string[] = [];

  for (let offset = 0; offset < rows.length; offset += CHUNK_SIZE) {
    const batch = rows.slice(offset, offset + CHUNK_SIZE);
    const results = await prisma.$transaction(
      batch.map((row) => {
        const line = populatedContact(row.line);
        const instagram = populatedContact(row.instagram);
        const tiktok = populatedContact(row.tiktok);
        const youtube = populatedContact(row.youtube);
        return prisma.restaurant.updateMany({
          where: { tatPlaceId: row.tatPlaceId },
          data: {
            ...(line ? { line } : {}),
            ...(instagram ? { instagram } : {}),
            ...(tiktok ? { tiktok } : {}),
            ...(youtube ? { youtube } : {}),
          },
        });
      }),
    );

    results.forEach((result, index) => {
      if (result.count === 0) {
        missingPlaceIds.push(batch[index].tatPlaceId);
      } else {
        updated += result.count;
      }
    });
  }

  if (missingPlaceIds.length > 0) {
    throw new Error(
      `No existing restaurant rows found for ${missingPlaceIds.length} tatPlaceId values: ${missingPlaceIds.slice(0, 10).join(', ')}`,
    );
  }

  console.log(`Updated contact details on ${updated} existing restaurants`);
} finally {
  await prisma.$disconnect();
}
