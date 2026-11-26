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
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CreateProductDto } from './dto/create-product.dto.js';
import { PaginationQueryDto } from './dto/pagination-query.dto.js';
import {
  PaginatedProductsResponseDto,
  ProductResponseDto,
} from './dto/product-response.dto.js';
import { UpdateProductStockDto } from './dto/update-product-stock.dto.js';
import { ProductsService } from './products.service.js';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new product' })
  @ApiCreatedResponse({
    description: 'Product successfully created',
    type: ProductResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid request payload' })
  @ApiConflictResponse({
    description: 'Product with the same productToken already exists',
  })
  create(@Body() dto: CreateProductDto): Promise<ProductResponseDto> {
    return this.productsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List products with cursor-based pagination' })
  @ApiOkResponse({
    description: 'Paginated list of products',
    type: PaginatedProductsResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid limit or cursor parameter' })
  findAll(
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedProductsResponseDto> {
    return this.productsService.findAll(query);
  }

  @Get(':productToken')
  @ApiOperation({ summary: 'Get a product by its productToken' })
  @ApiParam({
    name: 'productToken',
    description: 'Unique public product token',
    example: 'prod_headphones_01',
  })
  @ApiOkResponse({
    description: 'Product details',
    type: ProductResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Product not found' })
  findByToken(
    @Param('productToken') productToken: string,
  ): Promise<ProductResponseDto> {
    return this.productsService.findByToken(productToken);
  }

  @Patch(':productToken')
  @ApiOperation({ summary: 'Update the stock quantity of a product' })
  @ApiParam({
    name: 'productToken',
    description: 'Unique public product token',
    example: 'prod_headphones_01',
  })
  @ApiOkResponse({
    description: 'Product stock updated',
    type: ProductResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid stock value or extra fields' })
  @ApiNotFoundResponse({ description: 'Product not found' })
  updateStock(
    @Param('productToken') productToken: string,
    @Body() dto: UpdateProductStockDto,
  ): Promise<ProductResponseDto> {
    return this.productsService.updateStock(productToken, dto);
  }

  @Delete(':productToken')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a product by its productToken' })
  @ApiParam({
    name: 'productToken',
    description: 'Unique public product token',
    example: 'prod_headphones_01',
  })
  @ApiNoContentResponse({ description: 'Product deleted' })
  @ApiNotFoundResponse({ description: 'Product not found' })
  remove(@Param('productToken') productToken: string): Promise<void> {
    return this.productsService.remove(productToken);
  }
}
