import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, UniqueConstraintError } from 'sequelize';
import type { CreateProductDto } from './dto/create-product.dto.js';
import type { PaginationQueryDto } from './dto/pagination-query.dto.js';
import {
  type PaginatedProductsResponseDto,
  ProductResponseDto,
} from './dto/product-response.dto.js';
import type { UpdateProductStockDto } from './dto/update-product-stock.dto.js';
import { Product } from './models/product.model.js';
import { decodeCursor, encodeCursor } from './utils/cursor.util.js';

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof UniqueConstraintError ||
    (error instanceof Error && error.name === 'SequelizeUniqueConstraintError')
  );
}

@Injectable()
export class ProductsService {
  constructor(
    @InjectModel(Product)
    private readonly productModel: typeof Product,
  ) {}

  async create(dto: CreateProductDto): Promise<ProductResponseDto> {
    try {
      const product = await this.productModel.create({
        productToken: dto.productToken,
        name: dto.name,
        price: dto.price.toFixed(2),
        stock: dto.stock,
      });

      return ProductResponseDto.fromModel(product);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(
          `Product with token "${dto.productToken}" already exists`,
        );
      }

      throw error;
    }
  }

  async findAll(
    query: PaginationQueryDto,
  ): Promise<PaginatedProductsResponseDto> {
    const { limit, cursor } = query;
    const afterId = cursor !== undefined ? decodeCursor(cursor) : undefined;

    const rows = await this.productModel.findAll({
      where: afterId !== undefined ? { id: { [Op.gt]: afterId } } : undefined,
      order: [['id', 'ASC']],
      limit: limit + 1,
    });

    const hasNextPage = rows.length > limit;
    const pageRows = hasNextPage ? rows.slice(0, limit) : rows;
    const lastRow = pageRows.at(-1);

    return {
      data: pageRows.map((product) => ProductResponseDto.fromModel(product)),
      meta: {
        limit,
        nextCursor: hasNextPage && lastRow ? encodeCursor(lastRow.id) : null,
        hasNextPage,
      },
    };
  }

  async findByToken(productToken: string): Promise<ProductResponseDto> {
    const product = await this.productModel.findOne({
      where: { productToken },
    });

    if (!product) {
      throw new NotFoundException(
        `Product with token "${productToken}" not found`,
      );
    }

    return ProductResponseDto.fromModel(product);
  }

  async updateStock(
    productToken: string,
    dto: UpdateProductStockDto,
  ): Promise<ProductResponseDto> {
    await this.productModel.update(
      { stock: dto.stock },
      { where: { productToken } },
    );

    const updatedProduct = await this.productModel.findOne({
      where: { productToken },
    });

    if (!updatedProduct) {
      throw new NotFoundException(
        `Product with token "${productToken}" not found`,
      );
    }

    return ProductResponseDto.fromModel(updatedProduct);
  }

  async remove(productToken: string): Promise<void> {
    const deletedCount = await this.productModel.destroy({
      where: { productToken },
    });

    if (deletedCount === 0) {
      throw new NotFoundException(
        `Product with token "${productToken}" not found`,
      );
    }
  }
}
