import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  QueryRegionRestaurantsDto,
  QueryRestaurantDto,
  QueryRestaurantPageDto,
} from './restaurant.schema.js';

@Injectable()
export class RestaurantsService {
  constructor(private readonly prisma: PrismaService) {}

  private buildWhere({
    province,
    foodType,
    q,
    michelinOnly,
    hasInstagram,
  }: QueryRestaurantDto): Prisma.RestaurantWhereInput {
    return {
      ...(province ? { district: { province: { name: province } } } : {}),
      ...(foodType
        ? { foodTypes: { some: { foodType: { name: foodType } } } }
        : {}),
      ...(q ? { nameTh: { startsWith: q } } : {}),
      ...(michelinOnly ? { michelinAwards: { some: {} } } : {}),
      ...(hasInstagram ? { instagram: { not: null } } : {}),
    };
  }

  async findAll(query: QueryRestaurantDto) {
    const where = this.buildWhere(query);
    const total = await this.prisma.restaurant.count({ where });
    const totalPages = Math.ceil(total / query.limit);
    const restaurants =
      query.page > totalPages
        ? []
        : await this.prisma.restaurant.findMany({
            where,
            skip: (query.page - 1) * query.limit,
            take: query.limit,
            orderBy: { id: 'asc' },
            select: {
              id: true,
              nameTh: true,
              nameEn: true,
              district: {
                select: {
                  name: true,
                  province: { select: { name: true } },
                },
              },
              foodTypes: {
                select: { foodType: { select: { name: true } } },
              },
              _count: { select: { michelinAwards: true } },
            },
          });

    return {
      data: restaurants.map((restaurant) => ({
        id: restaurant.id,
        nameTh: restaurant.nameTh,
        nameEn: restaurant.nameEn,
        district: restaurant.district.name,
        province: restaurant.district.province.name,
        foodTypes: restaurant.foodTypes.map((item) => item.foodType.name),
        michelinCount: restaurant._count.michelinAwards,
      })),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    };
  }

  async findOne(id: number) {
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id },
      include: {
        district: {
          select: {
            name: true,
            province: {
              select: {
                name: true,
                region: { select: { name: true } },
              },
            },
          },
        },
      },
    });
    if (!restaurant) {
      throw new NotFoundException(`ไม่พบร้านอาหารรหัส ${id}`);
    }

    const { district, ...data } = restaurant;
    return {
      ...data,
      district: district.name,
      province: district.province.name,
      region: district.province.region.name,
    };
  }

  async findInRegion(name: string, query: QueryRegionRestaurantsDto) {
    const where: Prisma.RestaurantWhereInput = {
      district: { province: { region: { name } } },
      ...(query.foodType
        ? { foodTypes: { some: { foodType: { name: query.foodType } } } }
        : {}),
    };
    const total = await this.prisma.restaurant.count({ where });
    const totalPages = Math.ceil(total / query.limit);
    const restaurants =
      query.page > totalPages
        ? []
        : await this.prisma.restaurant.findMany({
            where,
            skip: (query.page - 1) * query.limit,
            take: query.limit,
            orderBy: { id: 'asc' },
            select: {
              id: true,
              nameTh: true,
              nameEn: true,
              district: {
                select: {
                  name: true,
                  province: { select: { name: true } },
                },
              },
              foodTypes: {
                select: { foodType: { select: { name: true } } },
              },
              _count: { select: { michelinAwards: true } },
            },
          });

    return {
      data: restaurants.map((restaurant) => ({
        id: restaurant.id,
        nameTh: restaurant.nameTh,
        nameEn: restaurant.nameEn,
        district: restaurant.district.name,
        province: restaurant.district.province.name,
        foodTypes: restaurant.foodTypes.map((item) => item.foodType.name),
        michelinCount: restaurant._count.michelinAwards,
      })),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    };
  }

  async getProvinceSummary() {
    const provinces = await this.prisma.province.findMany({
      select: {
        name: true,
        districts: {
          select: { _count: { select: { restaurants: true } } },
        },
      },
      orderBy: { name: 'asc' },
    });

    return {
      data: provinces
        .map((province) => ({
          province: province.name,
          restaurantCount: province.districts.reduce(
            (total, district) => total + district._count.restaurants,
            0,
          ),
        }))
        .sort(
          (left, right) =>
            right.restaurantCount - left.restaurantCount ||
            left.province.localeCompare(right.province),
        ),
    };
  }

  async findMichelinRestaurants(query: QueryRestaurantPageDto) {
    const where: Prisma.RestaurantWhereInput = {
      michelinAwards: { some: {} },
    };
    const total = await this.prisma.restaurant.count({ where });
    const totalPages = Math.ceil(total / query.limit);
    const restaurants =
      query.page > totalPages
        ? []
        : await this.prisma.restaurant.findMany({
            where,
            skip: (query.page - 1) * query.limit,
            take: query.limit,
            orderBy: { id: 'asc' },
            select: {
              id: true,
              nameTh: true,
              nameEn: true,
              michelinAwards: {
                select: { year: true, level: true },
                orderBy: { year: 'asc' },
              },
            },
          });

    return {
      data: restaurants,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    };
  }
}
