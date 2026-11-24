import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Product } from './models/product.model.js';

@Module({
  imports: [SequelizeModule.forFeature([Product])],
})
export class ProductsModule {}
