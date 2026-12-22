import { Controller, Get, Param, Query } from '@nestjs/common';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe.js';
import {
  QueryRestaurantSchema,
  QueryRegionRestaurantsSchema,
  QueryRestaurantPageSchema,
  RegionParamSchema,
  RestaurantIdParamSchema,
  type QueryRestaurantDto,
  type QueryRegionRestaurantsDto,
  type QueryRestaurantPageDto,
  type RegionParamDto,
  type RestaurantIdParamDto,
} from './restaurant.schema.js';
import { RestaurantsService } from './restaurants.service.js';

@Controller({ path: 'restaurants', version: '1' })
export class RestaurantsController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  @Get('michelin')
  findMichelin(
    @Query(new ZodValidationPipe(QueryRestaurantPageSchema))
    query: QueryRestaurantPageDto,
  ) {
    return this.restaurantsService.findMichelinRestaurants(query);
  }

  @Get()
  findAll(
    @Query(new ZodValidationPipe(QueryRestaurantSchema))
    query: QueryRestaurantDto,
  ) {
    return this.restaurantsService.findAll(query);
  }

  @Get(':id')
  findOne(
    @Param(new ZodValidationPipe(RestaurantIdParamSchema))
    { id }: RestaurantIdParamDto,
  ) {
    return this.restaurantsService.findOne(id);
  }
}

@Controller({ path: 'regions', version: '1' })
export class RegionsController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  @Get(':name/restaurants')
  findRestaurants(
    @Param(new ZodValidationPipe(RegionParamSchema))
    { name }: RegionParamDto,
    @Query(new ZodValidationPipe(QueryRegionRestaurantsSchema))
    query: QueryRegionRestaurantsDto,
  ) {
    return this.restaurantsService.findInRegion(name, query);
  }
}

@Controller({ path: 'provinces', version: '1' })
export class ProvincesController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  @Get('summary')
  getSummary() {
    return this.restaurantsService.getProvinceSummary();
  }
}
