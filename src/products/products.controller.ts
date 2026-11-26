import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto.js';
import { PaginationQueryDto } from './dto/pagination-query.dto.js';
import type {
  PaginatedProductsResponseDto,
  ProductResponseDto,
} from './dto/product-response.dto.js';
import { UpdateProductStockDto } from './dto/update-product-stock.dto.js';
import { ProductsService } from './products.service.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  create(@Body() dto: CreateProductDto): Promise<ProductResponseDto> {
    return this.productsService.create(dto);
  }

  @Get()
  findAll(
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedProductsResponseDto> {
    return this.productsService.findAll(query);
  }

  @Get(':productToken')
  findByToken(
    @Param('productToken') productToken: string,
  ): Promise<ProductResponseDto> {
    return this.productsService.findByToken(productToken);
  }

  @Patch(':productToken')
  updateStock(
    @Param('productToken') productToken: string,
    @Body() dto: UpdateProductStockDto,
  ): Promise<ProductResponseDto> {
    return this.productsService.updateStock(productToken, dto);
  }

  @Delete(':productToken')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('productToken') productToken: string): Promise<void> {
    return this.productsService.remove(productToken);
  }
}
