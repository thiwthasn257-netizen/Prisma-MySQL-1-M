import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../src/generated/prisma/client.js';

const CHUNK_SIZE = 1000;

const nullableString = z.string().nullable();
const seedRowSchema = z.object({
  tatPlaceId: z.string().min(1),
  nameTh: z.string().min(1),
  nameEn: nullableString,
  address: nullableString,
  postcode: nullableString,
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  phone: nullableString,
  email: nullableString,
  website: nullableString,
  facebook: nullableString,
  highlight: nullableString,
  recommendFood: nullableString,
  openingNote: nullableString,
  acceptsCredit: z.boolean(),
  acceptsCash: z.boolean(),
  region: z.string().min(1),
  province: z.string().min(1),
  district: z.string().min(1),
  foodTypes: z.array(z.string().min(1)),
  michelinAwards: z.array(
    z.object({
      year: z.number().int(),
      level: nullableString,
    }),
  ),
});

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL must be set before seeding restaurants');
}

const prisma = new PrismaClient({
  adapter: new PrismaMariaDb(databaseUrl),
});

function requireId(map: Map<string, number>, key: string, label: string) {
  const id = map.get(key);
  if (id === undefined) {
    throw new Error(`Missing ${label} reference for "${key}"`);
  }
  return id;
}

const file = new URL('./restaurants.json', import.meta.url);

try {
  const input: unknown = JSON.parse(await readFile(file, 'utf8'));
  const rows = z.array(seedRowSchema).parse(input);
  console.log(`Read ${rows.length} restaurant records`);

  await prisma.region.createMany({
    data: [...new Set(rows.map((row) => row.region))]
      .sort()
      .map((name) => ({ name })),
    skipDuplicates: true,
  });
  const regionIds = new Map(
    (await prisma.region.findMany()).map(({ name, id }) => [name, id]),
  );

  await prisma.foodType.createMany({
    data: [...new Set(rows.flatMap((row) => row.foodTypes))]
      .sort()
      .map((name) => ({ name })),
    skipDuplicates: true,
  });
  const foodTypeIds = new Map(
    (await prisma.foodType.findMany()).map(({ name, id }) => [name, id]),
  );

  const provinceRegions = new Map(
    rows.map((row) => [row.province, row.region]),
  );
  await prisma.province.createMany({
    data: [...provinceRegions].map(([name, region]) => ({
      name,
      regionId: requireId(regionIds, region, 'region'),
    })),
    skipDuplicates: true,
  });
  const provinceIds = new Map(
    (await prisma.province.findMany()).map(({ name, id }) => [name, id]),
  );

  const districtKeys = [
    ...new Set(rows.map((row) => JSON.stringify([row.province, row.district]))),
  ];
  await prisma.district.createMany({
    data: districtKeys.map((key) => {
      const [province, name] = JSON.parse(key) as [string, string];
      return {
        name,
        provinceId: requireId(provinceIds, province, 'province'),
      };
    }),
    skipDuplicates: true,
  });
  const districts = await prisma.district.findMany({
    include: { province: true },
  });
  const districtIds = new Map(
    districts.map((district) => [
      JSON.stringify([district.province.name, district.name]),
      district.id,
    ]),
  );

  for (let offset = 0; offset < rows.length; offset += CHUNK_SIZE) {
    await prisma.restaurant.createMany({
      data: rows.slice(offset, offset + CHUNK_SIZE).map((row) => ({
        tatPlaceId: row.tatPlaceId,
        nameTh: row.nameTh,
        nameEn: row.nameEn,
        address: row.address,
        postcode: row.postcode,
        latitude: row.latitude,
        longitude: row.longitude,
        phone: row.phone,
        email: row.email,
        website: row.website,
        facebook: row.facebook,
        highlight: row.highlight,
        recommendFood: row.recommendFood,
        openingNote: row.openingNote,
        acceptsCredit: row.acceptsCredit,
        acceptsCash: row.acceptsCash,
        districtId: requireId(
          districtIds,
          JSON.stringify([row.province, row.district]),
          'district',
        ),
      })),
      skipDuplicates: true,
    });
  }

  const restaurantIds = new Map(
    (
      await prisma.restaurant.findMany({
        select: { id: true, tatPlaceId: true },
      })
    ).map(({ tatPlaceId, id }) => [tatPlaceId, id]),
  );

  const links = rows.flatMap((row) =>
    row.foodTypes.map((name) => ({
      restaurantId: requireId(restaurantIds, row.tatPlaceId, 'restaurant'),
      foodTypeId: requireId(foodTypeIds, name, 'food type'),
    })),
  );
  for (let offset = 0; offset < links.length; offset += CHUNK_SIZE) {
    await prisma.restaurantFoodType.createMany({
      data: links.slice(offset, offset + CHUNK_SIZE),
      skipDuplicates: true,
    });
  }

  const awards = rows.flatMap((row) =>
    row.michelinAwards.map((award) => ({
      restaurantId: requireId(restaurantIds, row.tatPlaceId, 'restaurant'),
      year: award.year,
      level: award.level,
    })),
  );
  const awardKeys = new Set(
    (
      await prisma.michelinAward.findMany({
        select: { restaurantId: true, year: true, level: true },
      })
    ).map(({ restaurantId, year, level }) =>
      JSON.stringify([restaurantId, year, level]),
    ),
  );
  const missingAwards = awards.filter((award) => {
    const key = JSON.stringify([award.restaurantId, award.year, award.level]);
    if (awardKeys.has(key)) {
      return false;
    }
    awardKeys.add(key);
    return true;
  });
  await prisma.michelinAward.createMany({
    data: missingAwards,
    skipDuplicates: true,
  });

  console.log(
    `Seeded ${rows.length} restaurants, ${links.length} food-type links, and ${missingAwards.length} new awards`,
  );
} finally {
  await prisma.$disconnect();
}
