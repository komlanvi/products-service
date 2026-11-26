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
  ApiTags,
} from '@nestjs/swagger';
import { CreateProductDto } from './dto/create-product.dto.js';
import { PaginationQueryDto } from './dto/pagination-query.dto.js';
import {
  PaginatedProductsResponseDto,
  ProductResponseDto,
} from './dto/product-response.dto.js';
import { ProductTokenParamDto } from './dto/product-token-param.dto.js';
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
  @ApiOkResponse({
    description: 'Product details',
    type: ProductResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid productToken format' })
  @ApiNotFoundResponse({ description: 'Product not found' })
  findByToken(
    @Param() { productToken }: ProductTokenParamDto,
  ): Promise<ProductResponseDto> {
    return this.productsService.findByToken(productToken);
  }

  @Patch(':productToken')
  @ApiOperation({ summary: 'Update the stock quantity of a product' })
  @ApiOkResponse({
    description: 'Product stock updated',
    type: ProductResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Invalid productToken, stock value, or extra fields',
  })
  @ApiNotFoundResponse({ description: 'Product not found' })
  updateStock(
    @Param() { productToken }: ProductTokenParamDto,
    @Body() dto: UpdateProductStockDto,
  ): Promise<ProductResponseDto> {
    return this.productsService.updateStock(productToken, dto);
  }

  @Delete(':productToken')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a product by its productToken' })
  @ApiNoContentResponse({ description: 'Product deleted' })
  @ApiBadRequestResponse({ description: 'Invalid productToken format' })
  @ApiNotFoundResponse({ description: 'Product not found' })
  remove(@Param() { productToken }: ProductTokenParamDto): Promise<void> {
    return this.productsService.remove(productToken);
  }
}
