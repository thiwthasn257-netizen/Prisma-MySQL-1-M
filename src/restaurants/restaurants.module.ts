import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import {
  ProvincesController,
  RegionsController,
  RestaurantsController,
} from './restaurants.controller.js';
import { RestaurantsService } from './restaurants.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [RestaurantsController, RegionsController, ProvincesController],
  providers: [RestaurantsService],
})
export class RestaurantsModule {}
