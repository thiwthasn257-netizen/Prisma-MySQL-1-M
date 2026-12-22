import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { QueryRestaurantSchema } from './restaurant.schema.js';
import { RestaurantsService } from './restaurants.service.js';

describe('RestaurantsService', () => {
  let service: RestaurantsService;
  const prisma = {
    restaurant: {
      count: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    province: {
      findMany: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RestaurantsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(RestaurantsService);
  });

  it('filters many-to-many relations with some and maps one row per restaurant', async () => {
    prisma.restaurant.count.mockResolvedValue(1);
    prisma.restaurant.findMany.mockResolvedValue([
      {
        id: 8,
        nameTh: 'ครัวตัวอย่าง',
        nameEn: null,
        district: {
          name: 'เมือง',
          province: { name: 'เชียงใหม่' },
        },
        foodTypes: [{ foodType: { name: 'Thai Food' } }],
        _count: { michelinAwards: 1 },
      },
    ]);

    const query = QueryRestaurantSchema.parse({
      province: 'เชียงใหม่',
      foodType: 'Thai Food',
      page: '1',
      limit: '20',
    });
    const result = await service.findAll(query);

    expect(prisma.restaurant.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        district: { province: { name: 'เชียงใหม่' } },
        foodTypes: { some: { foodType: { name: 'Thai Food' } } },
      }),
    });
    expect(result).toEqual({
      data: [
        {
          id: 8,
          nameTh: 'ครัวตัวอย่าง',
          nameEn: null,
          district: 'เมือง',
          province: 'เชียงใหม่',
          foodTypes: ['Thai Food'],
          michelinCount: 1,
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
  });

  it('filters restaurants with a populated Instagram field', async () => {
    prisma.restaurant.count.mockResolvedValue(0);
    prisma.restaurant.findMany.mockResolvedValue([]);

    await service.findAll(
      QueryRestaurantSchema.parse({ hasInstagram: 'true' }),
    );

    expect(prisma.restaurant.count).toHaveBeenCalledWith({
      where: expect.objectContaining({ instagram: { not: null } }),
    });
  });

  it('flattens the nested location when reading one restaurant', async () => {
    prisma.restaurant.findUnique.mockResolvedValue({
      id: 8,
      nameTh: 'ครัวตัวอย่าง',
      instagram: 'https://instagram.com/example',
      district: {
        name: 'เมือง',
        province: {
          name: 'เชียงใหม่',
          region: { name: 'ภาคเหนือ' },
        },
      },
    });

    await expect(service.findOne(8)).resolves.toMatchObject({
      id: 8,
      nameTh: 'ครัวตัวอย่าง',
      instagram: 'https://instagram.com/example',
      district: 'เมือง',
      province: 'เชียงใหม่',
      region: 'ภาคเหนือ',
    });
  });

  it('returns 404 for a missing restaurant', async () => {
    prisma.restaurant.findUnique.mockResolvedValue(null);

    await expect(service.findOne(999)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
